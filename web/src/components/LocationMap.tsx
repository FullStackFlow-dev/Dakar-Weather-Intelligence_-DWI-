"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import { useCallback, useEffect, useRef, useState } from "react";
import type { IControl, Map as MapLibreMap, Marker, RasterTileSource } from "maplibre-gl";
import { buildDwiMapStyle, Toggle3DControl } from "@/lib/map-3d-control";
import type { CitySummaryForecast } from "@/lib/senegal-forecast";
import type { MetarStation } from "@/lib/stations";
import { glyphSvgMarkup, LayerButtonIcon } from "./ForecastWeatherIcons";

export type ForecastLayerKey = "temperature" | "weather" | "wind" | "precip" | "sun" | "uv";

export const FORECAST_LAYERS: {
  key: ForecastLayerKey;
  label: string;
  title: string;
}[] = [
  { key: "temperature", label: "Température", title: "Température actuelle, minimale et maximale" },
  { key: "weather", label: "Météo", title: "Conditions météorologiques et icônes" },
  { key: "wind", label: "Vent", title: "Vitesse, direction et rafales de vent" },
  { key: "precip", label: "Précipitations", title: "Quantité (mm), probabilité (%) et radar pluie" },
  { key: "sun", label: "Soleil", title: "Lever, coucher et durée d'ensoleillement" },
  { key: "uv", label: "Indice UV", title: "Indice UV et niveau de risque" },
];

const DAKAR_HOME = { center: [-17.41, 14.725] as [number, number], zoom: 10.6 };
// Le flux public gratuit de RainViewer ne sert des tuiles radar réelles que jusqu'au zoom 7.
// Au-delà (z >= 8), il renvoie une image « Zoom Level Not Supported » : MapLibre suréchantillonne
// donc la tuile z=7 au-dessus du fond OSM/Esri qui reste net jusqu'au zoom 16.
const RAINVIEWER_MIN_ZOOM = 0;
const RAINVIEWER_MAX_ZOOM = 7;

class RecenterDakarControl implements IControl {
  private map: MapLibreMap | null = null;
  private container: HTMLDivElement | null = null;
  private button: HTMLButtonElement | null = null;

  onAdd(map: MapLibreMap): HTMLElement {
    this.map = map;
    const container = document.createElement("div");
    container.className = "maplibregl-ctrl maplibregl-ctrl-group map-recenter-ctrl";

    const button = document.createElement("button");
    button.type = "button";
    button.className = "map-recenter-btn";
    button.title = "Recentrer sur Dakar";
    button.setAttribute("aria-label", "Recentrer la carte sur Dakar");
    button.innerHTML = `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><line x1="12" y1="2" x2="12" y2="6"/><line x1="12" y1="18" x2="12" y2="22"/><line x1="2" y1="12" x2="6" y2="12"/><line x1="18" y1="12" x2="22" y2="12"/></svg>`;
    button.addEventListener("click", this.handleClick);

    container.appendChild(button);
    this.container = container;
    this.button = button;
    return container;
  }

  onRemove(): void {
    this.button?.removeEventListener("click", this.handleClick);
    this.container?.remove();
    this.container = null;
    this.button = null;
    this.map = null;
  }

  private readonly handleClick = () => {
    this.map?.flyTo({
      center: DAKAR_HOME.center,
      zoom: DAKAR_HOME.zoom,
      pitch: 0,
      bearing: 0,
      duration: 650,
    });
  };
}

function fmtShortTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const m = iso.match(/T(\d{2}:\d{2})/);
  return m ? m[1] : "—";
}

function uvToneClass(uv: number | null): string {
  if (uv === null) return "uv-na";
  if (uv < 3) return "uv-low";
  if (uv < 6) return "uv-mod";
  if (uv < 8) return "uv-high";
  if (uv < 11) return "uv-vhigh";
  return "uv-ext";
}

function uvRiskLabel(uv: number | null): string {
  if (uv === null) return "—";
  if (uv < 3) return "Faible";
  if (uv < 6) return "Modéré";
  if (uv < 8) return "Élevé";
  if (uv < 11) return "Très élevé";
  return "Extrême";
}

