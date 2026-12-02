"use client";

import { createContext, useContext, useState, useCallback } from "react";
import {
    CheckCircle2,
    XCircle,
    AlertTriangle,
    Info,
    X,
} from "lucide-react";

const AlertContext = createContext(null);

export function AlertProvider({ children }) {
    const [toasts, setToasts] = useState([]);
    const [confirmacion, setConfirmacion] = useState(null);

    const cerrarToast = useCallback((id) => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
    }, []);

    const mostrarAlerta = useCallback(
        (mensaje, tipo = "info", titulo = "") => {
            const id = Date.now() + Math.random();
            const titulosDefecto = {
                exito: "¡Operación exitosa!",
                error: "Algo salió mal",
                advertencia: "Atención",
                info: "Información",
            };

            setToasts((prev) => [
                ...prev,
                {
                    id,
                    mensaje,
                    tipo,
                    titulo: titulo || titulosDefecto[tipo] || "FutZone",
                },
            ]);

            setTimeout(() => {
                cerrarToast(id);
            }, 4200);
        },
        [cerrarToast]
    );

    const confirmarAccion = useCallback((arg1, arg2, arg3) => {
        if (typeof arg1 === "object" && arg1 !== null) {
            setConfirmacion({
                titulo: arg1.titulo || "Confirmar acción",
                mensaje: arg1.mensaje || "",
                textoConfirmar: arg1.textoConfirmar || "Confirmar",
                onConfirmar: () => {
                    setConfirmacion(null);
                    if (typeof arg1.onConfirmar === "function") {
                        arg1.onConfirmar();
                    }
                },
                onCancelar: () => {
                    setConfirmacion(null);
                    if (typeof arg1.onCancelar === "function") {
                        arg1.onCancelar();
                    }
                },
            });
        } else {
            setConfirmacion({
                titulo: arg3 || "Confirmar acción",
                mensaje: String(arg1 || ""),
                textoConfirmar: "Confirmar",
                onConfirmar: () => {
                    setConfirmacion(null);
                    if (typeof arg2 === "function") {
                        arg2();
                    }
                },
                onCancelar: () => setConfirmacion(null),
            });
        }
    }, []);

    const estilosTipo = {
        exito: {
            borde: "border-green-500/50 bg-zinc-950/95 shadow-green-950/40",
            resplandor: "from-green-600/20 via-transparent to-transparent",
            iconoBg: "bg-green-600 text-white shadow-lg shadow-green-600/30",
            barra: "bg-green-500",
            Icono: CheckCircle2,
        },
        error: {
            borde: "border-red-500/50 bg-zinc-950/95 shadow-red-950/40",
            resplandor: "from-red-600/20 via-transparent to-transparent",
            iconoBg: "bg-red-600 text-white shadow-lg shadow-red-600/30",
            barra: "bg-red-500",
            Icono: XCircle,
        },
        advertencia: {
            borde: "border-amber-500/50 bg-zinc-950/95 shadow-amber-950/40",
            resplandor: "from-amber-500/20 via-transparent to-transparent",
            iconoBg: "bg-amber-500 text-zinc-950 shadow-lg shadow-amber-500/30",
            barra: "bg-amber-500",
            Icono: AlertTriangle,
        },
        info: {
            borde: "border-green-500/40 bg-zinc-950/95 shadow-green-950/30",
            resplandor: "from-green-600/15 via-transparent to-transparent",
            iconoBg: "bg-green-600/25 text-green-400 border border-green-500/40",
            barra: "bg-green-600",
            Icono: Info,
        },
    };

    return (
        <AlertContext.Provider value={{ mostrarAlerta, confirmarAccion }}>
            {children}

            {/* Animación de barra de tiempo para los toasts */}
            <style jsx global>{`
                @keyframes futzone-progress {
                    from {
                        width: 100%;
                    }
                    to {
                        width: 0%;
                    }
                }
            `}</style>

            {/* Contenedor de Notificaciones Toast */}
            <div className="fixed top-5 right-5 z-[9999] flex flex-col gap-3 w-full max-w-sm pointer-events-none px-4 sm:px-0">
                {toasts.map((toast) => {
                    const cfg = estilosTipo[toast.tipo] || estilosTipo.info;
                    const Icono = cfg.Icono;

                    return (
                        <div
                            key={toast.id}
                            className={`group pointer-events-auto relative overflow-hidden rounded-2xl border ${cfg.borde} text-white shadow-2xl backdrop-blur-xl p-4 flex items-start gap-3.5 transition-all duration-300 hover:scale-[1.02] hover:-translate-x-1 animate-in slide-in-from-right-10 fade-in`}
                        >
                            {/* Degradado ambiental sutil */}
                            <div
                                className={`pointer-events-none absolute inset-0 bg-gradient-to-r ${cfg.resplandor}`}
                            />

                            {/* Ícono */}
                            <div
                                className={`relative z-10 w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-transform duration-300 group-hover:scale-110 group-hover:rotate-3 ${cfg.iconoBg}`}
                            >
                                <Icono className="w-5 h-5" />
                            </div>

                            {/* Contenido */}
                            <div className="relative z-10 flex-1 min-w-0">
                                <div className="flex items-center gap-2">
                                    <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-ping" />
                                    <p className="text-sm font-extrabold text-white tracking-tight leading-tight">
                                        {toast.titulo}
                                    </p>
                                </div>
                                <p className="text-xs text-zinc-300 mt-1.5 leading-relaxed">
                                    {toast.mensaje}
                                </p>
                            </div>

                            {/* Botón Cerrar */}
                            <button
                                onClick={() => cerrarToast(toast.id)}
                                aria-label="Cerrar notificación"
                                className="relative z-10 text-zinc-400 hover:text-white hover:bg-white/10 rounded-lg transition-all duration-200 cursor-pointer p-1.5 active:scale-90"
                            >
                                <X className="w-4 h-4" />
                            </button>

                            {/* Barra de progreso decreciente (4.2s exactos) */}
                            <div className="absolute bottom-0 left-0 right-0 h-1 bg-zinc-800/80">
                                <div
                                    className={`h-full ${cfg.barra}`}
                                    style={{
                                        animation: "futzone-progress 4.2s linear forwards",
                                    }}
                                />
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* Modal de Confirmación Animado */}
            {confirmacion && (
                <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 animate-in fade-in duration-200">
                    <div className="relative overflow-hidden w-full max-w-md rounded-3xl bg-zinc-950 border border-green-500/30 text-white p-6 shadow-2xl shadow-green-950/40 animate-in zoom-in-95 slide-in-from-bottom-4 duration-300">
                        {/* Franja superior verde */}
                        <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-green-600 via-emerald-400 to-green-600" />

                        <div className="flex items-center gap-3.5 mb-4 mt-1">
                            <div className="w-12 h-12 rounded-2xl bg-green-600/20 border border-green-500/30 text-green-400 flex items-center justify-center shadow-inner animate-pulse">
                                <AlertTriangle className="w-6 h-6" />
                            </div>
                            <div>
                                <span className="text-[10px] font-bold uppercase tracking-widest text-green-500">
                                    FutZone • Confirmación
                                </span>
                                <h3 className="text-lg font-extrabold text-white leading-tight">
                                    {confirmacion.titulo}
                                </h3>
                            </div>
                        </div>

                        <p className="text-sm text-zinc-300 leading-relaxed mb-6 bg-zinc-900/70 border border-zinc-800/80 rounded-2xl p-4">
                            {confirmacion.mensaje}
                        </p>

                        <div className="flex justify-end gap-3">
                            <button
                                onClick={confirmacion.onCancelar}
                                className="px-5 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700/80 text-zinc-300 hover:text-white text-sm font-semibold transition-all duration-200 cursor-pointer active:scale-95"
                            >
                                Cancelar
                            </button>
                            <button
                                onClick={confirmacion.onConfirmar}
                                className="px-6 py-2.5 rounded-xl bg-green-600 hover:bg-green-500 text-white text-sm font-bold shadow-lg shadow-green-600/30 hover:shadow-green-500/40 transition-all duration-200 cursor-pointer hover:-translate-y-0.5 active:scale-95"
                            >
                                Confirmar
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </AlertContext.Provider>
    );
}

export function useAlert() {
    const ctx = useContext(AlertContext);
    if (!ctx) {
        throw new Error("useAlert debe usarse dentro de AlertProvider");
    }
    return ctx;
}