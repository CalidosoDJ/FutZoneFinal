"use client";

import { useEffect, useState, useCallback } from "react";
import DetallePagoModal from "./DetallePagoModal";
import FacturaModal from "./FacturaModal";
import PagoModal from "./PagoModal";
import { useAlert } from "@/app/context/AlertContext";
import {
    FaSearch,
    FaMoneyBillWave,
    FaCheckCircle,
    FaClock,
    FaTimesCircle,
    FaEye,
    FaTrash,
    FaPlus,
    FaCheck,
    FaTimes,
} from "react-icons/fa";

const API_PAGOS = (process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000") + "/api/pagos/";

export default function PagosComponent() {
    const [pagos, setPagos] = useState([]);
    const [cargando, setCargando] = useState(true);
    const [mostrarModal, setMostrarModal] = useState(false);
    const [busqueda, setBusqueda] = useState("");
    const [mostrarDetalle, setMostrarDetalle] = useState(false);
    const [pagoSeleccionado, setPagoSeleccionado] = useState(null);
    const [mostrarFactura, setMostrarFactura] = useState(false);
    const { mostrarAlerta } = useAlert();

    const [formulario, setFormulario] = useState({
        idReserva: "",
        cliente: "",
        cancha: "",
        valor: 0,
        metodo: "Efectivo",
        referenciaSistema: "",
        referenciaNequi: "",
        comprobante: "",
        estado: "Pendiente",
        fecha: "",
    });

    const cargarPagos = useCallback(async () => {
        setCargando(true);
        try {
            const res = await fetch(API_PAGOS);
            if (!res.ok) throw new Error("Error al consultar los pagos en Django.");
            const data = await res.json();
            const lista = Array.isArray(data) ? data : data.results || [];

            const refsLocales = JSON.parse(localStorage.getItem("referenciasPagos") || "{}");

            const pagosNormalizados = lista.map((p) => {
                const refAux = refsLocales[p.id_pago] || {};
                return {
                    id: p.id_pago,
                    idReserva: p.id_reserva,
                    cliente: p.nombre_usuario || "Cliente",
                    cancha: p.nombre_cancha || "Cancha",
                    valor: Number(p.monto || 0),
                    metodo: p.metodo_pago || "Efectivo",
                    referenciaSistema: refAux.referenciaSistema || `FTZ-PAGO-${p.id_pago}`,
                    referenciaNequi: refAux.referenciaNequi || (p.metodo_pago === "Nequi" ? "Ver comprobante" : "N/A"),
                    comprobante: p.comprobante_url || "",
                    estado: p.estado || "Pendiente",
                    fecha: p.fecha_reserva || p.fecha_pago || "",
                };
            });

            setPagos(pagosNormalizados);
        } catch (error) {
            console.error("Error cargando pagos:", error);
        } finally {
            setCargando(false);
        }
    }, []);

    useEffect(() => {
        cargarPagos();
    }, [cargarPagos]);

    // Estadísticas
    const ingresos = pagos
        .filter((p) => p.estado === "Pagado")
        .reduce((a, b) => a + Number(b.valor), 0);

    const pagados = pagos.filter((p) => p.estado === "Pagado").length;
    const pendientes = pagos.filter((p) => p.estado === "Pendiente").length;
    const rechazados = pagos.filter((p) => p.estado === "Rechazado").length;

    const aprobarPago = async (id) => {
        try {
            const res = await fetch(`${API_PAGOS}${id}/aprobar/`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
            });

            if (!res.ok) {
                const err = await res.json().catch(() => ({}));
                throw new Error(err.error || "No se pudo aprobar el pago.");
            }

            mostrarAlerta("Pago aprobado y reserva confirmada correctamente.");
            await cargarPagos();
        } catch (error) {
            console.error("Error aprobando pago:", error);
            mostrarAlerta(error.message);
        }
    };

    const rechazarPago = async (id) => {
        try {
            const res = await fetch(`${API_PAGOS}${id}/rechazar/`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
            });

            if (!res.ok) {
                const err = await res.json().catch(() => ({}));
                throw new Error(err.error || "No se pudo rechazar el pago.");
            }

            mostrarAlerta("Pago rechazado. Se notificó al jugador.");
            await cargarPagos();
        } catch (error) {
            console.error("Error rechazando pago:", error);
            mostrarAlerta(error.message);
        }
    };

    const eliminarPago = async (id) => {
        if (!confirm("¿Eliminar este registro de pago?")) return;

        try {
            const res = await fetch(`${API_PAGOS}${id}/`, {
                method: "DELETE",
            });

            if (!res.ok) throw new Error("No se pudo eliminar el pago.");
            await cargarPagos();
        } catch (error) {
            console.error("Error eliminando pago:", error);
            mostrarAlerta(error.message);
        }
    };

    return (
        <div>
            {/* Título */}
            <div className="flex justify-between items-center mb-8">
                <h1 className="text-4xl font-bold text-gray-800">Gestión de Pagos</h1>

                <button
                    onClick={() => {
                        setFormulario({
                            idReserva: "",
                            cliente: "",
                            cancha: "",
                            valor: 0,
                            metodo: "Efectivo",
                            referenciaSistema: "",
                            referenciaNequi: "",
                            comprobante: "",
                            estado: "Pendiente",
                            fecha: "",
                        });
                        setMostrarModal(true);
                    }}
                    className="bg-green-600 hover:bg-green-700 text-white px-6 py-3 rounded-xl flex items-center gap-2 cursor-pointer transition"
                >
                    <FaPlus />
                    Registrar Pago
                </button>
            </div>

            {/* Tarjetas */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8 text-gray-700">
                <div className="bg-white rounded-2xl shadow p-6">
                    <FaMoneyBillWave className="text-green-600 text-3xl mb-3" />
                    <p className="text-gray-500">Ingresos</p>
                    <h2 className="text-3xl font-bold">${ingresos.toLocaleString("es-CO")}</h2>
                </div>

                <div className="bg-white rounded-2xl shadow p-6">
                    <FaCheckCircle className="text-green-600 text-3xl mb-3" />
                    <p>Pagados</p>
                    <h2 className="text-3xl font-bold">{pagados}</h2>
                </div>

                <div className="bg-white rounded-2xl shadow p-6">
                    <FaClock className="text-yellow-500 text-3xl mb-3" />
                    <p>Pendientes</p>
                    <h2 className="text-3xl font-bold">{pendientes}</h2>
                </div>

                <div className="bg-white rounded-2xl shadow p-6">
                    <FaTimesCircle className="text-red-500 text-3xl mb-3" />
                    <p>Rechazados</p>
                    <h2 className="text-3xl font-bold">{rechazados}</h2>
                </div>
            </div>

            {/* Buscar */}
            <div className="relative mb-8 text-gray-700">
                <FaSearch className="absolute top-4 left-4 text-gray-400" />
                <input
                    type="text"
                    placeholder="Buscar por cliente o cancha..."
                    value={busqueda}
                    onChange={(e) => setBusqueda(e.target.value)}
                    className="w-full border rounded-xl p-3 pl-12"
                />
            </div>

            {/* Tabla */}
            <div className="bg-white rounded-2xl shadow overflow-hidden text-gray-700 text-center">
                <table className="w-full">
                    <thead className="bg-green-600 text-white">
                        <tr>
                            <th className="p-4">Cliente</th>
                            <th>Cancha</th>
                            <th>Valor</th>
                            <th>Método</th>
                            <th>Estado</th>
                            <th>Acciones</th>
                        </tr>
                    </thead>

                    <tbody>
                        {cargando ? (
                            <tr>
                                <td colSpan={6} className="p-6 text-gray-500">
                                    Cargando pagos...
                                </td>
                            </tr>
                        ) : pagos.length === 0 ? (
                            <tr>
                                <td colSpan={6} className="p-6 text-gray-500">
                                    No hay pagos registrados todavía.
                                </td>
                            </tr>
                        ) : (
                            pagos
                                .filter(
                                    (p) =>
                                        p.cliente.toLowerCase().includes(busqueda.toLowerCase()) ||
                                        p.cancha.toLowerCase().includes(busqueda.toLowerCase())
                                )
                                .map((p) => (
                                    <tr key={p.id} className="border-b hover:bg-green-50 transition">
                                        <td className="p-4 font-medium">{p.cliente}</td>
                                        <td>{p.cancha}</td>
                                        <td className="font-bold text-green-600">
                                            ${Number(p.valor).toLocaleString("es-CO")}
                                        </td>
                                        <td>{p.metodo}</td>
                                        <td>
                                            <span
                                                className={`px-3 py-1 rounded-full text-sm font-semibold ${p.estado === "Pagado"
                                                    ? "bg-green-100 text-green-700"
                                                    : p.estado === "Pendiente"
                                                        ? "bg-yellow-100 text-yellow-700"
                                                        : "bg-red-100 text-red-700"
                                                    }`}
                                            >
                                                {p.estado}
                                            </span>
                                        </td>
                                        <td>
                                            <div className="flex justify-center items-center gap-3 text-lg">
                                                {p.estado === "Pendiente" && (
                                                    <>
                                                        <button
                                                            onClick={() => aprobarPago(p.id)}
                                                            title="Aprobar pago y confirmar reserva"
                                                            className="text-green-600 hover:text-green-800 cursor-pointer"
                                                        >
                                                            <FaCheck />
                                                        </button>

                                                        <button
                                                            onClick={() => rechazarPago(p.id)}
                                                            title="Rechazar pago"
                                                            className="text-amber-600 hover:text-amber-800 cursor-pointer"
                                                        >
                                                            <FaTimes />
                                                        </button>
                                                    </>
                                                )}

                                                <button
                                                    onClick={() => {
                                                        setPagoSeleccionado(p);
                                                        setMostrarDetalle(true);
                                                    }}
                                                    title="Ver detalle y gestionar estado"
                                                    className="text-blue-600 hover:text-blue-800 cursor-pointer"
                                                >
                                                    <FaEye />
                                                </button>

                                                <button
                                                    onClick={() => eliminarPago(p.id)}
                                                    title="Eliminar pago"
                                                    className="text-red-600 hover:text-red-800 cursor-pointer"
                                                >
                                                    <FaTrash />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))
                        )}
                    </tbody>
                </table>
            </div>

            <PagoModal
                mostrarModal={mostrarModal}
                setMostrarModal={setMostrarModal}
                formulario={formulario}
                setFormulario={setFormulario}
                onPagoCreado={cargarPagos}
            />

            <DetallePagoModal
                mostrarDetalle={mostrarDetalle}
                setMostrarDetalle={setMostrarDetalle}
                pagoSeleccionado={pagoSeleccionado}
                aprobarPago={aprobarPago}
                rechazarPago={rechazarPago}
                abrirFactura={(pago) => {
                    setPagoSeleccionado(pago);
                    setMostrarFactura(true);
                }}
            />

            <FacturaModal
                mostrarFactura={mostrarFactura}
                setMostrarFactura={setMostrarFactura}
                pago={pagoSeleccionado}
            />
        </div>
    );
}