"use client";

import React, { useEffect, useState } from "react";
import { Monitor } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { formatDataOrigin, getCpcbAqiStyle, SUPPORTED_LANGUAGES } from "@/lib/aqi";

export default function CitizenPage() {
  const [city, setCity] = useState("delhi");
  const [wards, setWards] = useState<any[]>([]);
  const [wardId, setWardId] = useState<string>("");
  const [lang, setLang] = useState<string>("en");
  const [advisory, setAdvisory] = useState<any>(null);
  const [kioskMode, setKioskMode] = useState(false);
  const [activeChannel, setActiveChannel] = useState<"sms" | "whatsapp" | "ivr">("sms");

  useEffect(() => {
    apiFetch<GeoJSON.FeatureCollection>(`/cities/${city}/wards`).then((fc) => {
      const list = fc.features.map((f) => f.properties);
      setWards(list);
      if (list[0]?.id) setWardId(String(list[0].id));
    });
  }, [city]);

  useEffect(() => {
    if (!wardId) return;
    apiFetch<any>(`/citizen/wards/${wardId}/advisory?lang=${lang}`).then(setAdvisory);
  }, [wardId, lang]);

  const style = getCpcbAqiStyle(advisory?.aqi || 120);

  return (
    <div className={`mx-auto px-4 py-6 space-y-6 ${kioskMode ? "max-w-5xl" : "max-w-3xl"}`}>
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3 pb-4 border-b border-hairline">
        <div>
          <div className="overline">Public Health Bulletin</div>
          <h1 className="font-serif text-3xl font-semibold text-ink mt-1">
            Citizen Air Quality Advisory
          </h1>
          <p className="text-sm text-ink-secondary mt-0.5">
            Ward-level health guidance grounded in CPCB categories. No login required.
          </p>
        </div>
        <button
          onClick={() => setKioskMode(!kioskMode)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-hairline bg-surface text-xs font-medium text-ink hover:bg-subtle"
        >
          <Monitor className="h-3.5 w-3.5" strokeWidth={1.5} />
          {kioskMode ? "Exit kiosk display" : "Public kiosk display"}
        </button>
      </div>

      {/* Language & Ward Selectors */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pb-4 border-b border-hairline">
        <div>
          <label htmlFor="cit-city" className="overline block mb-1">City</label>
          <select
            id="cit-city"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            className="w-full px-3 py-2 rounded border border-hairline bg-surface text-sm text-ink"
          >
            <option value="delhi">Delhi</option>
            <option value="mumbai">Mumbai</option>
            <option value="kolkata">Kolkata</option>
            <option value="bengaluru">Bengaluru</option>
            <option value="chennai">Chennai</option>
          </select>
        </div>
        <div>
          <label htmlFor="cit-ward" className="overline block mb-1">Ward</label>
          <select
            id="cit-ward"
            value={wardId}
            onChange={(e) => setWardId(e.target.value)}
            className="w-full px-3 py-2 rounded border border-hairline bg-surface text-sm text-ink"
          >
            {wards.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="cit-lang" className="overline block mb-1">Language</label>
          <select
            id="cit-lang"
            value={lang}
            onChange={(e) => setLang(e.target.value)}
            className="w-full px-3 py-2 rounded border border-hairline bg-surface text-sm text-ink"
          >
            {Object.entries(SUPPORTED_LANGUAGES).map(([code, label]) => (
              <option key={code} value={code}>
                {label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Editorial Advisory Statement */}
      {advisory && (
        <article className="border border-hairline rounded bg-surface overflow-hidden">
          <div
            className="p-6 flex flex-wrap items-center justify-between gap-4"
            style={{ backgroundColor: style.hex, color: style.textHex }}
          >
            <div className="space-y-1">
              <div className="text-[11px] font-mono uppercase tracking-widest opacity-90">
                CPCB Air Quality Statement
              </div>
              <h2 className={`font-serif font-semibold leading-tight ${kioskMode ? "text-4xl" : "text-2xl"}`}>
                Air quality in {advisory.ward_name} is {advisory.aqi_category}
              </h2>
              <p className="text-xs font-mono opacity-90">
                Vulnerability-adjusted risk: {advisory.risk_score}/100 ({advisory.risk_level})
              </p>
            </div>
            <div className="text-right">
              <div className={`font-mono tabular-nums font-semibold leading-none ${kioskMode ? "text-6xl" : "text-5xl"}`}>
                {advisory.aqi}
              </div>
              <div className="text-[11px] font-mono uppercase tracking-wider mt-1">CPCB AQI</div>
            </div>
          </div>

          <div className="p-6 space-y-4">
            <p className={`text-ink leading-relaxed ${kioskMode ? "text-2xl" : "text-base"}`}>
              {advisory.advisory_text}
            </p>
            <div className="pt-3 border-t border-hairline text-xs font-mono text-ink-muted">
              Telemetry: {formatDataOrigin(advisory.data_origin)} · Guidance mode: {advisory.generation_mode.replace("_", " ")}
            </div>
          </div>
        </article>
      )}

      {/* Channel Payload Simulator (hidden in Kiosk Mode) */}
      {advisory?.channel_payloads && !kioskMode && (
        <section className="section-rule space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="overline">Dissemination Channels</div>
              <h2 className="font-serif text-lg font-semibold text-ink">
                Outbound alert payload preview
              </h2>
            </div>
            <div className="flex border border-hairline rounded overflow-hidden text-xs">
              {(["sms", "whatsapp", "ivr"] as const).map((ch) => (
                <button
                  key={ch}
                  onClick={() => setActiveChannel(ch)}
                  className={`px-3 py-1.5 font-mono uppercase ${
                    activeChannel === ch
                      ? "bg-ink text-canvas font-semibold"
                      : "bg-surface text-ink-secondary hover:bg-subtle"
                  }`}
                >
                  {ch}
                </button>
              ))}
            </div>
          </div>

          <div className="border border-hairline rounded bg-surface p-4 text-xs space-y-1.5">
            {activeChannel === "sms" && (
              <>
                <div className="font-mono text-ink-muted">
                  160-character SMS ({advisory.channel_payloads.sms.chars}/160)
                </div>
                <p className="font-mono text-ink leading-relaxed">{advisory.channel_payloads.sms.body}</p>
              </>
            )}
            {activeChannel === "whatsapp" && (
              <>
                <div className="font-semibold text-ink">{advisory.channel_payloads.whatsapp.header}</div>
                <p className="text-ink-secondary leading-relaxed">{advisory.channel_payloads.whatsapp.body}</p>
              </>
            )}
            {activeChannel === "ivr" && (
              <>
                <div className="font-mono text-ink-muted">IVR DTMF Prompt</div>
                <p className="text-ink leading-relaxed">{advisory.channel_payloads.ivr.dtmf_menu}</p>
              </>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
