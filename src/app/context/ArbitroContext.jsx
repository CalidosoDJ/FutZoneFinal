"use client";

import { createContext, useContext, useState, useEffect, useCallback } from "react";
import { useAlert } from "@/app/context/AlertContext";

const API_URL = (
  process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000"
)
  .replace(/\/$/, "")
  .replace(/\/api$/, "");

const ArbitroContext = createContext();

function extraerLista(data) {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.results)) return data.results;
  if (Array.isArray(data?.data)) return data.data;
  return [];
}

function formatearHora12(horaStr) {
  if (!horaStr) return "-";
  const [hStr, mStr] = String(horaStr).split(":");
  const h = parseInt(hStr, 10);
  if (Number.isNaN(h)) return horaStr;
  const ampm = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 || 12;
  return `${h12}:${mStr || "00"} ${ampm}`;
}

export function ArbitroProvider({ children }) {
  const { mostrarAlerta } = useAlert();

  const [usuarioId, setUsuarioId] = useState(null);
  const [cargando, setCargando] = useState(true);

  const [arbitro, setArbitro] = useState({
    id_perfil: null,
    id_usuario: null,
    nombre: "Árbitro FutZone",
    correo: "",
    telefono: "",
    ciudad: "Popayán",
    categoria: "Árbitro Oficial",
    partidosDirigidos: 0,
    calificacion: 5.0,
    disponible: true,
    ingreso: "-",
    foto: "https://i.pravatar.cc/300?img=15",
  });

  const [partidos, setPartidos] = useState([]);
  const [notificaciones, setNotificaciones] = useState([]);
  const [partidoSeleccionado, setPartidoSeleccionado] = useState(null);

  const recargarDatosArbitro = useCallback(async (idUserParam) => {
    const rawUser = localStorage.getItem("usuarioLogueado");
    const userLocal = rawUser ? JSON.parse(rawUser) : null;
    const idUser = idUserParam || userLocal?.id_usuario || userLocal?.id;

    if (!idUser) {
      setCargando(false);
      return;
    }

    setUsuarioId(idUser);

    try {
      const [resUser, resPerfil, resPartidos, resNotifs] = await Promise.all([
        fetch(`${API_URL}/api/usuarios/${idUser}/`, { cache: "no-store" }).catch(() => null),
        fetch(`${API_URL}/api/perfil-arbitro/?id_usuario=${idUser}`, { cache: "no-store" }).catch(() => null),
        fetch(`${API_URL}/api/arbitro-partidos/?id_usuario_arbitro=${idUser}`, { cache: "no-store" }).catch(() => null),
        fetch(`${API_URL}/api/notificaciones/?id_usuario=${idUser}`, { cache: "no-store" }).catch(() => null),
      ]);

      const userData = resUser && resUser.ok ? await resUser.json() : userLocal || {};
      const perfiles = resPerfil && resPerfil.ok ? extraerLista(await resPerfil.json()) : [];
      const perfilData = perfiles[0] || {};

      setArbitro({
        id_perfil: perfilData.id_perfil ?? null,
        id_usuario: idUser,
        nombre:
          perfilData.nombre ||
          userData.nombre_completo ||
          userData.username ||
          "Árbitro FutZone",
        correo: perfilData.correo || userData.email || "",
        telefono: perfilData.telefono || userData.telefono || "",
        ciudad: "Popayán",
        categoria: perfilData.categoria || "Árbitro Oficial",
        partidosDirigidos: Number(perfilData.partidos_dirigidos ?? 0),
        calificacion: Number(perfilData.calificacion ?? 5.0),
        disponible: Boolean(perfilData.disponible ?? 1),
        ingreso: perfilData.fecha_ingreso || "-",
        foto:
          perfilData.foto ||
          userData.foto_url ||
          "https://i.pravatar.cc/300?img=15",
      });

      if (resPartidos && resPartidos.ok) {
        const listaPartidos = extraerLista(await resPartidos.json()).map((p) => ({
          id: p.id_asignacion,
          id_asignacion: p.id_asignacion,
          num_partido: p.num_partido,
          local: p.equipo_local,
          visitante: p.equipo_visitante,
          cancha: p.sede,
          sede: p.sede,
          fecha: p.fecha_partido,
          hora: formatearHora12(p.hora_partido),
          hora_raw: p.hora_partido,
          categoria: p.categoria || "General",
          estado: p.estado || "Pendiente",
          pago: p.pago || 50000,
          resumen: p.resumen || null,
        }));
        setPartidos(listaPartidos);
      }

      if (resNotifs && resNotifs.ok) {
        const listaNotifs = extraerLista(await resNotifs.json()).map((n) => ({
          id: n.id_notificacion,
          id_notificacion: n.id_notificacion,
          id_referencia: n.id_referencia,
          tipo: (n.tipo || "sistema").toLowerCase(),
          icono:
            (n.tipo || "").toLowerCase() === "partido"
              ? "⚽"
              : (n.tipo || "").toLowerCase() === "pago"
                ? "💰"
                : "📋",
          titulo: n.titulo,
          mensaje: n.mensaje,
          fecha: n.fecha_envio
            ? new Date(n.fecha_envio).toLocaleString("es-CO")
            : "Reciente",
          leida: Boolean(n.leido),
        }));
        setNotificaciones(listaNotifs);
      }
    } catch (error) {
      console.error("Error cargando datos del árbitro:", error);
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    recargarDatosArbitro();
  }, [recargarDatosArbitro]);

  // ACEPTAR O RECHAZAR PARTIDO ASIGNADO
  const responderPartido = async (idAsignacion, decision) => {
    try {
      const res = await fetch(
        `${API_URL}/api/arbitro-partidos/${idAsignacion}/responder/`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ decision }),
        }
      );

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || "No se pudo procesar tu respuesta.");
      }

      mostrarAlerta(
        decision === "aceptar"
          ? "¡Has aceptado el partido! Ya figura en tu agenda."
          : "Has rechazado la asignación del partido.",
        decision === "aceptar" ? "exito" : "advertencia"
      );

      await recargarDatosArbitro();
    } catch (error) {
      console.error("Error respondiendo partido:", error);
      mostrarAlerta(error.message || "Error al responder partido.", "error");
    }
  };

  // MARCAR NOTIFICACIÓN COMO LEÍDA (PATCH /api/notificaciones/{id}/leida/)
  const marcarNotificacionLeida = async (idNotificacion) => {
    try {
      await fetch(`${API_URL}/api/notificaciones/${idNotificacion}/leida/`, {
        method: "PATCH",
      });
      setNotificaciones((prev) =>
        prev.map((n) =>
          n.id === idNotificacion ? { ...n, leida: true } : n
        )
      );
    } catch (error) {
      console.error("Error marcando notificación:", error);
    }
  };

  // FINALIZAR PARTIDO Y GUARDAR ACTA + EVENTOS EN MYSQL
  async function finalizarPartido(id, resumen) {
    try {
      const res = await fetch(
        `${API_URL}/api/arbitro-partidos/${id}/finalizar/`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            goles_local: resumen?.golesLocal ?? resumen?.goles_local ?? 0,
            goles_visitante:
              resumen?.golesVisitante ?? resumen?.goles_visitante ?? 0,
            observaciones: resumen?.observaciones ?? "",
            calificacion_partido: resumen?.calificacion ?? 5,
            eventos: resumen?.eventos ?? [],
          }),
        }
      );

      if (!res.ok) {
        throw new Error("No se pudo guardar el acta del partido en Django.");
      }

      mostrarAlerta(
        "Acta y resultado guardados correctamente en la base de datos.",
        "exito"
      );
      setPartidoSeleccionado(null);
      await recargarDatosArbitro();
    } catch (error) {
      console.error("Error finalizando partido:", error);
      mostrarAlerta(error.message || "Error al finalizar partido.", "error");
    }
  }

  // ACTUALIZAR PERFIL DEL ÁRBITRO EN MYSQL (usuarios + perfil_arbitro)
  const actualizarArbitro = async (nuevosDatos) => {
    try {
      if (usuarioId) {
        await fetch(`${API_URL}/api/usuarios/${usuarioId}/`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            nombre_completo: nuevosDatos.nombre,
            email: nuevosDatos.correo,
            telefono: nuevosDatos.telefono,
            foto_url: nuevosDatos.foto,
          }),
        });
      }

      if (arbitro.id_perfil) {
        await fetch(`${API_URL}/api/perfil-arbitro/${arbitro.id_perfil}/`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            categoria: nuevosDatos.categoria,
            disponible: nuevosDatos.disponible ? 1 : 0,
          }),
        });
      }

      setArbitro((prev) => ({ ...prev, ...nuevosDatos }));
      mostrarAlerta("Perfil del árbitro actualizado en la base de datos.", "exito");
    } catch (error) {
      console.error("Error actualizando perfil de árbitro:", error);
      mostrarAlerta("No se pudo guardar el perfil.", "error");
    }
  };

  return (
    <ArbitroContext.Provider
      value={{
        cargando,
        arbitro,
        setArbitro,
        actualizarArbitro,

        partidos,
        setPartidos,
        responderPartido,

        partidoSeleccionado,
        setPartidoSeleccionado,

        notificaciones,
        setNotificaciones,
        marcarNotificacionLeida,

        finalizarPartido,
        recargarDatosArbitro,
      }}
    >
      {children}
    </ArbitroContext.Provider>
  );
}

export function useArbitro() {
  return useContext(ArbitroContext);
}