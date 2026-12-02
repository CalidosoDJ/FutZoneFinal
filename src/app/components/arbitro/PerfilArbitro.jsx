"use client";

import {
  FaEnvelope,
  FaPhoneAlt,
  FaMapMarkerAlt,
  FaStar,
  FaMedal,
  FaCalendarAlt,
  FaFutbol,
  FaEdit,
} from "react-icons/fa";

import { useState } from "react";
import SidebarArbitro from "./SidebarArbitro";
import InfoItem from "./InfoItem";
import CardDato from "./CardDato";
import ModalEditarPerfil from "./ModalEditarPerfil";
import { useArbitro } from "@/app/context/ArbitroContext";

export default function PerfilArbitro() {
  const { arbitro, actualizarArbitro } = useArbitro();
  const [editando, setEditando] = useState(false);

  return (
    <main className="bg-gray-100 min-h-screen">
      <SidebarArbitro />

      <section className="ml-72 min-h-screen px-8 py-8">
        <div className="max-w-7xl mx-auto">
          <section className="bg-white rounded-2xl shadow-lg overflow-hidden border border-slate-200">
            {/* Encabezado */}
            <div className="h-40 bg-gradient-to-r from-green-600 to-emerald-500"></div>

            <div className="px-8 pb-8">
              {/* Foto */}
              <div className="-mt-16 flex flex-col items-center">
                <img
                  src={arbitro.foto || "https://i.pravatar.cc/300?img=15"}
                  alt={arbitro.nombre}
                  className="w-32 h-32 rounded-full border-4 border-white shadow-lg object-cover bg-slate-100"
                />

                <h2 className="text-3xl font-bold mt-4 text-slate-800">
                  {arbitro.nombre}
                </h2>

                <p className="text-gray-500 font-medium">{arbitro.categoria}</p>

                <button
                  type="button"
                  onClick={() => setEditando(true)}
                  className="mt-5 bg-green-600 hover:bg-green-700 text-white px-6 py-3 rounded-xl font-semibold flex items-center gap-2 transition cursor-pointer shadow-sm"
                >
                  <FaEdit />
                  Editar Perfil
                </button>
              </div>

              {/* Información */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-10">
                <InfoItem
                  icon={<FaEnvelope />}
                  titulo="Correo Electrónico"
                  valor={arbitro.correo || "No registrado"}
                />

                <InfoItem
                  icon={<FaPhoneAlt />}
                  titulo="Teléfono"
                  valor={arbitro.telefono || "No registrado"}
                />

                <InfoItem
                  icon={<FaMapMarkerAlt />}
                  titulo="Ciudad"
                  valor={arbitro.ciudad || "Popayán"}
                />

                <InfoItem
                  icon={<FaCalendarAlt />}
                  titulo="Fecha de ingreso"
                  valor={arbitro.ingreso || "-"}
                />
              </div>

              {/* Estadísticas */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-10">
                <CardDato
                  icon={<FaFutbol />}
                  titulo="Partidos Arbitrados"
                  valor={arbitro.partidosDirigidos}
                  color="text-green-600"
                />

                <CardDato
                  icon={<FaStar />}
                  titulo="Calificación"
                  valor={Number(arbitro.calificacion || 5).toFixed(1)}
                  color="text-yellow-500"
                />

                <CardDato
                  icon={<FaMedal />}
                  titulo="Categoría"
                  valor={arbitro.categoria}
                  color="text-blue-600"
                />
              </div>
            </div>
          </section>
        </div>
      </section>

      <ModalEditarPerfil
        isOpen={editando}
        onClose={() => setEditando(false)}
        arbitro={arbitro}
        onGuardar={actualizarArbitro}
      />
    </main>
  );
}