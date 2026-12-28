"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import { useEffect, useRef, useState } from "react";
import type { Map as MapLibreMap } from "maplibre-gl";
import { CoastMap } from "./CoastMap";
import { buildDwiMapStyle, Toggle3DControl } from "@/lib/map-3d-control";

/** [longitude, latitude] */
const DAKAR: [number, number] = [-17.4441, 14.6937];

/** Zones de microclimat PRÉVUES : positions approximatives, sans donnée associée. */
const ZONES: { name: string; lngLat: [number, number] }[] = [
  { name: "Plateau", lngLat: [-17.438, 14.671] },
  { name: "Almadies", lngLat: [-17.524, 14.744] },
  { name: "Yoff", lngLat: [-17.483, 14.733] },
  { name: "Guédiawaye", lngLat: [-17.412, 14.769] },
  { name: "Pikine", lngLat: [-17.391, 14.755] },
  { name: "Rufisque", lngLat: [-17.267, 14.717] },
];

/**
 * Vraie carte (MapLibre GL + fond OpenStreetMap / image satellite 3D).
 * Si WebGL est indisponible, on retombe sur le schéma illustratif (CoastMap).
 *
 * Les tuiles viennent de tile.openstreetmap.org (2D) et d'Esri World Imagery +
 * AWS Terrarium (3D).
 */
export default function LiveMap({ large = false, temperatureC }: { large?: boolean; temperatureC?: number }) {
  const container = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  const [tilesFailed, setTilesFailed] = useState(false);

  useEffect(() => {
    let map: MapLibreMap | undefined;
    let cancelled = false;

    (async () => {
      try {
        const maplibregl = await import("maplibre-gl");
        if (cancelled || !container.current) return;
        // Worker servi depuis public/ (copié par scripts/copy-maplibre-worker.mjs).
        maplibregl.setWorkerUrl("/maplibre/maplibre-gl-worker.mjs");

        const baseZoom = large ? 10.3 : 9.6;
        const m = new maplibregl.Map({
          container: container.current,
          center: DAKAR,
          zoom: baseZoom,
          maxPitch: 70,
          attributionControl: { compact: true },
          style: buildDwiMapStyle(),
        });
        map = m;
        m.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
        m.addControl(new Toggle3DControl(baseZoom), "top-right");
        m.on("error", () => setTilesFailed(true));

        const dakar = document.createElement("div");
        dakar.className = "map-pin map-pin-main";
        dakar.textContent = temperatureC === undefined ? "Dakar" : `Dakar · ${temperatureC} °C`;
        new maplibregl.Marker({ element: dakar }).setLngLat(DAKAR).addTo(m);

        for (const zone of ZONES) {
          const dot = document.createElement("div");
          dot.className = "map-pin map-pin-zone";
          dot.title = `${zone.name} (modèle Open-Meteo)`;
          dot.textContent = zone.name;
          new maplibregl.Marker({ element: dot }).setLngLat(zone.lngLat).addTo(m);
        }
      } catch {
        // WebGL indisponible ou échec de chargement : repli sur le schéma.
        if (!cancelled) setFailed(true);
      }
    })();

    let resizeRaf: number | null = null;
    const ro =
      typeof ResizeObserver !== "undefined" && container.current
        ? new ResizeObserver(() => {
            if (resizeRaf !== null) window.cancelAnimationFrame(resizeRaf);
            resizeRaf = window.requestAnimationFrame(() => map?.resize());
          })
        : null;
    if (ro && container.current) ro.observe(container.current);

    return () => {
      cancelled = true;
      if (resizeRaf !== null) window.cancelAnimationFrame(resizeRaf);
      ro?.disconnect();
      map?.remove();
    };
  }, [large, temperatureC]);

  if (failed) return <CoastMap large={large} />;

  return (
    <figure className={`map${large ? " map-large" : ""}`}>
      <div ref={container} className="map-canvas" role="region" aria-label="Carte de Dakar et de sa banlieue" />
      {tilesFailed && <figcaption>Fond de carte indisponible</figcaption>}
    </figure>
  );
}
