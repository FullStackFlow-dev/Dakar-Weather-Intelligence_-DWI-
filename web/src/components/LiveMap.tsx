"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import { useEffect, useRef, useState } from "react";
import type { Map as MapLibreMap } from "maplibre-gl";
import { CoastMap } from "./CoastMap";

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
 * Vraie carte (MapLibre GL + fond OpenStreetMap). Aucune donnée météo n'y est
 * dessinée : pas de radar ni de pluie. Si WebGL est indisponible, on retombe sur
 * le schéma illustratif (CoastMap).
 *
 * Les tuiles viennent de tile.openstreetmap.org, ce qui est acceptable pour du
 * développement et un faible trafic. Pour la production, utiliser un fournisseur
 * de tuiles dédié (politique d'usage d'OpenStreetMap).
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

        const m = new maplibregl.Map({
          container: container.current,
          center: DAKAR,
          zoom: large ? 10.3 : 9.6,
          attributionControl: { compact: true },
          style: {
            version: 8,
            sources: {
              osm: {
                type: "raster",
                tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
                tileSize: 256,
                maxzoom: 19,
                attribution: "© OpenStreetMap contributors",
              },
            },
            layers: [{ id: "osm", type: "raster", source: "osm" }],
          },
        });
        map = m;
        m.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
        m.on("error", () => setTilesFailed(true));

        const dakar = document.createElement("div");
        dakar.className = "map-pin map-pin-main";
        dakar.textContent = temperatureC === undefined ? "Dakar" : `Dakar · ${temperatureC} °C`;
        new maplibregl.Marker({ element: dakar }).setLngLat(DAKAR).addTo(m);

        for (const zone of ZONES) {
          const dot = document.createElement("div");
          dot.className = "map-pin map-pin-zone";
          dot.title = `${zone.name} (zone de microclimat prévue)`;
          dot.textContent = zone.name;
          new maplibregl.Marker({ element: dot }).setLngLat(zone.lngLat).addTo(m);
        }
      } catch {
        // WebGL indisponible ou échec de chargement : repli sur le schéma.
        if (!cancelled) setFailed(true);
      }
    })();

    return () => {
      cancelled = true;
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
