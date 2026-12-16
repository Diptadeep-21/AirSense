"use client";

import React, { useEffect, useState } from "react";
import { Globe, Monitor, MessageSquare, PhoneCall } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { getCpcbAqiStyle, SUPPORTED_LANGUAGES } from "@/lib/aqi";

export default function CitizenPage() {
  const [city, setCity] = useState("delhi");
  const [wards, setWards] = useState<any[]>([]);
  const [wardId, setWardId] = useState<string>("");
  const [lang, setLang] = useState<string>("en");
  const [advisory, setAdvisory] = useState<any>(null);
  const [kioskMode, setKioskMode] = useState(false);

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
    <div className={`mx-auto p-4 sm:p-6 space-y-6 ${kioskMode ? "max-w-5xl" : "max-w-3xl"}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Citizen Air Quality & Health Advisory</h1>
          <p className="text-sm text-slate-500">Public ward-level guidance — no login required.</p>
        </div>
        <button
          onClick={() => setKioskMode(!kioskMode)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold"
        >
          <Monitor className="h-4 w-4" />
          {kioskMode ? "Exit Kiosk View" : "Public Kiosk Display"}
        </button>
      </div>

      {/* Controls */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
        <div>
          <label className="block text-xs font-semibold text-slate-500 mb-1">City</label>
          <select
            value={city}
            onChange={(e) => setCity(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
          >
            <option value="delhi">Delhi</option>
            <option value="mumbai">Mumbai</option>
            <option value="kolkata">Kolkata</option>
            <option value="bengaluru">Bengaluru</option>
            <option value="chennai">Chennai</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-500 mb-1">Ward</label>
          <select
            value={wardId}
            onChange={(e) => setWardId(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
          >
            {wards.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-500 mb-1 flex items-center gap-1">
            <Globe className="h-3.5 w-3.5" /> Language
          </label>
          <select
            value={lang}
            onChange={(e) => setLang(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
          >
            {Object.entries(SUPPORTED_LANGUAGES).map(([code, label]) => (
              <option key={code} value={code}>
                {label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Main Advisory Card */}
      {advisory && (
        <div className="rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-md">
          <div className={`p-6 flex items-center justify-between ${style.bg} ${style.text}`}>
            <div>
              <div className="text-xs uppercase font-bold opacity-90">Ward Air Quality</div>
              <div className={`${kioskMode ? "text-4xl" : "text-2xl"} font-extrabold`}>
                {advisory.ward_name}
              </div>
              <div className="text-sm font-medium mt-1">
                Health Risk: <strong className="uppercase">{advisory.risk_level}</strong> ({advisory.risk_score}/100)
              </div>
            </div>
            <div className="text-right">
              <div className={`${kioskMode ? "text-6xl" : "text-4xl"} font-black`}>{advisory.aqi}</div>
              <div className="text-xs font-bold uppercase">{advisory.aqi_category}</div>
            </div>
          </div>

          <div className="p-6 space-y-4">
            <p className={`${kioskMode ? "text-2xl leading-relaxed" : "text-base leading-relaxed"} font-medium`}>
              {advisory.advisory_text}
            </p>
            <div className="text-xs text-slate-400">
              Source: {advisory.data_origin} · Generator: {advisory.generation_mode}
            </div>
          </div>
        </div>
      )}

      {/* Channel Simulator (SMS / WhatsApp / IVR) */}
      {advisory?.channel_payloads && !kioskMode && (
        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
          <h2 className="text-base font-semibold">Delivery Channel Simulator (SMS / WhatsApp / IVR)</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800 space-y-1">
              <div className="font-bold flex items-center gap-1">
                <MessageSquare className="h-3.5 w-3.5 text-sky-600" /> SMS ({advisory.channel_payloads.sms.chars}/160)
              </div>
              <p className="text-slate-600 dark:text-slate-300">{advisory.channel_payloads.sms.body}</p>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800 space-y-1">
              <div className="font-bold text-emerald-700 dark:text-emerald-400">WhatsApp Template</div>
              <p className="font-semibold">{advisory.channel_payloads.whatsapp.header}</p>
              <p className="text-slate-600 dark:text-slate-300">{advisory.channel_payloads.whatsapp.body}</p>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800 space-y-1">
              <div className="font-bold flex items-center gap-1">
                <PhoneCall className="h-3.5 w-3.5 text-indigo-600" /> IVR Voice Script
              </div>
              <p className="text-slate-600 dark:text-slate-300">{advisory.channel_payloads.ivr.dtmf_menu}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
