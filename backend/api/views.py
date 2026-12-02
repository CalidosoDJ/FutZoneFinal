import secrets
from datetime import timedelta
from django.core.mail import send_mail
from django.contrib.auth.hashers import make_password
from django.utils import timezone
from openai import OpenAI, OpenAIError
from django.conf import settings
from rest_framework.decorators import api_view, permission_classes
from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.views import APIView
from django.http import StreamingHttpResponse
from .chatbot_service import stream_mensaje_chatbot
from rest_framework.response import Response
from rest_framework.permissions import AllowAny
from rest_framework.parsers import (
    MultiPartParser,
    FormParser,
    JSONParser,
)
from django.contrib.auth.models import User
from google.oauth2 import id_token
from google.auth.transport import requests

from django.core.files.storage import default_storage
from .serializers import PublicacionSerializer


from .models import (
    Canchas,
    Sede,
    Usuarios,
    Reservas,
    Pagos,
    Notificaciones,
    Publicaciones,
    ConfiguracionPlataforma,
    CommunityMessage,
    MensajePrivado,
    ArbitroPartidos,
    ArbitroPartidoResumen,
    ArbitroPartidoEventos,
    PerfilArbitro,
)

from .serializers import (
    CanchaSerializer,
    SedeSerializer,
    UsuarioSerializer,
    RegistroUsuarioSerializer,
    LoginSerializer,
    ReservaSerializer,
    PagoSerializer,
    NotificacionSerializer,
    ConfiguracionSerializer,
    CommunityMessageSerializer,
    MensajePrivadoSerializer,
    ArbitroPartidoSerializer,
    ArbitroPartidoResumenSerializer,
    ArbitroPartidoEventoSerializer,
    PerfilArbitroSerializer,
)

def crear_notificacion(usuario, titulo, mensaje, tipo="sistema", referencia=None):
    return Notificaciones.objects.create(
        id_usuario=usuario,
        titulo=titulo,
        mensaje=mensaje,
        tipo=tipo,
        id_referencia=referencia,
        leido=0,
        fecha_envio=timezone.now(),
    )
    
import os
from django.conf import settings
from django.core.files.storage import default_storage
from django.core.files.base import ContentFile
from rest_framework.parsers import MultiPartParser, FormParser, JSONParser

