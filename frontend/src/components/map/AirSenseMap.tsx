"use client";

import React, { useEffect, useRef } from "react";
import maplibregl from "maplibre-gl";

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

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: {
        version: 8,
        sources: {
          osm: {
            type: "raster",
            tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
            tileSize: 256,
            attribution: "© OpenStreetMap contributors",
          },
        },
        layers: [{ id: "osm-tiles", type: "raster", source: "osm" }],
      },
      center: [centerLng, centerLat],
      zoom: 11.2,
    });

    map.addControl(new maplibregl.NavigationControl(), "top-right");
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    map.flyTo({ center: [centerLng, centerLat], zoom: 11.2, essential: true });
  }, [centerLat, centerLng]);

  // Update GeoJSON layers (wards + 1km heatmap)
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
              "fill-opacity": 0.28,
            },
          });
          map.addLayer({
            id: "wards-outline",
            type: "line",
            source: "wards-src",
            paint: {
              "line-color": "#0f172a",
              "line-width": 1.5,
            },
          });
          map.on("click", "wards-fill", (e) => {
            const feat = e.features?.[0];
            const wardId = feat?.properties?.id;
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
              "fill-opacity": 0.42,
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

  // Update point markers
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];

    if (layers.stations) {
      stations.forEach((st) => {
        const el = document.createElement("div");
        el.className =
          "flex items-center justify-center rounded-full border-2 border-white shadow font-bold text-[10px] text-slate-900 cursor-pointer";
        el.style.width = "28px";
        el.style.height = "28px";
        el.style.backgroundColor = st.aqi_color;
        el.innerText = String(st.aqi);
        const marker = new maplibregl.Marker({ element: el })
          .setLngLat([st.lng, st.lat])
          .setPopup(new maplibregl.Popup().setHTML(`<strong>${st.name}</strong><br/>AQI: ${st.aqi}`))
          .addTo(map);
        markersRef.current.push(marker);
      });
    }

    if (layers.sources) {
      sources.forEach((s) => {
        const el = document.createElement("div");
        el.className = "w-3.5 h-3.5 rounded-sm border border-white shadow cursor-pointer";
        el.style.backgroundColor = s.compliance_status === "violation" ? "#dc2626" : "#f59e0b";
        const marker = new maplibregl.Marker({ element: el })
          .setLngLat([s.lng, s.lat])
          .setPopup(
            new maplibregl.Popup().setHTML(
              `<strong>${s.name}</strong><br/>Type: ${s.category}<br/>Status: ${s.compliance_status}`
            )
          )
          .addTo(map);
        markersRef.current.push(marker);
      });
    }

    if (layers.thermal) {
      thermal.forEach((t) => {
        const el = document.createElement("div");
        el.className = "w-3 h-3 rounded-full bg-rose-600 ring-4 ring-rose-400/40 cursor-pointer";
        const marker = new maplibregl.Marker({ element: el })
          .setLngLat([t.lng, t.lat])
          .setPopup(new maplibregl.Popup().setHTML(`<strong>Thermal Anomaly</strong><br/>FRP: ${t.frp_mw} MW`))
          .addTo(map);
        markersRef.current.push(marker);
      });
    }

    if (layers.vulnerable) {
      vulnerable.forEach((v) => {
        const el = document.createElement("div");
        el.className = "w-3 h-3 rounded-full bg-indigo-600 border border-white cursor-pointer";
        const marker = new maplibregl.Marker({ element: el })
          .setLngLat([v.lng, v.lat])
          .setPopup(new maplibregl.Popup().setHTML(`<strong>${v.name}</strong><br/>Type: ${v.site_type}`))
          .addTo(map);
        markersRef.current.push(marker);
      });
    }
  }, [stations, sources, thermal, vulnerable, layers]);

  return <div ref={containerRef} className="w-full h-full min-h-[480px] rounded-xl overflow-hidden" />;
}
