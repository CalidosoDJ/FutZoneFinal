"use client";

import dynamic from "next/dynamic";

const MapaCanchas = dynamic(() => import("@/app/components/publico/MapaCanchas"), {
    ssr: false,
    loading: () => <p className="text-center p-8">Cargando mapa...</p>,
});

export default function Page() {
    return <MapaCanchas />;
}