function buildCityCardElement(
  city: CitySummaryForecast,
  dayIndex: number,
  layer: ForecastLayerKey,
  isSelected: boolean,
  onSelect: (key: string) => void,
): HTMLButtonElement {
  const day = city.daily[dayIndex] ?? city.daily[0];
  const isToday = dayIndex === 0;

  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = `fm-city-card${isSelected ? " selected" : ""}${city.tier === "dakar" ? " tier-dakar" : city.tier === "senegal" ? " tier-senegal" : " tier-other"}`;
  btn.setAttribute("aria-pressed", String(isSelected));
  btn.title = `${city.name} (${city.country}) — ${day?.conditionLabel ?? city.current.conditionLabel}`;
  btn.addEventListener("click", (e) => {
    e.stopPropagation();
    onSelect(city.key);
  });

  // Left icon block
  const iconBox = document.createElement("span");
  iconBox.className = "fm-card-icon";
  if (layer === "wind") {
    const dir = isToday ? city.current.windDirDeg : day?.windDirDeg;
    const arrow = document.createElement("span");
    arrow.className = "fm-card-wind-arrow";
    arrow.textContent = "↓";
    if (typeof dir === "number") {
      arrow.style.transform = `rotate(${dir}deg)`;
    }
    arrow.setAttribute("aria-hidden", "true");
    iconBox.appendChild(arrow);
  } else if (layer === "uv") {
    const uvVal = day?.uvMax ?? null;
    iconBox.className = `fm-card-icon fm-uv-badge ${uvToneClass(uvVal)}`;
    iconBox.textContent = uvVal !== null ? `${Math.round(uvVal)}` : "—";
  } else if (layer === "sun") {
    iconBox.innerHTML = glyphSvgMarkup("sunny");
  } else if (layer === "precip") {
    iconBox.innerHTML = glyphSvgMarkup((day?.rainMm ?? 0) > 0 ? "rain" : "cloudy");
  } else {
    iconBox.innerHTML = glyphSvgMarkup(isToday ? city.current.glyph : (day?.glyph ?? city.current.glyph));
  }
  btn.appendChild(iconBox);

  // Right text block
  const body = document.createElement("span");
  body.className = "fm-card-body";

  const topLine = document.createElement("span");
  topLine.className = "fm-card-title";
  const nameSpan = document.createElement("span");
  nameSpan.className = "fm-card-name";
  nameSpan.textContent = city.name;
  topLine.appendChild(nameSpan);

  if (layer === "temperature" && isToday && city.current.tempC !== null) {
    const curSpan = document.createElement("span");
    curSpan.className = "fm-card-cur";
    curSpan.textContent = `${Math.round(city.current.tempC)}°`;
    topLine.appendChild(curSpan);
  }
  body.appendChild(topLine);

  const subLine = document.createElement("span");
  subLine.className = "fm-card-sub";

  if (layer === "temperature") {
    const min = day?.minC !== null && day?.minC !== undefined ? `${Math.round(day.minC)}°` : "—";
    const max = day?.maxC !== null && day?.maxC !== undefined ? `${Math.round(day.maxC)}°` : "—";
    subLine.textContent = `${min} | ${max}`;
  } else if (layer === "weather") {
    subLine.textContent = isToday ? city.current.conditionLabel : (day?.conditionLabel ?? "—");
  } else if (layer === "wind") {
    const spd = isToday ? city.current.windKmh : day?.windMaxKmh;
    const gusts = isToday ? city.current.windGustsKmh : day?.windGustsMaxKmh;
    const dir = isToday ? city.current.windDirLabel : day?.windDirLabel;
    const spdText = spd !== null && spd !== undefined ? `${Math.round(spd)} km/h` : "—";
    const gustText = gusts !== null && gusts !== undefined ? ` · raf. ${Math.round(gusts)}` : "";
    subLine.textContent = `${spdText}${dir ? ` ${dir}` : ""}${gustText}`;
  } else if (layer === "precip") {
    const mm = day?.rainMm;
    const prob = day?.rainProbPct;
    const mmText = mm !== null && mm !== undefined ? `${mm.toFixed(1).replace(".", ",")} mm` : "—";
    const probText = prob !== null && prob !== undefined ? ` · ${Math.round(prob)} %` : "";
    subLine.textContent = `${mmText}${probText}`;
  } else if (layer === "sun") {
    const rise = fmtShortTime(day?.sunrise);
    const set = fmtShortTime(day?.sunset);
    const hrs = day?.sunshineHours !== null && day?.sunshineHours !== undefined ? ` (${day.sunshineHours.toFixed(1).replace(".", ",")} h)` : "";
    subLine.textContent = `${rise}–${set}${hrs}`;
  } else {
    const uvVal = day?.uvMax ?? null;
    subLine.textContent = uvVal !== null ? `UV ${uvVal.toFixed(1).replace(".", ",")} · ${uvRiskLabel(uvVal)}` : "UV indisponible";
  }
  body.appendChild(subLine);
  btn.appendChild(body);
  return btn;
}

