"use client";

import { useEffect, useRef, useState } from "react";
import {
  FaTimes,
  FaSave,
  FaUser,
  FaEnvelope,
  FaPhone,
  FaMapMarkerAlt,
  FaMedal,
  FaCamera,
} from "react-icons/fa";
import ImputPerfil from "@/app/components/arbitro/ImputPerfil";

export default function ModalEditarPerfil({
  isOpen,
  onClose,
  arbitro,
  onGuardar,
}) {
  const fileInputRef = useRef(null);

  const [formulario, setFormulario] = useState({
    nombre: "",
    correo: "",
    telefono: "",
    ciudad: "Popayán",
    categoria: "",
    foto: "",
  });

  useEffect(() => {
    if (arbitro) {
      setFormulario(arbitro);
    }
  }, [arbitro]);

  const handleChange = (e) => {
    setFormulario({
      ...formulario,
      [e.target.name]: e.target.value,
    });
  };

  const handleFotoChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setFormulario((prev) => ({ ...prev, foto: reader.result }));
    };
    reader.readAsDataURL(file);
  };

  const guardar = async (e) => {
    e.preventDefault();
    await onGuardar(formulario);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-3 sm:p-5">
      <div className="bg-white text-gray-900 border border-gray-200 rounded-3xl shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden animate-fadeIn">
        {/* HEADER FIJO */}
        <div className="bg-gradient-to-r from-green-600 to-emerald-500 px-6 sm:px-8 py-4 sm:py-5 flex justify-between items-center shrink-0">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-white">
              Editar Perfil
            </h2>
            <p className="text-xs sm:text-sm text-green-100">
              Actualiza tu información personal.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center text-lg hover:rotate-90 transition cursor-pointer"
          >
            <FaTimes />
          </button>
        </div>

        {/* FORMULARIO CON SCROLL INTERNO */}
        <form
          onSubmit={guardar}
          className="flex flex-col flex-1 min-h-0 overflow-hidden"
        >
          <div className="p-5 sm:p-8 space-y-5 overflow-y-auto flex-1 text-gray-900 [&_label]:!text-gray-900 [&_input]:!bg-white [&_input]:!text-gray-900 [&_input]:!border-gray-300 [&_input]:placeholder:!text-gray-400">
            {/* FOTO */}
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pb-2">
              <img
                src={formulario.foto || "https://i.pravatar.cc/300?img=15"}
                alt="Perfil"
                className="w-24 h-24 sm:w-28 sm:h-28 rounded-full object-cover border-4 border-green-500 shadow-md"
              />

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFotoChange}
                className="hidden"
              />

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="bg-slate-800 text-white px-5 py-2.5 rounded-xl flex items-center gap-2 hover:bg-slate-900 transition cursor-pointer text-sm font-semibold"
              >
                <FaCamera />
                Cambiar Foto
              </button>
            </div>

            {/* INPUTS */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
              <ImputPerfil
                icon={<FaUser />}
                label="Nombre Completo"
                name="nombre"
                value={formulario.nombre || ""}
                onChange={handleChange}
              />

              <ImputPerfil
                icon={<FaEnvelope />}
                label="Correo"
                name="correo"
                value={formulario.correo || ""}
                onChange={handleChange}
              />

              <ImputPerfil
                icon={<FaPhone />}
                label="Teléfono"
                name="telefono"
                value={formulario.telefono || ""}
                onChange={handleChange}
              />

              <ImputPerfil
                icon={<FaMapMarkerAlt />}
                label="Ciudad"
                name="ciudad"
                value={formulario.ciudad || "Popayán"}
                onChange={handleChange}
              />

              <div className="md:col-span-2">
                <ImputPerfil
                  icon={<FaMedal />}
                  label="Categoría"
                  name="categoria"
                  value={formulario.categoria || ""}
                  onChange={handleChange}
                />
              </div>
            </div>
          </div>

          {/* BOTONES FIJOS ABAJO */}
          <div className="flex flex-col-reverse sm:flex-row justify-end gap-3 px-6 sm:px-8 py-4 bg-gray-50 border-t border-gray-200 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="w-full sm:w-auto px-6 py-2.5 rounded-xl border border-gray-300 bg-white text-gray-900 font-semibold hover:bg-gray-100 transition cursor-pointer"
            >
              Cancelar
            </button>

            <button
              type="submit"
              className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-green-600 hover:bg-green-700 text-white font-semibold flex items-center justify-center gap-2 transition cursor-pointer shadow-md"
            >
              <FaSave />
              Guardar Cambios
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}