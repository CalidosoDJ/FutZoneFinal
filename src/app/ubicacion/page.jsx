"use client";

import dynamic from "next/dynamic";

const MapaComponent = dynamic(
    () => import("@/app/components/publico/MapaComponent"),
    {
        ssr: false,
        loading: () => <p className="text-center p-8">Cargando mapa...</p>,
    }
);

export default function UbicacionPage() {
    return (
        <div className="relative">
            {/* Logo flotante */}
            <div className="absolute top-3 left-13 z-[1000] bg-white p-3 rounded-xl shadow-lg flex items-center gap-3">
                <img
                    src="/icons/futzone logo.jpeg"
                    alt="FutZone"
                    className="w-12 h-12"
                />

                <div>
                    <h3 className="font-bold text-green-700">
                        FutZone
                    </h3>

                    <p className="text-sm text-gray-500">
                        Complejo Deportivo
                    </p>
                </div>
            </div>

            <MapaComponent />
        </div>
    );
}