export default function LocationMap({
  cities,
  stations = [],
  layer,
  dayIndex,
  selectedKey,
  radarTileUrl,
  showRadarButton,
  radarEnabled,
  onToggleRadar,
  onLayerChange,
  onSelectCity,
  flyToRequest,
}: {
  cities: CitySummaryForecast[];
  stations?: MetarStation[];
  layer: ForecastLayerKey;
  dayIndex: number;
  selectedKey: string;
  radarTileUrl: string | null;
  showRadarButton: boolean;
  radarEnabled: boolean;
  onToggleRadar: () => void;
  onLayerChange: (layer: ForecastLayerKey) => void;
  onSelectCity: (key: string) => void;
  flyToRequest?: { key: string; lat: number; lon: number; nonce: number } | null;
}) {
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const mapLibRef = useRef<typeof import("maplibre-gl") | null>(null);
  const cityMarkers = useRef<Marker[]>([]);
  const stationMarkers = useRef<Marker[]>([]);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [tileError, setTileError] = useState(false);
  const [radarError, setRadarError] = useState(false);
  const [viewTick, setViewTick] = useState(0);

  const bumpView = useCallback(() => setViewTick((t) => t + 1), []);

  useEffect(() => {
    let disposed = false;
    let map: MapLibreMap | undefined;
    void import("maplibre-gl")
      .then((lib) => {
        if (disposed || !container.current) return;
        mapLibRef.current = lib;
        lib.setWorkerUrl("/maplibre/maplibre-gl-worker.mjs");
        map = new lib.Map({
          container: container.current,
          center: DAKAR_HOME.center,
          zoom: DAKAR_HOME.zoom,
          minZoom: 2.2,
          maxZoom: 16,
          maxPitch: 70,
          attributionControl: { compact: true },
          style: buildDwiMapStyle(),
        });
        // Zoom +, −, Recenter Dakar, and 3D/2D placed in BOTTOM-RIGHT as requested.
        map.addControl(new lib.NavigationControl({ showCompass: false }), "bottom-right");
        map.addControl(new RecenterDakarControl(), "bottom-right");
        map.addControl(new Toggle3DControl(DAKAR_HOME.zoom), "bottom-right");

        map.on("load", () => {
          if (!disposed) setReady(true);
        });
        map.on("moveend", bumpView);
        map.on("zoomend", bumpView);
        map.on("error", (event) => {
          if (disposed) return;
          const ev = event as { sourceId?: string; error?: { name?: string } };
          if (ev.error?.name === "AbortError") return;
          if (ev.sourceId === "dwi-radar") {
            setRadarError(true);
          } else {
            setTileError(true);
          }
        });
        map.on("sourcedata", (event) => {
          if (disposed || !event.isSourceLoaded) return;
          if (event.sourceId === "dwi-radar") {
            setRadarError(false);
          } else if (event.sourceId === "osm" || event.sourceId === "satellite") {
            setTileError(false);
          }
        });
        mapRef.current = map;
      })
      .catch(() => {
        if (!disposed) setFailed(true);
      });

    let resizeRaf: number | null = null;
    const ro =
      typeof ResizeObserver !== "undefined" && container.current
        ? new ResizeObserver(() => {
            if (resizeRaf !== null) window.cancelAnimationFrame(resizeRaf);
            resizeRaf = window.requestAnimationFrame(() => {
              map?.resize();
              bumpView();
            });
          })
        : null;
    if (ro && container.current) ro.observe(container.current);

    return () => {
      disposed = true;
      if (resizeRaf !== null) window.cancelAnimationFrame(resizeRaf);
      ro?.disconnect();
      cityMarkers.current.forEach((m) => m.remove());
      cityMarkers.current = [];
      stationMarkers.current.forEach((m) => m.remove());
      stationMarkers.current = [];
      map?.remove();
      mapRef.current = null;
      mapLibRef.current = null;
    };
  }, [bumpView]);

  // Smooth pan when a city is selected from the dropdown / list outside the map.
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map || !flyToRequest) return;
    const city = cities.find((c) => c.key === flyToRequest.key);
    const targetZoom =
      city?.tier === "dakar"
        ? Math.max(map.getZoom(), 11.4)
        : city?.tier === "senegal"
          ? Math.max(Math.min(map.getZoom(), 9.0), 7.8)
          : Math.min(map.getZoom(), 6.2);
    map.flyTo({ center: [flyToRequest.lon, flyToRequest.lat], zoom: targetZoom, duration: 650 });
  }, [ready, flyToRequest, cities]);

  // RainViewer live radar overlay (capped at native maxzoom=7; overzoomed smoothly above z=7).
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) return;
    setRadarError(false);
    try {
      const existingSource = map.getSource("dwi-radar") as RasterTileSource | undefined;
      if (!radarTileUrl) {
        if (map.getLayer("dwi-radar-layer")) map.removeLayer("dwi-radar-layer");
        if (existingSource) map.removeSource("dwi-radar");
        return;
      }
      if (existingSource && typeof existingSource.setTiles === "function") {
        existingSource.setTiles([radarTileUrl]);
      } else {
        if (map.getLayer("dwi-radar-layer")) map.removeLayer("dwi-radar-layer");
        if (map.getSource("dwi-radar")) map.removeSource("dwi-radar");
        map.addSource("dwi-radar", {
          type: "raster",
          tiles: [radarTileUrl],
          tileSize: 256,
          minzoom: RAINVIEWER_MIN_ZOOM,
          maxzoom: RAINVIEWER_MAX_ZOOM,
          attribution: "Radar © RainViewer",
        });
        const beforeId = map.getLayer("hillshade") ? "hillshade" : undefined;
        map.addLayer(
          {
            id: "dwi-radar-layer",
            type: "raster",
            source: "dwi-radar",
            paint: {
              "raster-opacity": 0.58,
              "raster-resampling": "linear",
              "raster-fade-duration": 200,
            },
          },
          beforeId,
        );
      }
    } catch {
      // Ignore style teardown races.
    }
  }, [ready, radarTileUrl]);

  // Render zoom-adaptive, collision-free floating city cards + real METAR markers.
  useEffect(() => {
    const map = mapRef.current;
    const lib = mapLibRef.current;
    if (!ready || !map || !lib) return;

    cityMarkers.current.forEach((m) => m.remove());
    cityMarkers.current = [];
    stationMarkers.current.forEach((m) => m.remove());
    stationMarkers.current = [];

    const zoom = map.getZoom();
    const bounds = map.getBounds();
    const placedBoxes: { x1: number; y1: number; x2: number; y2: number }[] = [];
    // Reserve top-right layer toolbar box so cards never hide beneath buttons.
    const canvas = map.getCanvas();
    const w = canvas.clientWidth || 800;
    const h = canvas.clientHeight || 520;
    placedBoxes.push({ x1: Math.max(0, w - 310), y1: 0, x2: w, y2: 56 });
    placedBoxes.push({ x1: Math.max(0, w - 150), y1: Math.max(0, h - 60), x2: w, y2: h });

    const cardW = layer === "wind" || layer === "sun" ? 156 : 138;
    const cardH = 44;
    const pad = 6;

    const overlaps = (x: number, y: number) => {
      const box = { x1: x - cardW / 2 - pad, y1: y - cardH / 2 - pad, x2: x + cardW / 2 + pad, y2: y + cardH / 2 + pad };
      return placedBoxes.some(
        (b) => box.x1 < b.x2 && box.x2 > b.x1 && box.y1 < b.y2 && box.y2 > b.y1,
      );
    };

    const sorted = [...cities].sort((a, b) => {
      if (a.key === selectedKey) return -1;
      if (b.key === selectedKey) return 1;
      return a.priority - b.priority;
    });

    const newCityMarkers: Marker[] = [];
    for (const city of sorted) {
      const isSelected = city.key === selectedKey;
      if (!isSelected && zoom < city.minZoom) continue;
      if (!isSelected && !bounds.contains([city.lon, city.lat])) continue;

      const pt = map.project([city.lon, city.lat]);
      if (!isSelected && (pt.x < 10 || pt.x > w - 10 || pt.y < 10 || pt.y > h - 10)) continue;
      if (!isSelected && overlaps(pt.x, pt.y)) continue;

      placedBoxes.push({ x1: pt.x - cardW / 2, y1: pt.y - cardH / 2, x2: pt.x + cardW / 2, y2: pt.y + cardH / 2 });
      const el = buildCityCardElement(city, dayIndex, layer, isSelected, onSelectCity);
      const marker = new lib.Marker({ element: el, anchor: "center" })
        .setLngLat([city.lon, city.lat])
        .addTo(map);
      newCityMarkers.push(marker);
    }
    cityMarkers.current = newCityMarkers;

    // Show real physical METAR airport markers (GOOY / GOBD) when viewing Dakar or Senegal.
    if (zoom >= 6.8 && stations.length > 0) {
      stationMarkers.current = stations.map((s) => {
        const badge = document.createElement("div");
        badge.className = "map-station map-station-compact";
        const val =
          layer === "temperature" && s.temperatureC !== null
            ? `${s.temperatureC.toFixed(1).replace(".", ",")}°`
            : layer === "wind" && s.windKmh !== null
              ? `${Math.round(s.windKmh)} km/h`
              : "réel";
        badge.textContent = `● ${s.icaoId} ${val}`;
        badge.title = `${s.label} — Observation réelle METAR (${new Date(s.observedAt).toLocaleTimeString(
          "fr-FR",
          { timeZone: "Africa/Dakar", hour: "2-digit", minute: "2-digit" },
        )} UTC)${s.rawOb ? `\n${s.rawOb}` : ""}`;
        return new lib.Marker({ element: badge, anchor: "bottom" })
          .setLngLat([s.longitude, s.latitude])
          .setOffset([0, -26])
          .addTo(map);
      });
    }
  }, [ready, cities, stations, layer, dayIndex, selectedKey, onSelectCity, viewTick]);

  return (
    <div className="explorer-map forecast-map-frame">
      <div
        ref={container}
        className="explorer-map-canvas"
        aria-label="Carte des prévisions centrée sur Dakar et le Sénégal"
      />

      {/* 6 meteorological layer buttons overlaid in TOP-RIGHT corner */}
      <div className="fm-map-layers-dock" role="toolbar" aria-label="Couches météorologiques">
        {FORECAST_LAYERS.map((item) => {
          const active = layer === item.key;
          return (
            <button
              key={item.key}
              type="button"
              className={`fm-dock-btn${active ? " active" : ""}`}
              aria-pressed={active}
              aria-label={item.label}
              title={`${item.label} — ${item.title}`}
              onClick={() => onLayerChange(item.key)}
            >
              <LayerButtonIcon layer={item.key} />
            </button>
          );
        })}
        {showRadarButton && (
          <button
            type="button"
            className={`fm-dock-btn fm-dock-radar${radarEnabled ? " active" : ""}`}
            aria-pressed={radarEnabled}
            aria-label="Radar pluie"
            title={radarEnabled ? "Masquer le radar de précipitations en direct" : "Afficher le radar de précipitations en direct"}
            onClick={onToggleRadar}
          >
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <circle cx="12" cy="12" r="9" />
              <circle cx="12" cy="12" r="5" />
              <path d="M12 12l6-4" strokeLinecap="round" />
            </svg>
          </button>
        )}
      </div>

      {failed && <p className="notice">WebGL indisponible sur ce navigateur.</p>}
      {(tileError || (radarError && Boolean(radarTileUrl))) && (
        <p className="map-warning" role="status">
          {tileError && radarError && radarTileUrl
            ? "Certaines tuiles de fond et du radar RainViewer sont temporairement indisponibles."
            : radarError && radarTileUrl
              ? "Radar RainViewer temporairement indisponible — le fond de carte reste affiché."
              : "Certaines tuiles de carte sont temporairement indisponibles."}
        </p>
      )}
    </div>
  );
}
