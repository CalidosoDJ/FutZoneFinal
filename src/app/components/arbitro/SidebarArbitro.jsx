"use client";

import { useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useArbitro } from "@/app/context/ArbitroContext";
import { useAlert } from "@/app/context/AlertContext";

import {
  FaHome,
  FaFutbol,
  FaClipboardList,
  FaBell,
  FaUserTie,
  FaSignOutAlt,
} from "react-icons/fa";

export default function SidebarArbitro() {
  const pathname = usePathname();
  const router = useRouter();
  const { arbitro, notificaciones } = useArbitro();
  const alertContext = useAlert();

  useEffect(() => {
    try {
      const usuario = JSON.parse(localStorage.getItem("usuarioLogueado") || "null");
      const rol = Number(
        usuario?.id_rol?.id_rol ??
        usuario?.id_rol?.id ??
        usuario?.id_rol ??
        usuario?.rol?.id_rol ??
        usuario?.rol?.id
      );

      // Si no hay sesión o no es Árbitro (rol 3), sacar del panel
      if (!usuario?.id_usuario || rol !== 3) {
        router.replace("/login");
      }
    } catch {
      router.replace("/login");
    }
  }, [router]);

  const noLeidas = notificaciones.filter((n) => !n.leida).length;

  const menu = [
    {
      nombre: "Dashboard",
      ruta: "/arbitro/dashboard",
      icono: <FaHome />,
    },
    {
      nombre: "Mis Partidos",
      ruta: "/arbitro/partidos-asignados",
      icono: <FaFutbol />,
    },
    {
      nombre: "Resumen Partido",
      ruta: "/arbitro/resumen-partido",
      icono: <FaClipboardList />,
    },
    {
      nombre: "Notificaciones",
      ruta: "/arbitro/notificaciones",
      icono: <FaBell />,
      badge: noLeidas,
    },
    {
      nombre: "Mi Perfil",
      ruta: "/arbitro/perfil",
      icono: <FaUserTie />,
    },
  ];

  const ejecutarCierre = () => {
    localStorage.removeItem("usuarioLogueado");
    localStorage.removeItem("token");
    localStorage.removeItem("chat-futzone");
    router.push("/login");
  };

  const cerrarSesion = () => {
    if (typeof alertContext?.confirmarAccion === "function") {
      alertContext.confirmarAccion({
        titulo: "¿Cerrar sesión?",
        mensaje: "Saldrás del panel del árbitro de FutZone.",
        textoConfirmar: "Cerrar sesión",
        onConfirmar: ejecutarCierre,
      });
    } else {
      ejecutarCierre();
    }
  };

  return (
    <aside className="fixed top-0 left-0 w-72 h-screen bg-slate-900 text-white flex flex-col justify-between shadow-xl overflow-y-auto z-40">
      <div>
        <div className="p-8 border-b border-slate-700">
          <h1 className="text-3xl font-bold text-green-500">⚽ FutZone</h1>
          <p className="text-sm text-gray-400 mt-2">Panel del Árbitro</p>
        </div>

        <div className="p-6 flex items-center gap-4">
          <img
            src={arbitro?.foto || "https://i.pravatar.cc/300?img=15"}
            alt={arbitro?.nombre || "Árbitro"}
            className="w-14 h-14 rounded-full border-2 border-green-500 object-cover bg-slate-800"
          />

          <div className="min-w-0">
            <h2 className="font-semibold truncate">
              {arbitro?.nombre || "Árbitro"}
            </h2>
            <p className="text-sm text-gray-400 truncate">
              {arbitro?.categoria || "Árbitro Oficial"}
            </p>
            <span
              className={`text-xs font-medium ${arbitro?.disponible ? "text-green-400" : "text-slate-400"
                }`}
            >
              {arbitro?.disponible ? "🟢 Disponible" : "⚪ No disponible"}
            </span>
          </div>
        </div>

        <nav className="mt-4">
          {menu.map((item) => (
            <Link
              key={item.ruta}
              href={item.ruta}
              className={`flex items-center justify-between px-8 py-4 transition ${pathname === item.ruta
                ? "bg-green-600 font-semibold text-white"
                : "hover:bg-slate-800 text-gray-300 hover:text-white"
                }`}
            >
              <span className="flex items-center gap-4">
                <span className="text-xl">{item.icono}</span>
                {item.nombre}
              </span>

              {item.badge > 0 && (
                <span className="px-2.5 py-0.5 text-xs font-bold rounded-full bg-red-500 text-white">
                  {item.badge}
                </span>
              )}
            </Link>
          ))}
        </nav>
      </div>

      <div className="p-6 border-t border-slate-700">
        <button
          onClick={cerrarSesion}
          className="w-full flex items-center justify-center gap-3 bg-red-600 hover:bg-red-700 font-semibold py-3 rounded-xl transition cursor-pointer shadow-lg shadow-red-600/20"
        >
          <FaSignOutAlt />
          Cerrar sesión
        </button>
      </div>
    </aside>
  );
}