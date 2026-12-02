"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import SidebarArbitro from "./SidebarArbitro";
import TimelinePartido from "./TimelinePartido";
import ModalResumen from "./ModalResumen";
import MarcadorPartido from "./MarcadorPartido";
import HeaderResumen from "./HeaderResumen";
import PanelObservaciones from "./PanelObservaciones";
import BotonesResumen from "./BotonesResumen";
import { useArbitro } from "@/app/context/ArbitroContext";
import { useAlert } from "@/app/context/AlertContext";

export default function ResumenPartido() {
  const router = useRouter();
  const { partidos, partidoSeleccionado, finalizarPartido } = useArbitro();
  const { mostrarAlerta } = useAlert();

  const partidoActivo =
    partidoSeleccionado ||
    partidos.find((p) => p.estado !== "Rechazado") ||
    null;

  const [golesLocal, setGolesLocal] = useState(0);
  const [golesVisitante, setGolesVisitante] = useState(0);
  const [observaciones, setObservaciones] = useState("");
  const [calificacion, setCalificacion] = useState(5);
  const [eventos, setEventos] = useState([]);
  const [mostrarModal, setMostrarModal] = useState(false);

  // Precargar acta si el partido ya tiene resumen guardado en MySQL
  useEffect(() => {
    if (partidoActivo?.resumen) {
      const r = partidoActivo.resumen;
      setGolesLocal(Number(r.goles_local ?? 0));
      setGolesVisitante(Number(r.goles_visitante ?? 0));
      setObservaciones(r.observaciones || "");
      setCalificacion(Number(r.calificacion_partido ?? 5));
      setEventos(
        Array.isArray(r.eventos)
          ? r.eventos.map((ev, idx) => ({
            id: ev.id_evento || idx + 1,
            tipo: ev.tipo_evento || "Gol",
            jugador: ev.jugador_nombre || "Jugador",
            minuto: Number(ev.minuto || 0),
            equipo: ev.equipo || "Local",
          }))
          : []
      );
    } else {
      setGolesLocal(0);
      setGolesVisitante(0);
      setObservaciones("");
      setCalificacion(5);
      setEventos([]);
    }
  }, [partidoActivo]);

  function agregarEvento(eventoNuevo) {
    setEventos((anteriores) =>
      [...anteriores, eventoNuevo].sort((a, b) => a.minuto - b.minuto)
    );

    const tipoLower = (eventoNuevo.tipo || "").toLowerCase();
    if (tipoLower === "gol" || tipoLower === "penal") {
      if (eventoNuevo.equipo === "Local") {
        setGolesLocal((g) => g + 1);
      } else {
        setGolesVisitante((g) => g + 1);
      }
    }
  }

  const handleAbrirConfirmacion = () => {
    if (!partidoActivo?.id) {
      mostrarAlerta(
        "Selecciona primero un partido desde 'Mis Partidos'.",
        "advertencia"
      );
      return;
    }
    setMostrarModal(true);
  };

  const handleConfirmarActa = async () => {
    if (!partidoActivo?.id) return;
    await finalizarPartido(partidoActivo.id, {
      golesLocal,
      golesVisitante,
      observaciones,
      calificacion,
      eventos,
    });
    setMostrarModal(false);
    router.push("/arbitro/partidos-asignados");
  };

  const partido = partidoActivo || {
    local: "Sin partido seleccionado",
    visitante: "Selecciona en Mis Partidos",
    cancha: "-",
    fecha: "-",
    hora: "-",
    categoria: "-",
  };

  const { local, visitante, cancha, fecha, hora, categoria } = partido;

  return (
    <main className="bg-gray-100 min-h-screen">
      <SidebarArbitro />

      <section className="ml-72 min-h-screen px-8 py-8">
        <div className="max-w-7xl mx-auto">
          <HeaderResumen />

          <MarcadorPartido
            local={local}
            visitante={visitante}
            cancha={cancha}
            fecha={fecha}
            hora={hora}
            categoria={categoria}
            golesLocal={golesLocal}
            setGolesLocal={setGolesLocal}
            golesVisitante={golesVisitante}
            setGolesVisitante={setGolesVisitante}
          />

          <div className="grid lg:grid-cols-3 gap-6 items-start">
            <div className="lg:col-span-2">
              <TimelinePartido
                eventos={eventos}
                onAgregarEvento={agregarEvento}
              />
            </div>

            <div className="space-y-6">
              <PanelObservaciones
                observaciones={observaciones}
                setObservaciones={setObservaciones}
                calificacion={calificacion}
                setCalificacion={setCalificacion}
              />

              <BotonesResumen
                onCancelar={() => {
                  setObservaciones("");
                  setCalificacion(5);
                  setGolesLocal(0);
                  setGolesVisitante(0);
                  setEventos([]);
                  mostrarAlerta("Formulario reiniciado.", "info");
                }}
                onGuardar={handleAbrirConfirmacion}
              />
            </div>
          </div>

          <ModalResumen
            abierto={mostrarModal}
            onClose={() => setMostrarModal(false)}
            onConfirmar={handleConfirmarActa}
            partido={partido}
            golesLocal={golesLocal}
            golesVisitante={golesVisitante}
            observaciones={observaciones}
            calificacion={calificacion}
            eventos={eventos}
          />
        </div>
      </section>
    </main>
  );
}