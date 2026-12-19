"use client";

import dynamic from "next/dynamic";
import { CoastMap } from "./CoastMap";

/** MapLibre a besoin du navigateur : chargement côté client uniquement, schéma pendant le chargement. */
const LiveMap = dynamic(() => import("./LiveMap"), {
  ssr: false,
  loading: () => <CoastMap />,
});

export function MapView({ large = false, temperatureC }: { large?: boolean; temperatureC?: number }) {
  return <LiveMap large={large} temperatureC={temperatureC} />;
}
