
from django.contrib.auth.hashers import make_password, check_password
from django.utils import timezone
from decimal import Decimal
from rest_framework import serializers
from .models import Usuarios
from rest_framework import serializers
from rest_framework import serializers
from .models import Pagos
from .models import Canchas, Sede, Usuarios, Reservas
from rest_framework import serializers
from .models import Notificaciones
from rest_framework import serializers
from .models import Publicaciones
from .models import ConfiguracionPlataforma


class PublicacionSerializer(serializers.ModelSerializer):
    class Meta:
        model = Publicaciones
        fields = "__all__"

class CanchaSerializer(serializers.ModelSerializer):
    class Meta:
        model = Canchas
        fields = '__all__'


class SedeSerializer(serializers.ModelSerializer):
    class Meta:
        model = Sede
        fields = '__all__'





class UsuarioSerializer(serializers.ModelSerializer):
    class Meta:
        model = Usuarios
        fields = [
            "id_usuario",
            "nombre_completo",
            "username",
            "email",
            "telefono",
            "foto_url",
            "estado",
            "fecha_registro",
            "id_rol",
        ]

        read_only_fields = [
            "id_usuario",
            "username",
            "estado",
            "fecha_registro",
            "id_rol",
        ]

class RegistroUsuarioSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True)

    class Meta:
        model = Usuarios
        fields = [
            'nombre_completo',
            'username',
            'email',
            'password',
            'telefono',
        ]

    def validate_email(self, value):
        email_limpio = value.strip().lower()
        if Usuarios.objects.filter(email__iexact=email_limpio).exists():
            raise serializers.ValidationError('Este correo ya está registrado.')
        return email_limpio

    def validate_username(self, value):
        username_limpio = value.strip()
        if Usuarios.objects.filter(username__iexact=username_limpio).exists():
            raise serializers.ValidationError('Este nombre de usuario ya está en uso.')
        return username_limpio

    def create(self, validated_data):
        password = validated_data.pop('password')

        usuario = Usuarios.objects.create(
            id_rol_id=2,
            password_hash=make_password(password),
            estado='Activo',
            **validated_data
        )

        return usuario
# class RegistroUsuarioSerializer(serializers.ModelSerializer):
#     password = serializers.CharField(write_only=True)

#     class Meta:
#         model = Usuarios
#         fields = [
#             'nombre_completo',
#             'username',
#             'email',
#             'password',
#             'telefono',
#         ]

#     def create(self, validated_data):
#         password = validated_data.pop('password')

#         usuario = Usuarios.objects.create(
#             id_rol_id=2,
#             password_hash=make_password(password),
#             estado='activo',
#             **validated_data
#         )

#         return usuario

class LoginSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True)

    def validate(self, data):
        email = data['email'].strip().lower()
        password = data['password']

        usuario = Usuarios.objects.filter(email__iexact=email).first()
        if not usuario:
            raise serializers.ValidationError(
                'El correo o la contraseña son incorrectos.'
            )

        if not check_password(password, usuario.password_hash):
            raise serializers.ValidationError(
                'El correo o la contraseña son incorrectos.'
            )

        if (usuario.estado or '').strip().lower() != 'activo':
            raise serializers.ValidationError(
                'El usuario se encuentra inactivo.'
            )

        data['usuario'] = usuario
        return data
# class LoginSerializer(serializers.Serializer):
#     email = serializers.EmailField()
#     password = serializers.CharField(write_only=True)

#     def validate(self, data):
#         email = data['email']
#         password = data['password']

#         try:
#             usuario = Usuarios.objects.get(email=email)
#         except Usuarios.DoesNotExist:
#             raise serializers.ValidationError(
#                 'El correo o la contraseña son incorrectos.'
#             )

#         if not check_password(password, usuario.password_hash):
#             raise serializers.ValidationError(
#                 'El correo o la contraseña son incorrectos.'
#             )

#         if usuario.estado != 'activo':
#             raise serializers.ValidationError(
#                 'El usuario se encuentra inactivo.'
#             )

#         data['usuario'] = usuario
#         return data


