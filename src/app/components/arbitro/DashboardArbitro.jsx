"use client";

import SidebarArbitro from "./SidebarArbitro";
import { useArbitro } from "@/app/context/ArbitroContext";
import {
  FaFutbol,
  FaCalendarAlt,
  FaStar,
  FaClipboardCheck,
} from "react-icons/fa";
import EstadisticaCard from "./EstadisticaCard";
import TarjetaPartido from "./TarjetaPartido";

export default function DashboardArbitro() {
  const { partidos, arbitro, actualizarArbitro, cargando } = useArbitro();

  const hoyISO = new Date().toISOString().split("T")[0];
  const partidosActivos = partidos.filter(
    (p) =>
      p.estado === "Pendiente" ||
      p.estado === "Confirmado" ||
      p.estado === "En Curso"
  );
  const partidosHoy = partidosActivos.filter((p) => p.fecha === hoyISO);
  const proximoPartido = partidosActivos[0];
  const primerNombre = (arbitro?.nombre || "Árbitro").split(" ")[0];

  const estadisticas = [
    {
      titulo: "Partidos Activos",
      valor: partidosActivos.length,
      icono: <FaFutbol />,
      color: "bg-green-600",
    },
    {
      titulo: "Próximo Partido",
      valor: proximoPartido ? proximoPartido.hora : "Sin asignar",
      icono: <FaCalendarAlt />,
      color: "bg-blue-500",
    },
    {
      titulo: "Calificación",
      valor: Number(arbitro?.calificacion || 5).toFixed(1),
      icono: <FaStar />,
      color: "bg-yellow-500",
    },
    {
      titulo: "Partidos Dirigidos",
      valor: arbitro?.partidosDirigidos ?? 0,
      icono: <FaClipboardCheck />,
      color: "bg-purple-500",
    },
  ];

  const toggleDisponibilidad = () => {
    actualizarArbitro({
      ...arbitro,
      disponible: !arbitro.disponible,
    });
  };

  return (
    <main className="flex bg-gray-100 min-h-screen text-gray-700">
      <SidebarArbitro />

      <section className="flex-1 ml-72 p-8">
        <header className="mb-8">
          <h1 className="text-4xl font-bold text-slate-800">
            Hola, {primerNombre} 👋
          </h1>

          <p className="text-slate-600 mt-2">
            {cargando
              ? "Cargando tu agenda arbitral..."
              : partidosHoy.length > 0
                ? `Hoy tienes ${partidosHoy.length} partido(s) programado(s) y ${partidosActivos.length} activo(s) en total.`
                : `Tienes ${partidosActivos.length} partido(s) activo(s) en tu agenda.`}
          </p>
        </header>

        <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6">
          {estadisticas.map((item, index) => (
            <EstadisticaCard
              key={index}
              titulo={item.titulo}
              valor={item.valor}
              icono={item.icono}
              color={item.color}
            />
          ))}
        </section>

        <section className="bg-white rounded-2xl mt-10 mb-8 p-6 shadow-md border border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-slate-800">
              Estado de disponibilidad
            </h2>
            <p className="text-sm text-slate-500 mt-1">
              Activa o pausa la recepción de nuevas asignaciones de partidos.
            </p>
          </div>

          <button
            onClick={toggleDisponibilidad}
            className={`inline-flex items-center gap-3 px-6 py-3 rounded-full font-semibold transition cursor-pointer ${arbitro?.disponible
                ? "bg-green-100 text-green-700 hover:bg-green-200"
                : "bg-slate-200 text-slate-700 hover:bg-slate-300"
              }`}
          >
            <span
              className={`w-3 h-3 rounded-full ${arbitro?.disponible ? "bg-green-600" : "bg-slate-500"
                }`}
            ></span>
            {arbitro?.disponible ? "Disponible" : "No disponible"}
          </button>
        </section>

        <div className="mb-4">
          <h2 className="text-2xl font-bold text-slate-800">
            Próximos encuentros
          </h2>
        </div>

        {partidosActivos.length > 0 ? (
          <div className="grid lg:grid-cols-2 gap-6">
            {partidosActivos.map((partido) => (
              <TarjetaPartido key={partido.id} {...partido} />
            ))}
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-slate-500">
            No tienes partidos pendientes o en curso por ahora.
          </div>
        )}
      </section>
    </main>
  );
}