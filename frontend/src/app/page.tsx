"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Download, HelpCircle, Info, Layers, Wind } from "lucide-react";
import { AirSenseMap, LayerToggles } from "@/components/map/AirSenseMap";
import { apiFetch, getExportUrl } from "@/lib/api";
import { getCpcbAqiStyle } from "@/lib/aqi";

interface CitySummary {
  id: string;
  code: string;
  name: string;
  state: string;
  center_lat: number;
  center_lng: number;
  avg_aqi: number;
  aqi_category: string;
  aqi_color: string;
  station_count: number;
  last_updated: string | null;
  data_origin: string;
}

export default function HomePage() {
  const [cities, setCities] = useState<CitySummary[]>([]);
  const [selectedCity, setSelectedCity] = useState<string>("delhi");
  const [horizon, setHorizon] = useState<number>(0);
  const [wardsGeo, setWardsGeo] = useState<GeoJSON.FeatureCollection | null>(null);
  const [heatmapGeo, setHeatmapGeo] = useState<GeoJSON.FeatureCollection | null>(null);
  const [stations, setStations] = useState<any[]>([]);
  const [sources, setSources] = useState<any[]>([]);
  const [thermal, setThermal] = useState<any[]>([]);
  const [vulnerable, setVulnerable] = useState<any[]>([]);
  const [selectedWardId, setSelectedWardId] = useState<string | null>(null);
  const [attribution, setAttribution] = useState<any>(null);
  const [forecast, setForecast] = useState<any>(null);
  const [advisory, setAdvisory] = useState<any>(null);
  const [showWhy, setShowWhy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [layers, setLayers] = useState<LayerToggles>({
    wards: true,
    heatmap: false,
    stations: true,
    sources: true,
    thermal: false,
    vulnerable: false,
  });

  useEffect(() => {
    const loadCities = () => {
      apiFetch<CitySummary[]>("/cities")
        .then((data) => {
          setCities(data);
          setError(null);
        })
        .catch((e) => setError(e.message));
    };
    loadCities();
    window.addEventListener("airsense:backend-awake", loadCities);
    return () => window.removeEventListener("airsense:backend-awake", loadCities);
  }, []);

  useEffect(() => {
    setLoading(true);
    setError(null);
    Promise.all([
      apiFetch<GeoJSON.FeatureCollection>(`/cities/${selectedCity}/wards`),
      apiFetch<any[]>(`/cities/${selectedCity}/stations`),
      apiFetch<any[]>(`/cities/${selectedCity}/sources`),
      apiFetch<any[]>(`/cities/${selectedCity}/thermal-anomalies`),
      apiFetch<any[]>(`/cities/${selectedCity}/vulnerable-sites`),
    ])
      .then(([w, st, src, th, vul]) => {
        setWardsGeo(w);
        setStations(st);
        setSources(src);
        setThermal(th);
        setVulnerable(vul);
        const firstWard = w.features?.[0]?.properties?.id;
        if (firstWard) setSelectedWardId(String(firstWard));
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [selectedCity]);

  useEffect(() => {
    apiFetch<GeoJSON.FeatureCollection>(`/cities/${selectedCity}/heatmap?horizon=${horizon}`)
      .then(setHeatmapGeo)
      .catch(() => {});
  }, [selectedCity, horizon]);

  const loadWardDetails = useCallback(
    (wardId: string) => {
      setSelectedWardId(wardId);
      Promise.all([
        apiFetch<any>(`/cities/${selectedCity}/wards/${wardId}/attribution`),
        apiFetch<any>(`/cities/${selectedCity}/wards/${wardId}/forecast?horizon=72`),
        apiFetch<any>(`/citizen/wards/${wardId}/advisory?lang=en`),
      ])
        .then(([attr, fcst, adv]) => {
          setAttribution(attr);
          setForecast(fcst);
          setAdvisory(adv);
        })
        .catch(() => {});
    },
    [selectedCity]
  );

  useEffect(() => {
    if (selectedWardId) loadWardDetails(selectedWardId);
  }, [selectedWardId, loadWardDetails]);

  const activeCity = cities.find((c) => c.code === selectedCity);
  const selectedWardFeature = wardsGeo?.features.find((f) => f.properties?.id === selectedWardId);
  const wp = selectedWardFeature?.properties || {};
  const aqiStyle = getCpcbAqiStyle(Number(wp.aqi || activeCity?.avg_aqi || 120));

  const attrChartData = attribution
    ? [
        { name: "Vehicular", pct: attribution.vehicular_pct },
        { name: "Const. Dust", pct: attribution.construction_dust_pct },
        { name: "Industrial", pct: attribution.industrial_pct },
        { name: "Biomass", pct: attribution.biomass_burning_pct },
        { name: "Residential", pct: attribution.residential_pct },
        { name: "Regional", pct: attribution.regional_transport_pct },
      ]
    : [];

  return (
    <div className="max-w-[1600px] mx-auto p-4 space-y-4">
      {/* Top Control Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-slate-900 p-3 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="city-select" className="text-xs font-semibold uppercase text-slate-500">
            City:
          </label>
          <select
            id="city-select"
            value={selectedCity}
            onChange={(e) => setSelectedCity(e.target.value)}
            className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-medium"
          >
            {cities.map((c) => (
              <option key={c.code} value={c.code}>
                {c.name} (AQI {c.avg_aqi} · {c.aqi_category})
              </option>
            ))}
          </select>

          <div className="flex items-center gap-2 ml-2 pl-2 border-l border-slate-200 dark:border-slate-700">
            <span className="text-xs font-semibold text-slate-500">Time Horizon:</span>
            {[0, 24, 48, 72].map((h) => (
              <button
                key={h}
                onClick={() => {
                  setHorizon(h);
                  if (h > 0) setLayers((prev) => ({ ...prev, heatmap: true }));
                }}
                className={`px-2.5 py-1 rounded text-xs font-medium ${
                  horizon === h
                    ? "bg-sky-600 text-white"
                    : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
                }`}
              >
                {h === 0 ? "Now" : `+${h}h`}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href={getExportUrl(`/export/stations.csv?city_code=${selectedCity}`)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Download className="h-3.5 w-3.5" /> CSV
          </a>
          <a
            href={getExportUrl(`/export/wards.geojson?city_code=${selectedCity}`)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Download className="h-3.5 w-3.5" /> GeoJSON
          </a>
          {activeCity && (
            <span className="text-xs text-slate-500 flex items-center gap-1">
              <Info className="h-3.5 w-3.5" />
              Origin: <strong>{activeCity.data_origin}</strong>
            </span>
          )}
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-300 text-red-800 dark:text-red-200 text-sm">
          {error}
        </div>
      )}

      {/* Main Grid: Map + Ward Side Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-8 space-y-3">
          {/* Layer Toggles */}
          <div className="flex flex-wrap items-center gap-2 bg-white dark:bg-slate-900 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800">
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 mr-1">
              <Layers className="h-3.5 w-3.5" /> Layers:
            </span>
            {(
              [
                ["wards", "Wards"],
                ["heatmap", "1km Heatmap"],
                ["stations", "CAAQMS Stations"],
                ["sources", "Emission Sources"],
                ["thermal", "NASA FIRMS Fires"],
                ["vulnerable", "Hospitals & Schools"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                onClick={() => setLayers((prev) => ({ ...prev, [key]: !prev[key] }))}
                className={`px-2.5 py-1 rounded-full text-xs font-medium border transition-colors ${
                  layers[key]
                    ? "bg-sky-50 border-sky-400 text-sky-800 dark:bg-sky-900/40 dark:text-sky-200"
                    : "border-slate-200 dark:border-slate-700 text-slate-500"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="h-[560px] rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 overflow-hidden shadow-sm">
            {loading ? (
              <div className="w-full h-full flex items-center justify-center animate-pulse text-slate-500">
                Loading geospatial layers...
              </div>
            ) : (
              <AirSenseMap
                centerLat={activeCity?.center_lat || 28.6139}
                centerLng={activeCity?.center_lng || 77.209}
                wardsGeoJson={wardsGeo}
                heatmapGeoJson={heatmapGeo}
                stations={stations}
                sources={sources}
                thermal={thermal}
                vulnerable={vulnerable}
                layers={layers}
                onSelectWard={loadWardDetails}
              />
            )}
          </div>
        </div>

        {/* Ward Side Panel */}
        <aside className="lg:col-span-4 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-4 shadow-sm overflow-y-auto max-h-[620px]">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs uppercase tracking-wider text-slate-500 font-semibold">
                Ward Intelligence
              </p>
              <h2 className="text-xl font-bold">{wp.name || "Select a ward on map"}</h2>
              <p className="text-xs text-slate-500">
                Pop: {wp.population ? Number(wp.population).toLocaleString() : "—"} · Risk:{" "}
                <strong className="uppercase">{wp.risk_level || "—"}</strong> ({wp.risk_score || 0}/100)
              </p>
            </div>
            <div className={`px-3 py-1.5 rounded-lg text-center ${aqiStyle.bg} ${aqiStyle.text}`}>
              <div className="text-2xl font-extrabold leading-none">{wp.aqi || "—"}</div>
              <div className="text-[10px] font-semibold uppercase mt-0.5">{aqiStyle.label}</div>
            </div>
          </div>

          {/* Source Attribution */}
          {attribution && (
            <div className="border-t border-slate-200 dark:border-slate-800 pt-3 space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold flex items-center gap-1.5">
                  <Wind className="h-4 w-4 text-sky-600" /> Source Attribution
                </h3>
                <span className="text-xs px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800">
                  Confidence: {Math.round(attribution.confidence_score * 100)}%
                </span>
              </div>
              <div className="h-40">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={attrChartData} layout="vertical" margin={{ left: 10, right: 15 }}>
                    <XAxis type="number" domain={[0, 60]} hide />
                    <YAxis type="category" dataKey="name" width={82} tick={{ fontSize: 11 }} />
                    <Tooltip formatter={(v: any) => `${v}%`} />
                    <Bar dataKey="pct" fill="#0284c7" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <button
                onClick={() => setShowWhy(!showWhy)}
                className="inline-flex items-center gap-1 text-xs font-medium text-sky-600 hover:underline"
              >
                <HelpCircle className="h-3.5 w-3.5" />
                {showWhy ? "Hide" : "Why this attribution?"}
              </button>
              {showWhy && (
                <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/70 text-xs space-y-1.5">
                  <p className="font-medium">{attribution.top_factors?.why_summary}</p>
                  {attribution.top_factors?.factors?.slice(0, 3).map((f: any, i: number) => (
                    <p key={i} className="text-slate-600 dark:text-slate-300">
                      • <strong>{f.feature}:</strong> {f.explanation}
                    </p>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 72h Forecast Chart */}
          {forecast?.points && (
            <div className="border-t border-slate-200 dark:border-slate-800 pt-3 space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold">72h PM2.5 Forecast (90% Interval)</h3>
                <span className="text-[11px] text-slate-500">IDW + LGBM</span>
              </div>
              <div className="h-36">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={forecast.points}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                    <XAxis dataKey="lead_hours" tickFormatter={(v) => `+${v}h`} tick={{ fontSize: 10 }} />
                    <YAxis tick={{ fontSize: 10 }} width={32} />
                    <Tooltip />
                    <Area type="monotone" dataKey="pm25_upper" stroke="none" fill="#bae6fd" fillOpacity={0.45} />
                    <Area type="monotone" dataKey="pm25_pred" stroke="#0284c7" strokeWidth={2} fill="none" />
                    <Area type="monotone" dataKey="pm25_lower" stroke="none" fill="#ffffff" fillOpacity={0.6} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {/* Citizen Health Advisory Preview */}
          {advisory && (
            <div className="border-t border-slate-200 dark:border-slate-800 pt-3 space-y-1.5">
              <h3 className="text-sm font-semibold">Health Advisory</h3>
              <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                {advisory.advisory_text}
              </p>
              <p className="text-[11px] text-slate-400">
                Mode: {advisory.generation_mode} · Origin: {advisory.data_origin}
              </p>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
