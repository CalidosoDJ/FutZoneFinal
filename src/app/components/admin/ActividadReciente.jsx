"use client";

import { useEffect, useState } from "react";
import {
    UserPlus,
    CalendarCheck,
    CalendarX,
    CreditCard,
    MapPin,
    Clock,
} from "lucide-react";

const API_URL = (
    process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000"
)
    .replace(/\/$/, "")
    .replace(/\/api$/, "");

function extraerLista(data) {
    if (Array.isArray(data)) return data;
    if (Array.isArray(data?.results)) return data.results;
    if (Array.isArray(data?.data)) return data.data;
    return [];
}

function obtenerTimestamp(fechaRaw, fallbackId = 0) {
    if (fechaRaw) {
        const parsed = new Date(fechaRaw).getTime();
        if (!Number.isNaN(parsed)) return parsed;
    }
    return Number(fallbackId) || 0;
}

export default function ActividadReciente() {
    const [actividades, setActividades] = useState([]);
    const [cargando, setCargando] = useState(true);

    useEffect(() => {
        const cargarActividadReal = async () => {
            try {
                const [resUsuarios, resReservas, resPagos, resCanchas] =
                    await Promise.all([
                        fetch(`${API_URL}/api/usuarios/`, {
                            headers: { Accept: "application/json" },
                            cache: "no-store",
                        }).catch(() => null),
                        fetch(`${API_URL}/api/reservas/`, {
                            headers: { Accept: "application/json" },
                            cache: "no-store",
                        }).catch(() => null),
                        fetch(`${API_URL}/api/pagos/`, {
                            headers: { Accept: "application/json" },
                            cache: "no-store",
                        }).catch(() => null),
                        fetch(`${API_URL}/api/canchas/`, {
                            headers: { Accept: "application/json" },
                            cache: "no-store",
                        }).catch(() => null),
                    ]);

                const usuarios =
                    resUsuarios && resUsuarios.ok
                        ? extraerLista(await resUsuarios.json())
                        : [];
                const reservas =
                    resReservas && resReservas.ok
                        ? extraerLista(await resReservas.json())
                        : [];
                const pagos =
                    resPagos && resPagos.ok
                        ? extraerLista(await resPagos.json())
                        : [];
                const canchas =
                    resCanchas && resCanchas.ok
                        ? extraerLista(await resCanchas.json())
                        : [];

                // Mapas de apoyo para resolver nombres cuando Django devuelve solo IDs
                const mapaUsuarios = {};
                usuarios.forEach((u) => {
                    const id = u.id_usuario ?? u.id;
                    const nombre =
                        u.nombre_completo ||
                        u.nombre ||
                        u.username ||
                        u.email ||
                        `Usuario #${id}`;
                    if (id != null) mapaUsuarios[id] = nombre;
                });

                const mapaCanchas = {};
                canchas.forEach((c) => {
                    const id = c.id_cancha ?? c.id;
                    const nombre =
                        c.nombre ||
                        c.nombre_cancha ||
                        c.nombre_comercial ||
                        `Cancha #${id}`;
                    if (id != null) mapaCanchas[id] = nombre;
                });

                const listaActividades = [];

                // 1. NUEVOS USUARIOS REGISTRADOS
                usuarios.forEach((u) => {
                    const id = u.id_usuario ?? u.id;
                    const nombre =
                        u.nombre_completo ||
                        u.nombre ||
                        u.username ||
                        u.email ||
                        "Un usuario";
                    const fechaRaw =
                        u.fecha_registro || u.created_at || u.fecha_creacion || null;

                    listaActividades.push({
                        id: `user-${id || u.email}`,
                        titulo: "Nuevo usuario registrado",
                        detalle: `${nombre} se unió a FutZone`,
                        fechaRaw,
                        sortKey: obtenerTimestamp(fechaRaw, id),
                        icono: <UserPlus className="text-green-600" size={18} />,
                        borderColor: "border-green-600",
                        bgColor: "bg-green-50",
                    });
                });

                // 2. RESERVAS REALIZADAS Y CANCELADAS
                reservas.forEach((r) => {
                    const id = r.id_reserva ?? r.id;
                    const estado = String(r.estado || "").trim().toLowerCase();
                    const esCancelada = estado === "cancelada";

                    const nombreUsuario =
                        (typeof r.id_usuario === "object" && r.id_usuario !== null
                            ? r.id_usuario.nombre_completo ||
                            r.id_usuario.nombre ||
                            r.id_usuario.username
                            : mapaUsuarios[r.id_usuario]) ||
                        r.usuarioNombre ||
                        r.nombre_usuario ||
                        "Un jugador";

                    const nombreCancha =
                        (typeof r.id_cancha === "object" && r.id_cancha !== null
                            ? r.id_cancha.nombre || r.id_cancha.nombre_cancha
                            : mapaCanchas[r.id_cancha]) ||
                        r.cancha ||
                        r.nombre_cancha ||
                        "una cancha";

                    const fechaJuego = r.fecha_reserva || r.fecha || "Fecha N/A";
                    const fechaRaw =
                        r.created_at || r.fecha_creacion || r.fecha_reserva || r.fecha;

                    listaActividades.push({
                        id: `res-${id || Math.random()}`,
                        titulo: esCancelada
                            ? "Reserva cancelada"
                            : "Nueva reserva realizada",
                        detalle: `${nombreUsuario} ${esCancelada ? "canceló" : "reservó"
                            } ${nombreCancha} (${fechaJuego})`,
                        fechaRaw,
                        sortKey: obtenerTimestamp(fechaRaw, id),
                        icono: esCancelada ? (
                            <CalendarX className="text-red-600" size={18} />
                        ) : (
                            <CalendarCheck className="text-emerald-600" size={18} />
                        ),
                        borderColor: esCancelada
                            ? "border-red-600"
                            : "border-emerald-600",
                        bgColor: esCancelada ? "bg-red-50" : "bg-emerald-50/70",
                    });
                });

                // 3. PAGOS REGISTRADOS / APROBADOS
                pagos.forEach((p) => {
                    const id = p.id_pago ?? p.id;
                    const estado = String(p.estado || "pendiente").toLowerCase();
                    const monto = Number(p.monto ?? p.total ?? p.valor ?? 0);
                    const montoTexto = monto
                        ? ` por $${monto.toLocaleString("es-CO")}`
                        : "";
                    const fechaRaw =
                        p.fecha_pago || p.created_at || p.fecha_creacion || null;

                    listaActividades.push({
                        id: `pago-${id || Math.random()}`,
                        titulo:
                            estado === "aprobado" || estado === "confirmado"
                                ? "Pago aprobado"
                                : "Comprobante de pago recibido",
                        detalle: `Pago #${id || ""}${montoTexto} (${estado})`,
                        fechaRaw,
                        sortKey: obtenerTimestamp(fechaRaw, id),
                        icono: <CreditCard className="text-green-600" size={18} />,
                        borderColor: "border-green-600",
                        bgColor: "bg-green-50/70",
                    });
                });

                // 4. CANCHAS REGISTRADAS / ACTUALIZADAS
                canchas.forEach((c) => {
                    const id = c.id_cancha ?? c.id;
                    const nombre =
                        c.nombre || c.nombre_cancha || `Cancha #${id}`;
                    const fechaRaw =
                        c.updated_at || c.created_at || c.fecha_creacion || null;

                    listaActividades.push({
                        id: `cancha-${id || Math.random()}`,
                        titulo: "Cancha disponible en sistema",
                        detalle: `${nombre} (${c.tipo || "Fútbol"})`,
                        fechaRaw,
                        sortKey: obtenerTimestamp(fechaRaw, id),
                        icono: <MapPin className="text-amber-600" size={18} />,
                        borderColor: "border-amber-500",
                        bgColor: "bg-amber-50/70",
                    });
                });

                // Ordenar por marca de tiempo / ID más reciente
                listaActividades.sort((a, b) => b.sortKey - a.sortKey);

                setActividades(listaActividades.slice(0, 6));
            } catch (error) {
                console.error("Error cargando actividad reciente:", error);
            } finally {
                setCargando(false);
            }
        };

        cargarActividadReal();
    }, []);

    const formatearTiempo = (fechaRaw) => {
        if (!fechaRaw) return "Reciente";
        const fecha = new Date(fechaRaw);
        if (Number.isNaN(fecha.getTime())) return String(fechaRaw);

        return fecha.toLocaleDateString("es-CO", {
            day: "numeric",
            month: "short",
            hour: "2-digit",
            minute: "2-digit",
        });
    };

    return (
        <div className="bg-white rounded-2xl shadow-lg p-6 text-gray-700">
            <div className="flex justify-between items-center mb-5">
                <h2 className="text-xl font-bold text-gray-900">
                    Actividad Reciente
                </h2>
                <span className="text-xs font-semibold bg-green-100 text-green-700 px-3 py-1 rounded-full flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-green-600 animate-pulse" />
                    {cargando ? "Cargando..." : "En vivo"}
                </span>
            </div>

            <div className="space-y-4">
                {cargando ? (
                    <div className="text-center py-8 text-gray-400 text-sm">
                        Sincronizando actividad de la base de datos...
                    </div>
                ) : actividades.length > 0 ? (
                    actividades.map((a) => (
                        <div
                            key={a.id}
                            className={`border-l-4 ${a.borderColor} pl-4 py-2 pr-3 rounded-r-xl ${a.bgColor} transition hover:translate-x-1`}
                        >
                            <div className="flex justify-between items-start gap-2">
                                <div className="flex items-center gap-2">
                                    {a.icono}
                                    <h3 className="font-bold text-gray-800 text-sm">
                                        {a.titulo}
                                    </h3>
                                </div>

                                <span className="text-[11px] text-gray-400 flex items-center gap-1 shrink-0">
                                    <Clock size={12} />
                                    {formatearTiempo(a.fechaRaw)}
                                </span>
                            </div>

                            <p className="text-xs text-gray-600 mt-1 pl-6">
                                {a.detalle}
                            </p>
                        </div>
                    ))
                ) : (
                    <div className="text-center py-8 text-gray-400 text-sm">
                        No hay actividad registrada aún en el sistema.
                    </div>
                )}
            </div>
        </div>
    );
}