class PagoViewSet(viewsets.ModelViewSet):
    serializer_class = PagoSerializer
    permission_classes = [AllowAny]
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    queryset = Pagos.objects.select_related(
        "id_reserva",
        "id_reserva__id_usuario",
        "id_reserva__id_cancha",
    ).all().order_by("-id_pago")

    def perform_create(self, serializer):
        metodo = serializer.validated_data["metodo_pago"]
        estado_inicial = "Pendiente" if metodo == "Nequi" else "Pagado"

        comprobante_url = serializer.validated_data.get("comprobante_url", "")
        archivo = self.request.FILES.get("comprobante")

        if archivo:
            ext = os.path.splitext(archivo.name)[1] or ".jpg"
            nombre_archivo = f"comprobantes/pago_{int(timezone.now().timestamp())}{ext}"
            ruta_guardada = default_storage.save(nombre_archivo, ContentFile(archivo.read()))
            comprobante_url = f"/media/{ruta_guardada}"

        pago = serializer.save(
            estado=estado_inicial,
            fecha_pago=timezone.now(),
            comprobante_url=comprobante_url,
        )

        # Actualizar estado de la reserva según el método
        if metodo != "Nequi":
            pago.id_reserva.estado = "Confirmada"
        else:
            pago.id_reserva.estado = "Pendiente"
        pago.id_reserva.save(update_fields=["estado"])

        usuario = pago.id_reserva.id_usuario
        cancha = pago.id_reserva.id_cancha

        crear_notificacion(
            usuario=usuario,
            titulo="Pago registrado",
            mensaje=(
                f"Registramos tu pago de ${pago.monto} "
                f"para la reserva de {cancha.nombre}. "
                f"Estado del pago: {pago.estado}."
            ),
            tipo="reserva",
            referencia=pago.id_reserva.id_reserva,
        )

    @action(detail=True, methods=["patch"])
    def aprobar(self, request, pk=None):
        pago = self.get_object()

        if pago.estado != "Pendiente":
            return Response(
                {"error": "Solo se pueden aprobar pagos pendientes."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        pago.estado = "Pagado"
        pago.save(update_fields=["estado"])

        pago.id_reserva.estado = "Confirmada"
        pago.id_reserva.save(update_fields=["estado"])

        crear_notificacion(
            usuario=pago.id_reserva.id_usuario,
            titulo="¡Pago confirmado!",
            mensaje=(
                f"Tu pago para la cancha "
                f"{pago.id_reserva.id_cancha.nombre} fue aprobado. "
                "Tu pago ha sido confirmado."
            ),
            tipo="reserva",
            referencia=pago.id_reserva.id_reserva,
        )

        return Response({
            "mensaje": "Pago confirmado correctamente.",
            "pago": PagoSerializer(pago).data,
        }, status=status.HTTP_200_OK)

    @action(detail=True, methods=["patch"])
    def rechazar(self, request, pk=None):
        pago = self.get_object()

        if pago.estado != "Pendiente":
            return Response(
                {"error": "Solo se pueden rechazar pagos pendientes."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        pago.estado = "Rechazado"
        pago.save(update_fields=["estado"])

        pago.id_reserva.estado = "Pendiente"
        pago.id_reserva.save(update_fields=["estado"])

        crear_notificacion(
            usuario=pago.id_reserva.id_usuario,
            titulo="Pago rechazado",
            mensaje=(
                f"No fue posible aprobar el pago de tu reserva "
                f"para {pago.id_reserva.id_cancha.nombre}. "
                "Revisa el pago o comunícate con el administrador."
            ),
            tipo="reserva",
            referencia=pago.id_reserva.id_reserva,
        )

        return Response({
            "mensaje": "Pago rechazado correctamente.",
            "pago": PagoSerializer(pago).data,
        }, status=status.HTTP_200_OK)

def asignar_arbitro_automatico(reserva, excluir_ids=None, tipo_arbitro="General"):
    excluir_ids = excluir_ids or []
    categoria_texto = f"Reserva ({tipo_arbitro})" if tipo_arbitro else "Reserva Jugador"

    # --- INICIO DE LO QUE SE AGREGA ---
    for u in Usuarios.objects.filter(id_rol=3):
        PerfilArbitro.objects.get_or_create(
            id_usuario=u,
            defaults={
                "categoria": "Profesional",
                "calificacion": 5.00,
                "partidos_dirigidos": 0,
                "disponible": 1,
            },
        )
    # --- FIN DE LO QUE SE AGREGA ---

    perfiles = (
        PerfilArbitro.objects.select_related("id_usuario")
        .filter(disponible=1, id_usuario__id_rol=3)
        .exclude(id_usuario_id__in=excluir_ids)
    )

    config = ConfiguracionPlataforma.objects.first()
    tarifa = getattr(config, "tarifa_arbitro", None) or 50000

    for perfil in perfiles:
        arbitro_user = perfil.id_usuario

        ocupado = (
            ArbitroPartidos.objects.filter(
                id_usuario_arbitro=arbitro_user,
                fecha_partido=reserva.fecha_reserva,
                hora_partido__gte=reserva.hora_inicio,
                hora_partido__lt=reserva.hora_fin,
            )
            .exclude(estado__in=["Rechazado", "Cancelado"])
            .exists()
        )

        if not ocupado:
            primer_nombre = (reserva.id_usuario.nombre_completo or "Jugador").split()[0]
            asignacion = ArbitroPartidos.objects.create(
                id_usuario_arbitro=arbitro_user,
                num_partido=reserva.id_reserva,
                equipo_local=f"Equipo {primer_nombre}",
                equipo_visitante="Por definir",
                sede=reserva.id_cancha.nombre,
                fecha_partido=reserva.fecha_reserva,
                hora_partido=reserva.hora_inicio,
                categoria=categoria_texto,
                estado="Pendiente",
            )

            crear_notificacion(
                usuario=arbitro_user,
                titulo=f"Nueva solicitud de arbitraje ({tipo_arbitro})",
                mensaje=(
                    f"Cancha: {reserva.id_cancha.nombre} • Fecha: {reserva.fecha_reserva} "
                    f"• Hora: {str(reserva.hora_inicio)[:5]} • Modalidad: {tipo_arbitro} "
                    f"• Pago: ${int(tarifa):,} COP"
                ),
                tipo="partido",
                referencia=asignacion.id_asignacion,
            )
            return asignacion

    return None

class ReservaViewSet(viewsets.ModelViewSet):
    serializer_class = ReservaSerializer

    queryset = Reservas.objects.select_related(
        "id_usuario",
        "id_cancha"
    ).all().order_by("-fecha_reserva", "-hora_inicio")

    def get_queryset(self):
        reservas = super().get_queryset()
        id_usuario = self.request.query_params.get("id_usuario")

        if id_usuario:
            reservas = reservas.filter(id_usuario_id=id_usuario)

        return reservas

    def perform_create(self, serializer):
        reserva = serializer.save()

        crear_notificacion(
            usuario=reserva.id_usuario,
            titulo="Reserva registrada",
            mensaje=(
                f"Tu reserva para la cancha "
                f"{reserva.id_cancha.nombre} ha sido registrada "
                f"para el {reserva.fecha_reserva}, "
                f"de {reserva.hora_inicio} a {reserva.hora_fin}. "
                f"Estado actual: {reserva.estado}."
            ),
            tipo="reserva",
            referencia=reserva.id_reserva,
        )

        requiere_arbitro = str(
            self.request.data.get("requiere_arbitro", "")
        ).lower() in ("true", "1", "si", "sí")
        
        tipo_arbitro = (self.request.data.get("tipo_arbitro") or "General").strip()

        if requiere_arbitro:
            try:
                asignacion = asignar_arbitro_automatico(
                    reserva,
                    tipo_arbitro=tipo_arbitro,
                )
                if asignacion:
                    crear_notificacion(
                        usuario=reserva.id_usuario,
                        titulo="Solicitud de árbitro enviada",
                        mensaje=(
                            f"Enviamos tu solicitud al árbitro "
                            f"{asignacion.id_usuario_arbitro.nombre_completo}. "
                            "Te avisaremos en cuanto acepte."
                        ),
                        tipo="reserva",
                        referencia=reserva.id_reserva,
                    )
                else:
                    crear_notificacion(
                        usuario=reserva.id_usuario,
                        titulo="Árbitro pendiente de asignación",
                        mensaje=(
                            "No hay árbitros libres automáticamente en ese horario; "
                            "el administrador asignará uno pronto."
                        ),
                        tipo="reserva",
                        referencia=reserva.id_reserva,
                    )
            except Exception as e:
                import traceback
                print("ERROR ASIGNANDO ARBITRO:", str(e))
                traceback.print_exc()

class CanchaViewSet(viewsets.ModelViewSet):
    queryset = Canchas.objects.all()
    serializer_class = CanchaSerializer
    permission_classes = [AllowAny]
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def perform_create(self, serializer):
        archivo = self.request.FILES.get("imagen")

        if archivo:
            ruta = default_storage.save(
                f"canchas/{archivo.name}",
                archivo
            )
            serializer.save(imagen_url=ruta)
        else:
            serializer.save()

    def perform_update(self, serializer):
        archivo = self.request.FILES.get("imagen")

        if archivo:
            ruta = default_storage.save(
                f"canchas/{archivo.name}",
                archivo
            )
            serializer.save(imagen_url=ruta)
        else:
            serializer.save()


class SedeViewSet(viewsets.ModelViewSet):
    queryset = Sede.objects.all()
    serializer_class = SedeSerializer


class UsuarioViewSet(viewsets.ModelViewSet):
    queryset = Usuarios.objects.all()
    serializer_class = UsuarioSerializer

    def get_queryset(self):
        queryset = super().get_queryset()

        id_usuario = self.request.query_params.get("id_usuario")
        email = self.request.query_params.get("email")

        if id_usuario:
            queryset = queryset.filter(id_usuario=id_usuario)

        if email:
            queryset = queryset.filter(email=email)

        return queryset

    @action(detail=False, methods=["post"])
    def registro(self, request):
        datos = request.data.copy()
        datos["id_rol"] = 2

        serializer = RegistroUsuarioSerializer(data=datos)

        if serializer.is_valid():
            usuario = serializer.save()

            return Response(
                UsuarioSerializer(usuario).data,
                status=status.HTTP_201_CREATED
            )

        return Response(
            serializer.errors,
            status=status.HTTP_400_BAD_REQUEST
        )
        
        # 🟢 NUEVA ACCIÓN: RESTABLECER CONTRASEÑA EN DJANGO
    @action(detail=False, methods=['post'], url_path='reset-password')
    def reset_password(self, request):
        token = request.data.get('token', '').strip()
        new_password = request.data.get('newPassword') or request.data.get('new_password')

        if not token or not new_password:
            return Response(
                {'message': 'El token y la nueva contraseña son obligatorios.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        try:
            # 1. Buscar usuario por el token y comprobar que no haya expirado
            usuario = Usuarios.objects.get(
                reset_token=token)
            
            # Imprime en la consola de Django para verificar la hora
            print("Token encontrado para el usuario:", usuario.email)
            print("Hora de expiración en BD:", usuario.reset_token_expires)
            print("Hora actual de Django:", timezone.now())     
            
            from django.contrib.auth.hashers import make_password
            usuario.password_hash = make_password(new_password)
            usuario.reset_token = None
            usuario.reset_token_expires = None
            usuario.save()
            
            return Response(
                {'message': 'Contraseña restablecida con éxito.'},
                status=status.HTTP_200_OK
            )

        except Usuarios.DoesNotExist:
            return Response(
                {'message': 'El enlace es inválido o ha expirado.'},
                status=status.HTTP_400_BAD_REQUEST
            )
            
    @action(detail=True, methods=["post"], url_path="cambiar-password")
    def cambiar_password(self, request, pk=None):
        from django.contrib.auth.hashers import check_password, make_password

        usuario = self.get_object()
        actual = request.data.get("password_actual", "")
        nueva = request.data.get("nueva_password", "")

        if not actual or not nueva:
            return Response(
                {"detail": "Debes ingresar la contraseña actual y la nueva."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if len(nueva) < 6:
            return Response(
                {"detail": "La nueva contraseña debe tener mínimo 6 caracteres."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        # Verifica contra password_hash (hasheado o texto plano por compatibilidad)
        hash_guardado = usuario.password_hash or ""
        es_valida = check_password(actual, hash_guardado) or hash_guardado == actual

        if not es_valida:
            return Response(
                {"detail": "La contraseña actual es incorrecta."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        usuario.password_hash = make_password(nueva)
        usuario.save(update_fields=["password_hash"])

        return Response(
            {"detail": "Contraseña actualizada correctamente."},
            status=status.HTTP_200_OK,
        )

class LoginViewSet(viewsets.ViewSet):

    def create(self, request):
        serializer = LoginSerializer(data=request.data)

        if serializer.is_valid():
            usuario = serializer.validated_data["usuario"]

            return Response(
                {
                    "mensaje": "Inicio de sesión exitoso",
                    "usuario": {
                        "id_usuario": usuario.id_usuario,
                        "nombre_completo": usuario.nombre_completo,
                        "username": usuario.username,
                        "email": usuario.email,
                        "telefono": usuario.telefono,
                        "id_rol": usuario.id_rol_id,
                        "estado": usuario.estado,
                    }
                },
                status=status.HTTP_200_OK
            )

        return Response(
            serializer.errors,
            status=status.HTTP_400_BAD_REQUEST
        )

class NotificacionViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = NotificacionSerializer
    permission_classes = [AllowAny]

    queryset = Notificaciones.objects.all().order_by("-fecha_envio")

    def get_queryset(self):
        queryset = Notificaciones.objects.all().order_by("-fecha_envio")

        id_usuario = self.request.query_params.get("id_usuario")

        if id_usuario and id_usuario.isdigit():
            queryset = queryset.filter(
                id_usuario_id=int(id_usuario)
            )
        else:
            # No devolver notificaciones si falta un usuario válido.
            return Notificaciones.objects.none()

        leido = self.request.query_params.get("leido")

        if leido in ("0", "1"):
            queryset = queryset.filter(leido=int(leido))

        return queryset

    @action(detail=True, methods=["patch"])
    def leida(self, request, pk=None):
        notificacion = self.get_object()
        notificacion.leido = 1
        notificacion.save(update_fields=["leido"])

        return Response({
            "mensaje": "Notificación marcada como leída."
        })

    @action(detail=False, methods=["post"])
    def marcar_todas_leidas(self, request):
        id_usuario = request.data.get("id_usuario")

        if not str(id_usuario or "").isdigit():
            return Response(
                {"error": "Debes proporcionar un id_usuario válido."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        actualizadas = Notificaciones.objects.filter(
            id_usuario_id=int(id_usuario),
            leido=0,
        ).update(leido=1)

        return Response({
            "mensaje": "Notificaciones marcadas como leídas.",
            "actualizadas": actualizadas,
        })


class PublicacionViewSet(viewsets.ModelViewSet):
    queryset = Publicaciones.objects.all().order_by("-fecha_publicacion")
    serializer_class = PublicacionSerializer
    permission_classes = [AllowAny]
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def get_queryset(self):
        queryset = Publicaciones.objects.all().order_by("-fecha_publicacion")

        # El administrador puede consultar todas las publicaciones.
        # El jugador solo verá las que estén publicadas.
        if self.request.method in ("GET", "HEAD", "OPTIONS"):
            if self.request.query_params.get("publicadas") == "true":
                queryset = queryset.filter(estado="Publicado")

        return queryset

    def perform_create(self, serializer):
        archivo = self.request.FILES.get("imagen")

        if archivo:
            ruta = default_storage.save(
                f"publicaciones/{archivo.name}", archivo
            )
            serializer.save(imagen_url=ruta)
        else:
            serializer.save()

    def perform_update(self, serializer):
        archivo = self.request.FILES.get("imagen")

        if archivo:
            ruta = default_storage.save(
                f"publicaciones/{archivo.name}", archivo
            )
            serializer.save(imagen_url=ruta)
        else:
            serializer.save()

@api_view(["POST"])
@permission_classes([AllowAny])
def asistente(request):
    mensaje = request.data.get("mensaje", "").strip()

    if not mensaje:
        return Response(
            {"error": "Debes escribir un mensaje."},
            status=status.HTTP_400_BAD_REQUEST
        )

    if len(mensaje) > 2000:
        return Response(
            {"error": "El mensaje es demasiado largo."},
            status=status.HTTP_400_BAD_REQUEST
        )

    if not settings.OPENAI_API_KEY:
        return Response(
            {"error": "El asistente no está configurado."},
            status=status.HTTP_503_SERVICE_UNAVAILABLE
        )

    try:
        cliente = OpenAI(api_key=settings.OPENAI_API_KEY)

        respuesta = cliente.responses.create(
            model="gpt-5.5",
            instructions="""
            Eres el asistente virtual oficial de FutZone,
            una plataforma para reservar canchas sintéticas
            de fútbol en Popayán, Colombia.

            Responde en español, de forma amable, clara y breve.
            Ayuda con preguntas sobre reservas, pagos, canchas,
            sedes y funcionamiento de FutZone.

            No inventes precios, horarios, disponibilidad ni
            información que no conozcas.
            No afirmes que has creado, cancelado o modificado
            una reserva o un pago.
            Si no conoces un dato, indícalo claramente y
            recomienda contactar con el administrador.
            """,
            input=mensaje
        )

        return Response({
            "respuesta": respuesta.output_text
        })

    except OpenAIError as e:
      print("ERROR OPENAI:", type(e).__name__)
      print("DETALLE:", str(e))
      print("CODIGO:", getattr(e, "code", None))
      print("ESTADO:", getattr(e, "status_code", None))

    return Response(
        {"error": "Error de conexión con OpenAI."},
        status=status.HTTP_502_BAD_GATEWAY
    )

# AUTENTICACIÓN CON GOOGLE EN MODELO DE USUARIOS
GOOGLE_CLIENT_ID = "1064991779486-2877c5ghm1oc1hgkpg61vh089m3hbdaf.apps.googleusercontent.com"

@api_view(['POST'])
@permission_classes([AllowAny])
def google_auth(request):
    token = request.data.get('token')

    if not token:
        return Response(
            {'message': 'Token no proporcionado'}, 
            status=status.HTTP_400_BAD_REQUEST
        )

    try:
        # Validar token directamente con los servidores de Google
        idinfo = id_token.verify_oauth2_token(token, requests.Request(), GOOGLE_CLIENT_ID)

        email = idinfo.get('email')
        full_name = idinfo.get('name', '')
        
        if not email:
            return Response(
                {'message': 'El token de Google no contiene un email válido'}, 
                status=status.HTTP_400_BAD_REQUEST
            )

        # Buscar si el usuario ya existe en la tabla MySQL 'Usuarios'
        try:
            usuario = Usuarios.objects.get(email=email)
            creado = False
        except Usuarios.DoesNotExist:
            # 3. Si no existe, crear automáticamente con id_rol_id=2 (Jugador)
            username_base = email.split('@')[0]
            usuario = Usuarios.objects.create(
                nombre_completo=full_name or username_base,
                username=username_base,
                email=email,
                telefono="",
                password_hash=make_password(secrets.token_hex(16)), # Contraseña aleatoria segura
                id_rol_id=2,  # Rol por defecto (Cliente/Jugador)
                estado="Activo"
            )
            creado = True

        # 4. Responder a Next.js exactamente igual que tu LoginSerializer
        return Response({
            "mensaje": "Inicio de sesión exitoso con Google",
            "creado": creado,
            "usuario": {
                "id_usuario": usuario.id_usuario,
                "nombre_completo": usuario.nombre_completo,
                "username": usuario.username,
                "email": usuario.email,
                "telefono": usuario.telefono,
                "id_rol": usuario.id_rol_id,
                "estado": usuario.estado,
            }
        }, status=status.HTTP_200_OK)

    except ValueError:
        return Response(
            {'message': 'Token de Google inválido o expirado'}, 
            status=status.HTTP_401_UNAUTHORIZED
        )
    except Exception as e:
        print("Error en Google Auth Django:", str(e))
        return Response(
            {'message': f'Error interno en Django: {str(e)}'}, 
            status=status.HTTP_500_INTERNAL_SERVER_ERROR
        )
#chatbot
class ChatbotAPIView(APIView):
    def post(self, request):
        mensaje = request.data.get('mensaje', '').strip()
        id_usuario = request.data.get('id_usuario')
        id_conversacion = request.data.get('id_conversacion')

        if not mensaje:
            return Response(
                {"error": "El campo 'mensaje' es obligatorio."},
                status=status.HTTP_400_BAD_REQUEST
            )

        response = StreamingHttpResponse(
            stream_mensaje_chatbot(
                mensaje_usuario=mensaje,
                id_usuario=id_usuario,
                id_conversacion=id_conversacion
            ),
            content_type='application/x-ndjson'
        )
        response['Cache-Control'] = 'no-cache'
        response['X-Accel-Buffering'] = 'no'
        return response
    
from .models import CommunityMessage, MensajePrivado
from .serializers import CommunityMessageSerializer, MensajePrivadoSerializer


@api_view(["GET", "POST"])
@permission_classes([AllowAny])
def comunidad_mensajes(request):
    if request.method == "GET":
        mensajes = CommunityMessage.objects.select_related("id_usuario").all()
        serializer = CommunityMessageSerializer(mensajes, many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)

    usuario_id = request.data.get("id_usuario")
    content = (request.data.get("content") or "").strip()
    if not usuario_id or not content:
        return Response({"error": "Falta id_usuario o contenido."}, status=status.HTTP_400_BAD_REQUEST)

    usuario = Usuarios.objects.filter(pk=usuario_id).first()
    if not usuario:
        return Response({"error": "Usuario no encontrado."}, status=status.HTTP_404_NOT_FOUND)

    nuevo = CommunityMessage.objects.create(
        id_usuario=usuario,
        content=content,
        category=request.data.get("category", "GENERAL"),
        match_date=request.data.get("match_date") or None,
        spots_needed=request.data.get("spots_needed") or None,
    )
    return Response(CommunityMessageSerializer(nuevo).data, status=status.HTTP_201_CREATED)


@api_view(["GET", "POST"])
@permission_classes([AllowAny])
def chat_privado(request, usuario_id):
    mi_id = request.query_params.get("mi_id") or request.data.get("id_remitente")
    if not mi_id:
        return Response({"error": "Falta el ID del usuario remitente."}, status=status.HTTP_400_BAD_REQUEST)

    usuario_actual = Usuarios.objects.filter(pk=mi_id).first()
    otro_usuario = Usuarios.objects.filter(pk=usuario_id).first()
    if not usuario_actual or not otro_usuario:
        return Response({"error": "Usuario no encontrado."}, status=status.HTTP_404_NOT_FOUND)

    if request.method == "GET":
        mensajes = MensajePrivado.objects.filter(
            id_remitente__in=[usuario_actual, otro_usuario],
            id_destinatario__in=[usuario_actual, otro_usuario],
        ).order_by("fecha_envio")
        return Response(MensajePrivadoSerializer(mensajes, many=True).data, status=status.HTTP_200_OK)

    contenido = (request.data.get("contenido") or "").strip()
    if not contenido:
        return Response({"error": "El contenido no puede estar vacío."}, status=status.HTTP_400_BAD_REQUEST)

    nuevo = MensajePrivado.objects.create(
        id_remitente=usuario_actual,
        id_destinatario=otro_usuario,
        contenido=contenido,
    )
    return Response(MensajePrivadoSerializer(nuevo).data, status=status.HTTP_201_CREATED)

class ConfiguracionViewSet(viewsets.ModelViewSet):
    queryset = ConfiguracionPlataforma.objects.all()
    serializer_class = ConfiguracionSerializer
    
from .models import (
    ArbitroPartidos,
    ArbitroPartidoResumen,
    ArbitroPartidoEventos,
    PerfilArbitro,
)
from .serializers import (
    ArbitroPartidoSerializer,
    ArbitroPartidoResumenSerializer,
    ArbitroPartidoEventoSerializer,
    PerfilArbitroSerializer,
)


class PerfilArbitroViewSet(viewsets.ModelViewSet):
    queryset = PerfilArbitro.objects.select_related("id_usuario").all()
    serializer_class = PerfilArbitroSerializer
    permission_classes = [AllowAny]

    def get_queryset(self):
        qs = super().get_queryset()
        id_usuario = self.request.query_params.get("id_usuario")
        if id_usuario and str(id_usuario).isdigit():
            qs = qs.filter(id_usuario_id=int(id_usuario))
        return qs


class ArbitroPartidosViewSet(viewsets.ModelViewSet):
    queryset = ArbitroPartidos.objects.all().order_by("-fecha_partido", "-hora_partido")
    serializer_class = ArbitroPartidoSerializer
    permission_classes = [AllowAny]

    def get_queryset(self):
        qs = super().get_queryset()
        id_arbitro = (
            self.request.query_params.get("id_usuario_arbitro")
            or self.request.query_params.get("id_arbitro")
        )
        estado = self.request.query_params.get("estado")

        if id_arbitro and str(id_arbitro).isdigit():
            qs = qs.filter(id_usuario_arbitro_id=int(id_arbitro))
        if estado:
            qs = qs.filter(estado__iexact=estado)
        return qs

    def perform_create(self, serializer):
        asignacion = serializer.save()
        # Usa tu helper crear_notificacion que ya existe en views.py
        crear_notificacion(
            usuario=asignacion.id_usuario_arbitro,
            titulo=f"Nuevo partido asignado: {asignacion.equipo_local} vs {asignacion.equipo_visitante}",
            mensaje=(
                f"Cancha/Sede: {asignacion.sede} • Fecha: {asignacion.fecha_partido} "
                f"• Hora: {str(asignacion.hora_partido)[:5]} • Categoría: {asignacion.categoria or 'General'} "
                f"• Pago arbitraje: $50.000 COP"
            ),
            tipo="partido",
            referencia=asignacion.id_asignacion,
        )

    @action(detail=True, methods=["post"], url_path="responder")
    def responder(self, request, pk=None):
        """Aceptar ('Confirmado') o Rechazar ('Rechazado') un partido asignado"""
        asignacion = self.get_object()
        decision = str(request.data.get("decision", "")).strip().lower()

        if decision == "aceptar":
            asignacion.estado = "Confirmado"
            titulo = "Partido aceptado"
            msg = (
                f"Has aceptado dirigir {asignacion.equipo_local} vs "
                f"{asignacion.equipo_visitante} en {asignacion.sede}."
            )
        elif decision == "rechazar":
            asignacion.estado = "Rechazado"
            titulo = "Partido rechazado"
            msg = (
                f"Rechazaste la asignación para {asignacion.equipo_local} vs "
                f"{asignacion.equipo_visitante}."
            )
        else:
            return Response(
                {"detail": "Decisión inválida. Usa 'aceptar' o 'rechazar'."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        asignacion.save(update_fields=["estado"])

        Notificaciones.objects.filter(
            id_usuario=asignacion.id_usuario_arbitro,
            id_referencia=asignacion.id_asignacion,
        ).update(leido=1)

        crear_notificacion(
            usuario=asignacion.id_usuario_arbitro,
            titulo=titulo,
            mensaje=msg,
            tipo="sistema",
            referencia=asignacion.id_asignacion,
        )

        # Si el partido proviene de una reserva de jugador (num_partido = id_reserva)
        reserva = None
        if asignacion.num_partido:
            reserva = Reservas.objects.select_related("id_usuario", "id_cancha").filter(
                id_reserva=asignacion.num_partido
            ).first()

        if reserva:
            if decision == "aceptar":
                crear_notificacion(
                    usuario=reserva.id_usuario,
                    titulo="¡Árbitro confirmado para tu reserva!",
                    mensaje=(
                        f"El árbitro {asignacion.id_usuario_arbitro.nombre_completo} "
                        f"confirmó tu partido en {reserva.id_cancha.nombre} "
                        f"para el {reserva.fecha_reserva} a las {str(reserva.hora_inicio)[:5]}."
                    ),
                    tipo="reserva",
                    referencia=reserva.id_reserva,
                )
            elif decision == "rechazar":
                # Excluir a todos los árbitros que ya rechazaron esta misma reserva
                ids_rechazados = list(
                    ArbitroPartidos.objects.filter(
                        num_partido=reserva.id_reserva,
                        estado="Rechazado",
                    ).values_list("id_usuario_arbitro_id", flat=True)
                )

                tipo_previo = (
                    asignacion.categoria.replace("Reserva (", "").replace(")", "")
                    if "Reserva (" in (asignacion.categoria or "")
                    else "General"
                )

                nuevo = asignar_arbitro_automatico(
                    reserva,
                    excluir_ids=ids_rechazados,
                    tipo_arbitro=tipo_previo,
                )

                if nuevo:
                    crear_notificacion(
                        usuario=reserva.id_usuario,
                        titulo="Reasignando árbitro",
                        mensaje=(
                            f"El árbitro anterior no pudo asistir. Hemos enviado tu solicitud "
                            f"({tipo_previo}) a {nuevo.id_usuario_arbitro.nombre_completo}."
                        ),
                        tipo="reserva",
                        referencia=reserva.id_reserva,
                    )
                else:
                    crear_notificacion(
                        usuario=reserva.id_usuario,
                        titulo="Sin otros árbitros disponibles",
                        mensaje=(
                            "El árbitro asignado rechazó la solicitud y no hay más árbitros "
                            "libres en ese horario. Un administrador revisará tu reserva."
                        ),
                        tipo="reserva",
                        referencia=reserva.id_reserva,
                    )

        return Response(
            ArbitroPartidoSerializer(asignacion).data,
            status=status.HTTP_200_OK,
        )

    @action(detail=True, methods=["post"], url_path="finalizar")
    def finalizar(self, request, pk=None):
        """Guarda marcador final, observaciones, eventos e incrementa partidos dirigidos"""
        asignacion = self.get_object()
        goles_local = int(request.data.get("goles_local", 0))
        goles_visitante = int(request.data.get("goles_visitante", 0))
        observaciones = request.data.get("observaciones", "")
        calificacion = request.data.get("calificacion_partido", 5)
        eventos = request.data.get("eventos", [])

        resumen, _ = ArbitroPartidoResumen.objects.update_or_create(
            id_asignacion=asignacion,
            defaults={
                "goles_local": goles_local,
                "goles_visitante": goles_visitante,
                "observaciones": observaciones,
                "calificacion_partido": calificacion,
                "fecha_registro": timezone.now(),
            },
        )

        ArbitroPartidoEventos.objects.filter(id_resumen=resumen).delete()
        for ev in eventos:
            ArbitroPartidoEventos.objects.create(
                id_resumen=resumen,
                minuto=int(ev.get("minuto", 0)),
                tipo_evento=str(ev.get("tipo_evento") or ev.get("tipo") or "gol")[:16],
                equipo=str(ev.get("equipo") or "Local")[:9],
                jugador_nombre=ev.get("jugador_nombre") or ev.get("jugador") or "",
                descripcion=ev.get("descripcion") or "",
            )

        asignacion.estado = "Finalizado"
        asignacion.save(update_fields=["estado"])

        perfil = PerfilArbitro.objects.filter(
            id_usuario=asignacion.id_usuario_arbitro
        ).first()
        if perfil:
            perfil.partidos_dirigidos = (perfil.partidos_dirigidos or 0) + 1
            perfil.save(update_fields=["partidos_dirigidos"])

        crear_notificacion(
            usuario=asignacion.id_usuario_arbitro,
            titulo="Acta registrada",
            mensaje=(
                f"El partido {asignacion.equipo_local} vs {asignacion.equipo_visitante} "
                f"({goles_local}-{goles_visitante}) fue finalizado correctamente."
            ),
            tipo="sistema",
            referencia=asignacion.id_asignacion,
        )

        return Response(
            ArbitroPartidoSerializer(asignacion).data,
            status=status.HTTP_200_OK,
        )

