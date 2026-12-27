import type { IControl, Map as MapLibreMap, StyleSpecification } from "maplibre-gl";

/**
 * Style MapLibre partagé combinant la carte 2D OpenStreetMap et la vue image 3D
 * (imagerie satellite Esri + relief AWS Terrarium + ombrage).
 */
export function buildDwiMapStyle(): StyleSpecification {
  return {
    version: 8,
    sources: {
      osm: {
        type: "raster",
        tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
        tileSize: 256,
        maxzoom: 19,
        attribution: "© OpenStreetMap contributors",
      },
      satellite: {
        type: "raster",
        tiles: [
          "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
        ],
        tileSize: 256,
        maxzoom: 19,
        attribution: "© Esri, Maxar, Earthstar Geographics",
      },
      terrain: {
        type: "raster-dem",
        tiles: [
          "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png",
        ],
        tileSize: 256,
        maxzoom: 15,
        encoding: "terrarium",
      },
    },
    layers: [
      { id: "osm", type: "raster", source: "osm", layout: { visibility: "visible" } },
      { id: "satellite", type: "raster", source: "satellite", layout: { visibility: "none" } },
      {
        id: "hillshade",
        type: "hillshade",
        source: "terrain",
        layout: { visibility: "none" },
        paint: {
          "hillshade-exaggeration": 0.45,
          "hillshade-shadow-color": "#060d1f",
          "hillshade-highlight-color": "#fff8e8",
        },
      },
    ],
  };
}

/**
 * Contrôle MapLibre « 3D » / « 2D » placé à côté des boutons + et −.
 * Active l'imagerie satellite, le relief 3D et l'inclinaison de la caméra.
 */
export class Toggle3DControl implements IControl {
  private map: MapLibreMap | null = null;
  private container: HTMLDivElement | null = null;
  private button: HTMLButtonElement | null = null;
  private enabled = false;
  private readonly baseZoom: number;

  constructor(baseZoom: number) {
    this.baseZoom = baseZoom;
  }

  onAdd(map: MapLibreMap): HTMLElement {
    this.map = map;
    const container = document.createElement("div");
    container.className = "maplibregl-ctrl maplibregl-ctrl-group map-3d-ctrl";

    const button = document.createElement("button");
    button.type = "button";
    button.className = "map-3d-toggle";
    button.textContent = "3D";
    button.title = "Passer en vue image 3D";
    button.setAttribute("aria-label", "Basculer la carte en vue image 3D");
    button.setAttribute("aria-pressed", "false");
    button.addEventListener("click", this.handleToggle);

    container.appendChild(button);
    this.container = container;
    this.button = button;
    return container;
  }

  onRemove(): void {
    this.button?.removeEventListener("click", this.handleToggle);
    this.container?.remove();
    this.container = null;
    this.button = null;
    this.map = null;
  }

  private readonly handleToggle = () => {
    const map = this.map;
    const button = this.button;
    if (!map || !button) return;

    this.enabled = !this.enabled;
    button.textContent = this.enabled ? "2D" : "3D";
    button.title = this.enabled ? "Revenir en vue 2D" : "Passer en vue image 3D";
    button.setAttribute(
      "aria-label",
      this.enabled ? "Revenir à la carte en vue 2D" : "Basculer la carte en vue image 3D",
    );
    button.setAttribute("aria-pressed", String(this.enabled));
    button.classList.toggle("active", this.enabled);

    const applyLayers = () => {
      try {
        if (map.getLayer("osm")) {
          map.setLayoutProperty("osm", "visibility", this.enabled ? "none" : "visible");
        }
        if (map.getLayer("satellite")) {
          map.setLayoutProperty("satellite", "visibility", this.enabled ? "visible" : "none");
        }
        if (map.getLayer("hillshade")) {
          map.setLayoutProperty("hillshade", "visibility", this.enabled ? "visible" : "none");
        }
        map.setTerrain(this.enabled ? { source: "terrain", exaggeration: 2.2 } : null);
      } catch {
        // Ignore if style is still tearing down or WebGL terrain is unsupported.
      }
    };

    if (map.isStyleLoaded()) {
      applyLayers();
    } else {
      map.once("load", applyLayers);
    }

    if (this.enabled) {
      map.easeTo({
        pitch: 60,
        bearing: -20,
        zoom: Math.max(map.getZoom(), 11.2),
        duration: 700,
      });
    } else {
      map.easeTo({
        pitch: 0,
        bearing: 0,
        zoom: this.baseZoom,
        duration: 700,
      });
    }
  };
}