class ReservaSerializer(serializers.ModelSerializer):
    nombre_usuario = serializers.CharField(
        source='id_usuario.nombre_completo',
        read_only=True
    )
    nombre_cancha = serializers.CharField(
        source='id_cancha.nombre',
        read_only=True
    )

    class Meta:
        model = Reservas
        fields = [
            'id_reserva',
            'id_usuario',
            'nombre_usuario',
            'id_cancha',
            'nombre_cancha',
            'fecha_reserva',
            'hora_inicio',
            'hora_fin',
            'total',
            'estado',
            'fecha_creacion',
        ]
        read_only_fields = [
            'id_reserva',
            'nombre_usuario',
            'nombre_cancha',
            'total',
            'estado',
            'fecha_creacion',
        ]

    def validate(self, data):
        cancha = data.get(
            'id_cancha',
            getattr(self.instance, 'id_cancha', None)
        )
        fecha = data.get(
            'fecha_reserva',
            getattr(self.instance, 'fecha_reserva', None)
        )
        inicio = data.get(
            'hora_inicio',
            getattr(self.instance, 'hora_inicio', None)
        )
        fin = data.get(
            'hora_fin',
            getattr(self.instance, 'hora_fin', None)
        )

        if inicio and fin and inicio >= fin:
            raise serializers.ValidationError(
                'La hora de inicio debe ser anterior a la hora de finalización.'
            )

        if fecha and fecha < timezone.localdate():
            raise serializers.ValidationError(
                'No puedes reservar una fecha que ya pasó.'
            )

        if cancha and fecha and inicio and fin:
            reservas_existentes = Reservas.objects.filter(
                id_cancha=cancha,
                fecha_reserva=fecha,
                hora_inicio__lt=fin,
                hora_fin__gt=inicio,
            ).exclude(
                estado__in=['cancelada', 'cancelado', 'anulada']
            )

            if self.instance:
                reservas_existentes = reservas_existentes.exclude(
                    id_reserva=self.instance.id_reserva
                )

            if reservas_existentes.exists():
                raise serializers.ValidationError(
                    'La cancha ya tiene una reserva en ese horario.'
                )

        return data

    def create(self, validated_data):
        cancha = validated_data['id_cancha']
        inicio = validated_data['hora_inicio']
        fin = validated_data['hora_fin']

        inicio_minutos = inicio.hour * 60 + inicio.minute
        fin_minutos = fin.hour * 60 + fin.minute
        duracion_horas = Decimal(
            fin_minutos - inicio_minutos
        ) / Decimal('60')

        total = cancha.precio_hora * duracion_horas

        request = self.context.get('request')
        if request:
            req_arb = str(
                request.data.get('requiere_arbitro', '')
            ).lower() in ('true', '1', 'si', 'sí')

            if req_arb:
                config = ConfiguracionPlataforma.objects.first()
                costo_arbitro = Decimal(
                    str(getattr(config, 'tarifa_arbitro', None) or '50000')
                )
                total += costo_arbitro

        return Reservas.objects.create(
            **validated_data,
            total=total,
            estado='pendiente',
            fecha_creacion=timezone.now()
        )

class PagoSerializer(serializers.ModelSerializer):
    nombre_usuario = serializers.CharField(
        source="id_reserva.id_usuario.nombre_completo",
        read_only=True
    )

    nombre_cancha = serializers.CharField(
        source="id_reserva.id_cancha.nombre",
        read_only=True
    )

    fecha_reserva = serializers.DateField(
        source="id_reserva.fecha_reserva",
        read_only=True
    )

    class Meta:
        model = Pagos
        fields = [
            "id_pago",
            "id_reserva",
            "nombre_usuario",
            "nombre_cancha",
            "fecha_reserva",
            "monto",
            "metodo_pago",
            "comprobante_url",
            "estado",
            "fecha_pago",
        ]

        read_only_fields = [
            "id_pago",
            "nombre_usuario",
            "nombre_cancha",
            "fecha_reserva",
            "fecha_pago",
        ]

    def validate(self, data):
        reserva = data.get(
            "id_reserva",
            getattr(self.instance, "id_reserva", None)
        )

        metodo = data.get(
            "metodo_pago",
            getattr(self.instance, "metodo_pago", None)
        )

        if reserva is None:
            raise serializers.ValidationError(
                {"id_reserva": "Debes seleccionar una reserva."}
            )

        if metodo not in ["Efectivo", "Nequi"]:
            raise serializers.ValidationError(
                {"metodo_pago": "El método debe ser Efectivo o Nequi."}
            )

        # El monto se obtiene de la reserva para evitar
        # que el frontend envíe un valor arbitrario.
        if self.instance is None:
            data["monto"] = reserva.total

        return data


