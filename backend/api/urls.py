
from django.urls import path, include
from rest_framework.routers import DefaultRouter
from django.conf import settings
from django.conf.urls.static import static
from .views import google_auth
from .views import ChatbotAPIView

from .views import (
    PagoViewSet,
    ReservaViewSet,
    CanchaViewSet,
    SedeViewSet,
    UsuarioViewSet,
    LoginViewSet,
    NotificacionViewSet,
    PublicacionViewSet,
    ConfiguracionViewSet,
    PerfilArbitroViewSet,
    ArbitroPartidosViewSet,
    comunidad_mensajes,
    chat_privado,
    asistente
)

# Primero creamos el router
router = DefaultRouter()

# Después registramos las rutas
router.register("pagos", PagoViewSet, basename="pagos")
router.register("reservas", ReservaViewSet, basename="reservas")
router.register("canchas", CanchaViewSet, basename="canchas")
router.register("sedes", SedeViewSet, basename="sedes")
router.register("usuarios", UsuarioViewSet, basename="usuarios")
router.register("login", LoginViewSet, basename="login")
router.register( "notificaciones",  NotificacionViewSet, basename="notificaciones",)
router.register(r"publicaciones",PublicacionViewSet,basename="publicaciones")
router.register(r"configuracion", ConfiguracionViewSet, basename="configuracion")
router.register(r"perfil-arbitro", PerfilArbitroViewSet, basename="perfil-arbitro")
router.register(r"arbitro-partidos", ArbitroPartidosViewSet, basename="arbitro-partidos")

# Finalmente, declaramos las URL
urlpatterns = [
    path("asistente/", asistente, name="asistente"),
    path("auth/google/", google_auth, name="google_auth"),
    path("chatbot/", ChatbotAPIView.as_view(), name="futzone-chatbot"),
    path("comunidad/", comunidad_mensajes, name="comunidad_mensajes"),
    path("chat/<int:usuario_id>/", chat_privado, name="chat_privado"),
    path("", include(router.urls)),
] + static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)