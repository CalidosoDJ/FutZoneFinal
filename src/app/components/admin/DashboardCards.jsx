"use client";

import { useEffect, useState } from "react";
import { FaChartBar, FaFutbol } from "react-icons/fa";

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

export default function DashboardCharts() {
    const [resumenDias, setResumenDias] = useState([
        { dia: "Lun", total: 0, porcentaje: 0 },
        { dia: "Mar", total: 0, porcentaje: 0 },
        { dia: "Mié", total: 0, porcentaje: 0 },
        { dia: "Jue", total: 0, porcentaje: 0 },
        { dia: "Vie", total: 0, porcentaje: 0 },
        { dia: "Sáb", total: 0, porcentaje: 0 },
        { dia: "Dom", total: 0, porcentaje: 0 },
    ]);
    const [resumenCanchas, setResumenCanchas] = useState([]);
    const [cargando, setCargando] = useState(true);

    useEffect(() => {
        const cargarDatosReales = async () => {
            try {
                const [resReservas, resCanchas] = await Promise.all([
                    fetch(`${API_URL}/api/reservas/`, {
                        headers: { Accept: "application/json" },
                        cache: "no-store",
                    }),
                    fetch(`${API_URL}/api/canchas/`, {
                        headers: { Accept: "application/json" },
                        cache: "no-store",
                    }).catch(() => null),
                ]);

                let reservas = [];
                if (resReservas.ok) {
                    const dataReservas = await resReservas.json();
                    reservas = extraerLista(dataReservas);
                } else {
                    reservas = JSON.parse(localStorage.getItem("reservas")) || [];
                }

                // Mapa de id_cancha -> nombre por si el serializer devuelve solo el ID
                const mapaCanchas = {};
                if (resCanchas && resCanchas.ok) {
                    const dataCanchas = await resCanchas.json();
                    extraerLista(dataCanchas).forEach((c) => {
                        const id = c.id_cancha ?? c.id;
                        const nombre =
                            c.nombre ||
                            c.nombre_cancha ||
                            c.nombre_comercial ||
                            `Cancha #${id}`;
                        if (id != null) mapaCanchas[id] = nombre;
                    });
                }

                // --- 1. AGRUPACIÓN REAL POR DÍA DE LA SEMANA ---
                const diasSemana = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
                const conteoDias = { Lun: 0, Mar: 0, Mié: 0, Jue: 0, Vie: 0, Sáb: 0, Dom: 0 };

                reservas.forEach((r) => {
                    const fechaRaw = r.fecha_reserva || r.fecha || r.created_at;
                    if (fechaRaw) {
                        const soloFecha = String(fechaRaw).split("T")[0];
                        const [year, month, day] = soloFecha.split("-").map(Number);

                        if (year && month && day) {
                            const fechaObj = new Date(year, month - 1, day);
                            const diaNombre = diasSemana[fechaObj.getDay()];

                            if (conteoDias[diaNombre] !== undefined) {
                                conteoDias[diaNombre] += 1;
                            }
                        }
                    }
                });

                const maxReservas = Math.max(...Object.values(conteoDias), 1);
                const diasOrdenados = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];

                const dataDiasFormatted = diasOrdenados.map((dia) => ({
                    dia,
                    total: conteoDias[dia],
                    porcentaje: Math.round((conteoDias[dia] / maxReservas) * 100),
                }));

                // --- 2. AGRUPACIÓN REAL POR CANCHA RESERVADA ---
                const conteoCanchas = {};
                reservas.forEach((r) => {
                    let nombreCancha = "Cancha Sin Nombre";

                    if (typeof r.id_cancha === "object" && r.id_cancha !== null) {
                        nombreCancha =
                            r.id_cancha.nombre ||
                            r.id_cancha.nombre_cancha ||
                            r.id_cancha.nombre_comercial ||
                            "Cancha Sin Nombre";
                    } else if (r.id_cancha != null && mapaCanchas[r.id_cancha]) {
                        nombreCancha = mapaCanchas[r.id_cancha];
                    } else {
                        nombreCancha =
                            r.nombre_cancha ||
                            r.nombreCancha ||
                            r.cancha ||
                            (r.id_cancha ? `Cancha #${r.id_cancha}` : "Cancha Sin Nombre");
                    }

                    conteoCanchas[nombreCancha] = (conteoCanchas[nombreCancha] || 0) + 1;
                });

                const totalReservas = reservas.length || 1;
                const dataCanchasFormatted = Object.keys(conteoCanchas)
                    .map((cancha) => ({
                        nombre: cancha,
                        total: conteoCanchas[cancha],
                        porcentaje: Math.round((conteoCanchas[cancha] / totalReservas) * 100),
                    }))
                    .sort((a, b) => b.total - a.total);

                setResumenDias(dataDiasFormatted);
                setResumenCanchas(dataCanchasFormatted);
            } catch (error) {
                console.error("Error cargando estadísticas del dashboard:", error);
            } finally {
                setCargando(false);
            }
        };

        cargarDatosReales();
    }, []);

    return (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mt-10">
            {/* Gráfica de Reservas por Día */}
            <div className="bg-white p-6 rounded-3xl shadow-lg border border-gray-100">
                <div className="flex items-center justify-between mb-6">
                    <h3 className="text-xl font-bold text-gray-800 flex items-center gap-2">
                        <FaChartBar className="text-green-500" />
                        Comportamiento Semanal de Reservas
                    </h3>
                    <span className="text-xs text-gray-400 bg-gray-100 px-3 py-1 rounded-full font-medium">
                        {cargando ? "Cargando..." : "Datos reales"}
                    </span>
                </div>

                <div className="flex items-end justify-between h-48 gap-2 pt-8">
                    {resumenDias.map((item, idx) => (
                        <div key={idx} className="flex-1 flex flex-col items-center gap-2">
                            <span className="text-xs font-bold text-gray-600">
                                {item.total}
                            </span>
                            <div className="w-full bg-gray-100 rounded-t-xl h-36 flex items-end overflow-hidden p-1">
                                <div
                                    style={{ height: `${item.porcentaje}%` }}
                                    className="w-full bg-gradient-to-t from-green-600 to-emerald-400 rounded-t-lg transition-all duration-500"
                                ></div>
                            </div>
                            <span className="text-xs font-medium text-gray-500">
                                {item.dia}
                            </span>
                        </div>
                    ))}
                </div>
            </div>

            {/* Gráfica de Popularidad por Cancha */}
            <div className="bg-white p-6 rounded-3xl shadow-lg border border-gray-100">
                <div className="flex items-center justify-between mb-6">
                    <h3 className="text-xl font-bold text-gray-800 flex items-center gap-2">
                        <FaFutbol className="text-green-500" />
                        Popularidad por Cancha
                    </h3>
                    <span className="text-xs text-gray-400 bg-gray-100 px-3 py-1 rounded-full font-medium">
                        {cargando ? "Cargando..." : "Uso real"}
                    </span>
                </div>

                <div className="space-y-4">
                    {cargando ? (
                        <p className="text-center text-gray-400 py-12">
                            Cargando estadísticas de la base de datos...
                        </p>
                    ) : resumenCanchas.length > 0 ? (
                        resumenCanchas.map((cancha, idx) => (
                            <div key={idx} className="space-y-1">
                                <div className="flex justify-between text-sm font-semibold text-gray-700">
                                    <span>{cancha.nombre}</span>
                                    <span className="text-green-600">
                                        {cancha.total} reservas ({cancha.porcentaje}%)
                                    </span>
                                </div>
                                <div className="w-full bg-gray-100 h-3 rounded-full overflow-hidden">
                                    <div
                                        className="bg-green-500 h-full rounded-full transition-all duration-500"
                                        style={{ width: `${cancha.porcentaje}%` }}
                                    ></div>
                                </div>
                            </div>
                        ))
                    ) : (
                        <p className="text-center text-gray-400 py-12">
                            Aún no hay reservas registradas por ningún usuario.
                        </p>
                    )}
                </div>
            </div>
        </div>
    );
}