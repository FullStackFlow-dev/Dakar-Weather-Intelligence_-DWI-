"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import { useEffect, useRef, useState } from "react";
import type { Map as MapLibreMap, Marker } from "maplibre-gl";
import { LAYERS, type LocationReading, type MapLayer } from "@/lib/locations";

export default function LocationMap({ readings, layer, selected, onSelect }: {
  readings: LocationReading[]; layer: MapLayer; selected: string; onSelect: (key: string) => void;
}) {
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const markers = useRef<Marker[]>([]);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [tileError, setTileError] = useState(false);
  useEffect(() => {
    let disposed = false;
    let map: MapLibreMap | undefined;
    void import("maplibre-gl").then((lib) => {
      if (disposed || !container.current) return;
      lib.setWorkerUrl("/maplibre/maplibre-gl-worker.mjs");
      map = new lib.Map({
        container: container.current, center: [-17.41, 14.72], zoom: 9.8,
        attributionControl: { compact: true },
        style: { version: 8, sources: { osm: {
          type: "raster", tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
          tileSize: 256, maxzoom: 19, attribution: "© OpenStreetMap contributors",
        } }, layers: [{ id: "osm", type: "raster", source: "osm" }] },
      });
      map.addControl(new lib.NavigationControl(), "top-right");
      map.on("load", () => { if (!disposed) setReady(true); });
      map.on("error", () => { if (!disposed) setTileError(true); });
      mapRef.current = map;
    }).catch(() => { if (!disposed) setFailed(true); });
    return () => {
      disposed = true;
      markers.current.forEach((m) => m.remove());
      markers.current = [];
      map?.remove();
      mapRef.current = null;
    };
  }, []);
  useEffect(() => {
    let cancelled = false;
    if (!ready || !mapRef.current) return;
    void import("maplibre-gl").then((lib) => {
      const map = mapRef.current;
      if (cancelled || !map) return;
      markers.current.forEach((m) => m.remove());
      const unit = LAYERS.find((l) => l.key === layer)?.unit ?? "";
      markers.current = readings.map((r) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = `map-reading ${r.key === selected ? "selected" : ""}`;
        button.textContent = `${r.name} · ${r[layer] === null ? "—" : `${r[layer]} ${unit}`}`;
        button.addEventListener("click", () => onSelect(r.key));
        return new lib.Marker({ element: button }).setLngLat([r.longitude, r.latitude]).addTo(map);
      });
    });
    return () => { cancelled = true; };
  }, [ready, readings, layer, selected, onSelect]);
  return <div className="explorer-map">
    <div ref={container} className="explorer-map-canvas" aria-label="Carte interactive de Dakar" />
    {failed && <p className="notice">WebGL indisponible sur ce navigateur.</p>}
    {tileError && <p className="map-warning">Certaines tuiles de carte sont indisponibles.</p>}
  </div>;
}
