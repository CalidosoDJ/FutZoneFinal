"use client";

import {
  FaMapMarkerAlt,
  FaCalendarAlt,
  FaClock,
  FaFutbol,
  FaMoneyBillWave,
} from "react-icons/fa";
import { useRouter } from "next/navigation";
import { useArbitro } from "@/app/context/ArbitroContext";
import { useAlert } from "@/app/context/AlertContext";

export default function TarjetaPartido({
  id,
  num_partido,
  local,
  visitante,
  cancha,
  fecha,
  hora,
  categoria,
  estado,
  pago,
  resumen,
}) {
  const router = useRouter();
  const { setPartidoSeleccionado, responderPartido } = useArbitro();
  const { confirmarAccion } = useAlert();

  const colorEstado = {
    Pendiente: "bg-yellow-100 text-yellow-700",
    Confirmado: "bg-emerald-100 text-emerald-700",
    "En Curso": "bg-blue-100 text-blue-700",
    Finalizado: "bg-green-100 text-green-700",
    Rechazado: "bg-red-100 text-red-700",
    Cancelado: "bg-red-100 text-red-700",
  };

  function dirigirPartido() {
    setPartidoSeleccionado({
      id,
      id_asignacion: id,
      num_partido,
      local,
      visitante,
      cancha,
      fecha,
      hora,
      categoria,
      estado,
      pago,
      resumen,
    });

    router.push("/arbitro/resumen-partido");
  }

  const handleRechazar = () => {
    confirmarAccion({
      titulo: "¿Rechazar asignación?",
      mensaje: `Vas a rechazar el partido ${local} vs ${visitante} en ${cancha}.`,
      textoConfirmar: "Sí, rechazar",
      onConfirmar: () => responderPartido(id, "rechazar"),
    });
  };

  const esPendiente = (estado || "").toLowerCase() === "pendiente";
  const esRechazado =
    (estado || "").toLowerCase() === "rechazado" ||
    (estado || "").toLowerCase() === "cancelado";
  const esFinalizado = (estado || "").toLowerCase() === "finalizado";

  return (
    <article className="bg-white rounded-2xl shadow-md hover:shadow-xl transition duration-300 p-6 border border-gray-100 flex flex-col justify-between">
      <div>
        <div className="flex justify-between items-center">
          <h2 className="font-bold text-lg text-slate-800">
            ⚽ Partido #{num_partido || id}
          </h2>

          <span
            className={`px-4 py-1.5 rounded-full text-sm font-semibold ${colorEstado[estado] || "bg-slate-100 text-slate-700"
              }`}
          >
            {estado}
          </span>
        </div>

        <div className="my-6">
          <h3 className="text-2xl font-bold text-slate-800 text-center">
            {local}
          </h3>

          {esFinalizado && resumen ? (
            <p className="text-center text-2xl font-extrabold text-green-600 my-2">
              {resumen.goles_local} - {resumen.goles_visitante}
            </p>
          ) : (
            <p className="text-center text-slate-500 font-semibold my-2">VS</p>
          )}

          <h3 className="text-2xl font-bold text-slate-800 text-center">
            {visitante}
          </h3>
        </div>

        <div className="space-y-2.5 text-gray-700 text-sm">
          <p className="flex items-center gap-3">
            <FaMapMarkerAlt className="text-green-600 shrink-0" />
            <span>{cancha}</span>
          </p>

          <p className="flex items-center gap-3">
            <FaCalendarAlt className="text-green-600 shrink-0" />
            <span>{fecha}</span>
          </p>

          <p className="flex items-center gap-3">
            <FaClock className="text-green-600 shrink-0" />
            <span>{hora}</span>
          </p>

          <p className="flex items-center gap-3">
            <FaFutbol className="text-green-600 shrink-0" />
            <span>{categoria}</span>
          </p>

          <p className="flex items-center gap-3">
            <FaMoneyBillWave className="text-green-600 shrink-0" />
            <span>
              Pago arbitraje: ${Number(pago || 50000).toLocaleString("es-CO")} COP
            </span>
          </p>
        </div>
      </div>

      {esPendiente ? (
        <div className="mt-7 grid grid-cols-2 gap-3">
          <button
            onClick={() => responderPartido(id, "aceptar")}
            className="bg-green-600 hover:bg-green-700 text-white py-3 rounded-xl font-semibold transition cursor-pointer"
          >
            ✓ Aceptar
          </button>
          <button
            onClick={handleRechazar}
            className="bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 py-3 rounded-xl font-semibold transition cursor-pointer"
          >
            ✕ Rechazar
          </button>
        </div>
      ) : esRechazado ? (
        <div className="mt-7 w-full bg-slate-100 text-slate-500 py-3 rounded-xl font-semibold text-center text-sm">
          Asignación rechazada
        </div>
      ) : (
        <button
          onClick={dirigirPartido}
          className={`mt-7 w-full py-3 rounded-xl font-semibold transition cursor-pointer ${esFinalizado
              ? "bg-slate-800 hover:bg-slate-900 text-white"
              : "bg-green-600 hover:bg-green-700 text-white"
            }`}
        >
          {esFinalizado ? "Ver Acta del Partido" : "Dirigir Partido"}
        </button>
      )}
    </article>
  );
}