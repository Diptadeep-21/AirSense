"use client";

import React, { useEffect, useRef } from "react";
import maplibregl from "maplibre-gl";
import { getCpcbAqiStyle } from "@/lib/aqi";

export interface LayerToggles {
  wards: boolean;
  heatmap: boolean;
  stations: boolean;
  sources: boolean;
  thermal: boolean;
  vulnerable: boolean;
}

interface AirSenseMapProps {
  centerLat: number;
  centerLng: number;
  wardsGeoJson: GeoJSON.FeatureCollection | null;
  heatmapGeoJson: GeoJSON.FeatureCollection | null;
  stations: Array<{ id: string; name: string; lat: number; lng: number; aqi: number; aqi_color: string }>;
  sources: Array<{ id: string; name: string; category: string; lat: number; lng: number; compliance_status: string }>;
  thermal: Array<{ id: string; lat: number; lng: number; frp_mw: number }>;
  vulnerable: Array<{ id: string; name: string; site_type: string; lat: number; lng: number }>;
  layers: LayerToggles;
  onSelectWard: (wardId: string) => void;
}

const OSM_TILES = ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"];

const RASTER_PAINT = {
  light: {
    "raster-saturation": -0.78,
    "raster-contrast": -0.12,
    "raster-brightness-min": 0.08,
    "raster-brightness-max": 1.0,
  },
  dark: {
    "raster-saturation": -0.88,
    "raster-contrast": 0.15,
    "raster-brightness-min": 0.0,
    "raster-brightness-max": 0.32,
  },
};

