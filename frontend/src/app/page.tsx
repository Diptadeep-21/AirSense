"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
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
import { Download } from "lucide-react";
import { AirSenseMap, LayerToggles } from "@/components/map/AirSenseMap";
import { apiFetch, getExportUrl } from "@/lib/api";
import {
  formatDataOrigin,
  formatIndianNumber,
  formatIstTimestamp,
  getCpcbAqiStyle,
} from "@/lib/aqi";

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

type WardTab = "forecast" | "sources" | "advisory" | "actions";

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
  const [activeTab, setActiveTab] = useState<WardTab>("forecast");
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
  const displayAqi = Number(wp.aqi || activeCity?.avg_aqi || 0);
  const aqiStyle = getCpcbAqiStyle(displayAqi);

  const attrChartData = attribution
    ? [
        { name: "Vehicular", pct: attribution.vehicular_pct },
        { name: "Const. dust", pct: attribution.construction_dust_pct },
        { name: "Industrial", pct: attribution.industrial_pct },
        { name: "Biomass", pct: attribution.biomass_burning_pct },
        { name: "Residential", pct: attribution.residential_pct },
        { name: "Regional", pct: attribution.regional_transport_pct },
      ]
    : [];

  return (
    <div className="max-w-[1600px] mx-auto px-4 lg:px-6 py-4 space-y-3">
      {/* Compact Editorial Control Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-hairline">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2">
            <label htmlFor="city-select" className="overline">
              Jurisdiction
            </label>
            <select
              id="city-select"
              value={selectedCity}
              onChange={(e) => setSelectedCity(e.target.value)}
              className="px-2.5 py-1 rounded border border-hairline bg-surface text-sm font-medium text-ink focus:outline-none focus:border-accent"
            >
              {cities.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.name} — AQI {c.avg_aqi} ({c.aqi_category})
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1 border-l border-hairline pl-4">
            <span className="overline mr-2">Horizon</span>
            {[0, 24, 48, 72].map((h) => (
              <button
                key={h}
                onClick={() => {
                  setHorizon(h);
                  if (h > 0) setLayers((prev) => ({ ...prev, heatmap: true }));
                }}
                className={`px-2.5 py-1 rounded text-xs font-mono tabular-nums transition-colors duration-150 ${
                  horizon === h
                    ? "bg-ink text-canvas font-medium"
                    : "text-ink-secondary hover:bg-subtle"
                }`}
              >
                {h === 0 ? "Now" : `+${h}h`}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          {activeCity && (
            <span className="text-ink-muted font-mono tabular-nums">
              {formatDataOrigin(activeCity.data_origin)} · {formatIstTimestamp(activeCity.last_updated)}
            </span>
          )}
          <div className="flex items-center gap-2 border-l border-hairline pl-3">
            <a
              href={getExportUrl(`/export/stations.csv?city_code=${selectedCity}`)}
              className="inline-flex items-center gap-1 px-2 py-1 rounded border border-hairline text-ink hover:bg-subtle transition-colors"
            >
              <Download className="h-3 w-3" strokeWidth={1.5} /> Export CSV
            </a>
            <a
              href={getExportUrl(`/export/wards.geojson?city_code=${selectedCity}`)}
              className="inline-flex items-center gap-1 px-2 py-1 rounded border border-hairline text-ink hover:bg-subtle transition-colors"
            >
              <Download className="h-3 w-3" strokeWidth={1.5} /> Export GeoJSON
            </a>
          </div>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded border border-accent-alert bg-surface text-accent-alert text-sm">
          Unable to load city telemetry: {error}
        </div>
      )}

      {/* Asymmetric Split: Dominant Map + Structured Ward Intelligence Desk */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-8 flex flex-col border border-hairline rounded bg-surface overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-b border-hairline bg-subtle/60">
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <span className="overline">Map Layers</span>
              {(
                [
                  ["wards", "Wards"],
                  ["heatmap", "1 km Grid"],
                  ["stations", "CAAQMS Stations"],
                  ["sources", "Emission Sources"],
                  ["thermal", "Thermal Anomalies"],
                  ["vulnerable", "Sensitive Sites"],
                ] as const
              ).map(([key, label]) => (
                <label key={key} className="inline-flex items-center gap-1.5 cursor-pointer select-none text-ink-secondary hover:text-ink">
                  <input
                    type="checkbox"
                    checked={layers[key]}
                    onChange={() => setLayers((prev) => ({ ...prev, [key]: !prev[key] }))}
                    className="rounded border-hairline accent-[#0F5C6E]"
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="flex-1 min-h-[540px] relative">
            {loading ? (
              <div className="w-full h-full min-h-[540px] flex items-center justify-center bg-subtle/40 text-sm text-ink-muted">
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

        {/* Right Desk: Ward Intelligence */}
        <aside className="lg:col-span-4 border border-hairline rounded bg-surface flex flex-col max-h-[620px]">
          {/* Ward Header */}
          <div className="p-4 border-b border-hairline flex items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="overline">Ward Assessment</div>
              <h1 className="font-serif text-2xl font-semibold leading-tight text-ink">
                {wp.name || "Select a ward"}
              </h1>
              <p className="text-xs text-ink-secondary tabular-nums">
                Population {formatIndianNumber(wp.population)} · Risk index{" "}
                <span className="font-mono font-medium text-ink">{wp.risk_score ?? "—"}/100</span> (
                {String(wp.risk_level || "—").toLowerCase()})
              </p>
            </div>

            <div
              className="px-3 py-2 rounded text-right shrink-0"
              style={{ backgroundColor: aqiStyle.hex, color: aqiStyle.textHex }}
            >
              <div className="font-mono tabular-nums text-3xl font-semibold leading-none">
                {displayAqi || "—"}
              </div>
              <div className="text-[10px] font-semibold uppercase tracking-wider mt-1">
                {aqiStyle.label}
              </div>
            </div>
          </div>

          {/* Progressive Disclosure Tabs */}
          <div className="flex border-b border-hairline px-4 gap-5 text-xs" role="tablist">
            {(
              [
                ["forecast", "Forecast"],
                ["sources", "Sources"],
                ["advisory", "Advisory"],
                ["actions", "Actions"],
              ] as const
            ).map(([tab, label]) => (
              <button
                key={tab}
                role="tab"
                aria-selected={activeTab === tab}
                onClick={() => setActiveTab(tab)}
                className={`py-2.5 border-b-2 transition-colors duration-150 ${
                  activeTab === tab
                    ? "border-accent text-ink font-semibold"
                    : "border-transparent text-ink-secondary hover:text-ink"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Tab Body */}
          <div className="p-4 flex-1 overflow-y-auto space-y-4 text-sm">
            {activeTab === "forecast" && (
              <div className="space-y-3">
                <div className="flex items-baseline justify-between">
                  <span className="font-medium text-ink">72-hour PM₂.₅ trajectory</span>
                  <span className="text-[11px] font-mono text-ink-muted">90% interval · µg/m³</span>
                </div>
                {forecast?.points ? (
                  <div className="h-52">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={forecast.points} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="2 2" stroke="#DFDBD2" vertical={false} />
                        <XAxis
                          dataKey="lead_hours"
                          tickFormatter={(v) => `+${v}h`}
                          tick={{ fontSize: 11, fill: "#6B7280" }}
                          axisLine={{ stroke: "#DFDBD2" }}
                        />
                        <YAxis tick={{ fontSize: 11, fill: "#6B7280" }} axisLine={false} tickLine={false} />
                        <Tooltip
                          formatter={(val: any) => [`${val} µg/m³`, "PM2.5"]}
                          labelFormatter={(l) => `+${l} hours ahead`}
                        />
                        <Area type="monotone" dataKey="pm25_upper" stroke="none" fill="#0F5C6E" fillOpacity={0.12} />
                        <Area type="monotone" dataKey="pm25_pred" stroke="#0F5C6E" strokeWidth={1.75} fill="none" />
                        <Area type="monotone" dataKey="pm25_lower" stroke="none" fill="#FAF8F4" fillOpacity={0.85} />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <p className="text-xs text-ink-muted">Loading forecast series...</p>
                )}
                <p className="text-xs text-ink-secondary leading-relaxed border-t border-hairline pt-2">
                  Model: IDW spatial interpolation + LightGBM residual + Gaussian plume dispersion.{" "}
                  <Link href="/forecast" className="text-accent underline">
                    Inspect backtest metrics
                  </Link>
                </p>
              </div>
            )}

            {activeTab === "sources" && attribution && (
              <div className="space-y-3">
                <div className="flex items-baseline justify-between">
                  <span className="font-medium text-ink">Estimated source mix</span>
                  <span className="text-[11px] font-mono tabular-nums text-ink-secondary">
                    Confidence {Math.round(attribution.confidence_score * 100)}%
                  </span>
                </div>
                <div className="h-44">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={attrChartData} layout="vertical" margin={{ left: 6, right: 16 }}>
                      <XAxis type="number" domain={[0, 60]} hide />
                      <YAxis type="category" dataKey="name" width={78} tick={{ fontSize: 11, fill: "#4A5568" }} axisLine={false} tickLine={false} />
                      <Tooltip formatter={(v: any) => [`${v}%`, "Share"]} />
                      <Bar dataKey="pct" fill="#0F5C6E" barSize={14} radius={[0, 2, 2, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <div className="border-t border-hairline pt-2.5 space-y-1.5 text-xs">
                  <div className="overline">Attribution rationale</div>
                  <p className="text-ink leading-relaxed">{attribution.top_factors?.why_summary}</p>
                  {attribution.top_factors?.factors?.slice(0, 3).map((f: any, i: number) => (
                    <p key={i} className="text-ink-secondary">
                      • <strong className="text-ink">{f.feature}:</strong> {f.explanation}
                    </p>
                  ))}
                </div>
              </div>
            )}

            {activeTab === "advisory" && advisory && (
              <div className="space-y-3">
                <div className="overline">Public health guidance</div>
                <p className="text-sm text-ink leading-relaxed">{advisory.advisory_text}</p>
                <div className="border-t border-hairline pt-2 text-[11px] font-mono text-ink-muted">
                  Source: {formatDataOrigin(advisory.data_origin)} · Channel: CPCB grounded template
                </div>
                <Link
                  href="/citizen"
                  className="inline-block text-xs font-medium text-accent underline"
                >
                  Open multilingual citizen & kiosk view
                </Link>
              </div>
            )}

            {activeTab === "actions" && (
              <div className="space-y-3 text-xs">
                <div className="overline">Recommended operational actions</div>
                <p className="text-ink-secondary leading-relaxed">
                  Review upwind emission sources flagged for {wp.name || "this ward"}, assign field inspectors, or export an audit-ready PDF evidence pack.
                </p>
                <div className="flex flex-col gap-2 pt-1">
                  <Link
                    href="/enforcement"
                    className="px-3 py-2 rounded bg-ink text-canvas font-medium text-center hover:opacity-90"
                  >
                    Open enforcement queue
                  </Link>
                  <Link
                    href="/assistant"
                    className="px-3 py-2 rounded border border-hairline text-ink font-medium text-center hover:bg-subtle"
                  >
                    Query Ask AirSense
                  </Link>
                </div>
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