class NotificacionSerializer(serializers.ModelSerializer):
    class Meta:
        model = Notificaciones
        fields = [
            "id_notificacion",
            "id_usuario",
            "titulo",
            "mensaje",
            "tipo",
            "id_referencia",
            "leido",
            "fecha_envio",
        ]
        read_only_fields = [
            "id_notificacion",
            "id_usuario",
            "titulo",
            "mensaje",
            "tipo",
            "id_referencia",
            "fecha_envio",
        ]
        
from .models import CommunityMessage, MensajePrivado

class CommunityMessageSerializer(serializers.ModelSerializer):
    autor_id = serializers.IntegerField(source="id_usuario.id_usuario", read_only=True)
    autor_nombre = serializers.CharField(source="id_usuario.nombre_completo", read_only=True)
    autor_username = serializers.CharField(source="id_usuario.username", read_only=True)
    autor_foto = serializers.CharField(source="id_usuario.foto_url", read_only=True)

    class Meta:
        model = CommunityMessage
        fields = [
            "id_mensaje",
            "autor_id",
            "autor_nombre",
            "autor_username",
            "autor_foto",
            "content",
            "category",
            "match_date",
            "spots_needed",
            "created_at",
        ]
        read_only_fields = ["id_mensaje", "autor_id", "created_at"]


class MensajePrivadoSerializer(serializers.ModelSerializer):
    remitente_nombre = serializers.CharField(source="id_remitente.nombre_completo", read_only=True)
    destinatario_nombre = serializers.CharField(source="id_destinatario.nombre_completo", read_only=True)

    class Meta:
        model = MensajePrivado
        fields = [
            "id_mensaje_privado",
            "id_remitente",
            "id_destinatario",
            "remitente_nombre",
            "destinatario_nombre",
            "contenido",
            "fecha_envio",
            "leido",
        ]
        read_only_fields = ["id_remitente", "fecha_envio", "leido"]

class ConfiguracionSerializer(serializers.ModelSerializer):
    class Meta:
        model = ConfiguracionPlataforma
        fields = "__all__"
        
from .models import (
    ArbitroPartidos,
    ArbitroPartidoResumen,
    ArbitroPartidoEventos,
    PerfilArbitro,
)

class ArbitroPartidoEventoSerializer(serializers.ModelSerializer):
    class Meta:
        model = ArbitroPartidoEventos
        fields = "__all__"


class ArbitroPartidoResumenSerializer(serializers.ModelSerializer):
    eventos = ArbitroPartidoEventoSerializer(
        source="arbitropartidoeventos_set", many=True, read_only=True
    )

    class Meta:
        model = ArbitroPartidoResumen
        fields = "__all__"


class ArbitroPartidoSerializer(serializers.ModelSerializer):
    resumen = ArbitroPartidoResumenSerializer(
        source="arbitropartidoresumen", read_only=True
    )

    class Meta:
        model = ArbitroPartidos
        fields = "__all__"


class PerfilArbitroSerializer(serializers.ModelSerializer):
    nombre = serializers.CharField(source="id_usuario.nombre_completo", read_only=True)
    correo = serializers.CharField(source="id_usuario.email", read_only=True)
    telefono = serializers.CharField(source="id_usuario.telefono", read_only=True)
    foto = serializers.CharField(source="id_usuario.foto_url", read_only=True)

    class Meta:
        model = PerfilArbitro
        fields = "__all__"