export function AirSenseMap({
  centerLat,
  centerLng,
  wardsGeoJson,
  heatmapGeoJson,
  stations,
  sources,
  thermal,
  vulnerable,
  layers,
  onSelectWard,
}: AirSenseMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const isDark = document.documentElement.classList.contains("dark");
    const paint = isDark ? RASTER_PAINT.dark : RASTER_PAINT.light;

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: {
        version: 8,
        sources: {
          basemap: {
            type: "raster",
            tiles: OSM_TILES,
            tileSize: 256,
            attribution: "© OpenStreetMap contributors",
          },
        },
        layers: [{ id: "basemap-tiles", type: "raster", source: "basemap", paint }],
      },
      center: [centerLng, centerLat],
      zoom: 11.2,
    });

    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
    mapRef.current = map;

    const observer = new MutationObserver(() => {
      const darkNow = document.documentElement.classList.contains("dark");
      const p = darkNow ? RASTER_PAINT.dark : RASTER_PAINT.light;
      if (map.getLayer("basemap-tiles")) {
        Object.entries(p).forEach(([k, v]) => map.setPaintProperty("basemap-tiles", k, v));
      }
    });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });

    return () => {
      observer.disconnect();
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    map.flyTo({ center: [centerLng, centerLat], zoom: 11.2, essential: true });
  }, [centerLat, centerLng]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const applyLayers = () => {
      if (wardsGeoJson) {
        if (map.getSource("wards-src")) {
          (map.getSource("wards-src") as maplibregl.GeoJSONSource).setData(wardsGeoJson);
        } else {
          map.addSource("wards-src", { type: "geojson", data: wardsGeoJson });
          map.addLayer({
            id: "wards-fill",
            type: "fill",
            source: "wards-src",
            paint: {
              "fill-color": ["get", "aqi_color"],
              "fill-opacity": 0.24,
            },
          });
          map.addLayer({
            id: "wards-outline",
            type: "line",
            source: "wards-src",
            paint: {
              "line-color": "#14213D",
              "line-width": 1.25,
              "line-opacity": 0.65,
            },
          });
          map.on("click", "wards-fill", (e) => {
            const wardId = e.features?.[0]?.properties?.id;
            if (wardId) onSelectWard(String(wardId));
          });
          map.on("mouseenter", "wards-fill", () => {
            map.getCanvas().style.cursor = "pointer";
          });
          map.on("mouseleave", "wards-fill", () => {
            map.getCanvas().style.cursor = "";
          });
        }
        map.setLayoutProperty("wards-fill", "visibility", layers.wards ? "visible" : "none");
        map.setLayoutProperty("wards-outline", "visibility", layers.wards ? "visible" : "none");
      }

      if (heatmapGeoJson) {
        if (map.getSource("heatmap-src")) {
          (map.getSource("heatmap-src") as maplibregl.GeoJSONSource).setData(heatmapGeoJson);
        } else {
          map.addSource("heatmap-src", { type: "geojson", data: heatmapGeoJson });
          map.addLayer({
            id: "heatmap-fill",
            type: "fill",
            source: "heatmap-src",
            paint: {
              "fill-color": ["get", "aqi_color"],
              "fill-opacity": 0.38,
            },
          });
        }
        map.setLayoutProperty("heatmap-fill", "visibility", layers.heatmap ? "visible" : "none");
      }
    };

    if (map.isStyleLoaded()) {
      applyLayers();
    } else {
      map.once("load", applyLayers);
    }
  }, [wardsGeoJson, heatmapGeoJson, layers.wards, layers.heatmap, onSelectWard]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];

    if (layers.stations) {
      stations.forEach((st) => {
        const aqiStyle = getCpcbAqiStyle(st.aqi);
        const el = document.createElement("div");
        el.className =
          "flex items-center justify-center rounded border border-white/90 shadow-sm font-mono tabular-nums font-semibold text-[11px] cursor-pointer";
        el.style.width = "30px";
        el.style.height = "22px";
        el.style.backgroundColor = aqiStyle.hex;
        el.style.color = aqiStyle.textHex;
        el.innerText = String(st.aqi);
        const marker = new maplibregl.Marker({ element: el })
          .setLngLat([st.lng, st.lat])
          .setPopup(
            new maplibregl.Popup().setHTML(
              `<strong>${st.name}</strong><br/>AQI ${st.aqi} (${aqiStyle.label})`
            )
          )
          .addTo(map);
        markersRef.current.push(marker);
      });
    }

    if (layers.sources) {
      sources.forEach((s) => {
        const el = document.createElement("div");
        el.className = "w-3 h-3 rounded-sm border border-white cursor-pointer";
        el.style.backgroundColor = s.compliance_status === "violation" ? "#B83A2D" : "#4A5568";
        const marker = new maplibregl.Marker({ element: el })
          .setLngLat([s.lng, s.lat])
          .setPopup(
            new maplibregl.Popup().setHTML(
              `<strong>${s.name}</strong><br/>${s.category.replace("_", " ")} · ${s.compliance_status}`
            )
          )
          .addTo(map);
        markersRef.current.push(marker);
      });
    }

    if (layers.thermal) {
      thermal.forEach((t) => {
        const el = document.createElement("div");
        el.className = "w-2.5 h-2.5 rounded-full border border-white cursor-pointer";
        el.style.backgroundColor = "#B83A2D";
        const marker = new maplibregl.Marker({ element: el })
          .setLngLat([t.lng, t.lat])
          .setPopup(new maplibregl.Popup().setHTML(`<strong>Thermal anomaly</strong><br/>FRP: ${t.frp_mw} MW`))
          .addTo(map);
        markersRef.current.push(marker);
      });
    }

    if (layers.vulnerable) {
      vulnerable.forEach((v) => {
        const el = document.createElement("div");
        el.className = "w-2.5 h-2.5 rounded-full border border-white cursor-pointer";
        el.style.backgroundColor = "#0F5C6E";
        const marker = new maplibregl.Marker({ element: el })
          .setLngLat([v.lng, v.lat])
          .setPopup(new maplibregl.Popup().setHTML(`<strong>${v.name}</strong><br/>${v.site_type}`))
          .addTo(map);
        markersRef.current.push(marker);
      });
    }
  }, [stations, sources, thermal, vulnerable, layers]);

  return <div ref={containerRef} className="w-full h-full min-h-[500px] overflow-hidden" />;
}
