"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth";

export default function ComparePage() {
  const { user } = useAuth();
  const [cities, setCities] = useState<any[]>([]);
  const [interventions, setInterventions] = useState<any[]>([]);
  const [targetCity, setTargetCity] = useState("delhi");
  const [comparable, setComparable] = useState<any[]>([]);

  useEffect(() => {
    if (!user) return;
    apiFetch<any[]>("/compare/cities").then(setCities).catch(() => {});
    apiFetch<any[]>("/compare/interventions").then(setInterventions).catch(() => {});
  }, [user]);

  useEffect(() => {
    if (!user) return;
    apiFetch<any[]>(`/compare/cities/${targetCity}/comparable`).then(setComparable).catch(() => {});
  }, [targetCity, user]);

  if (!user) {
    return (
      <div className="max-w-xl mx-auto p-8 mt-10 bg-white dark:bg-slate-900 rounded-xl border text-center space-y-4">
        <h1 className="text-xl font-bold">Multi-City Comparative Dashboard</h1>
        <p className="text-sm text-slate-500">Sign in as a City Administrator or Admin to compare cities and causal-impact interventions.</p>
        <Link href="/login" className="inline-block px-4 py-2 rounded-lg bg-sky-600 text-white text-sm font-semibold">
          Sign In
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto p-4 sm:p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Multi-City Comparative Intelligence</h1>
        <p className="text-sm text-slate-500">
          Compare 5 Indian cities on AQI, compliance, Difference-in-Differences (DiD) intervention impact, and peer similarity.
        </p>
      </div>

      {/* City Comparison Chart */}
      <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
        <h2 className="text-base font-semibold mb-3">Average AQI & Source Compliance (%)</h2>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={cities}>
              <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
              <XAxis dataKey="city_name" />
              <YAxis />
              <Tooltip />
              <Bar dataKey="avg_aqi" name="Avg AQI" fill="#0284c7" radius={[4, 4, 0, 0]} />
              <Bar dataKey="compliance_pct" name="Compliance %" fill="#10b981" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Find Comparable Cities */}
      <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold">Find Comparable Cities & Transferable Lessons</h2>
          <select
            value={targetCity}
            onChange={(e) => setTargetCity(e.target.value)}
            className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
          >
            <option value="delhi">Delhi</option>
            <option value="mumbai">Mumbai</option>
            <option value="kolkata">Kolkata</option>
            <option value="bengaluru">Bengaluru</option>
            <option value="chennai">Chennai</option>
          </select>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {comparable.map((m) => (
            <div key={m.city_code} className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/70 space-y-1">
              <div className="flex items-center justify-between">
                <span className="font-bold">{m.city_name}</span>
                <span className="text-xs px-2 py-0.5 rounded bg-sky-100 text-sky-900 font-semibold">
                  Similarity: {Math.round(m.similarity_score * 100)}%
                </span>
              </div>
              <p className="text-xs text-slate-500">
                Climate: {m.climate_zone} · Top Source: {m.dominant_source.replace("_", " ")}
              </p>
              <p className="text-xs text-slate-700 dark:text-slate-300">{m.lesson_learned}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Interventions DiD Table */}
      <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
        <h2 className="text-base font-semibold">Intervention Effectiveness (Difference-in-Differences)</h2>
        <div className="space-y-2">
          {interventions.map((inv) => (
            <div key={inv.id} className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <div className="font-semibold text-sm">{inv.city_name}: {inv.title}</div>
                <p className="text-xs text-slate-600 dark:text-slate-400">{inv.summary}</p>
              </div>
              <div className="text-right shrink-0">
                <div className="text-sm font-bold text-emerald-600">{inv.did_effect_pct}% DiD Effect</div>
                <div className="text-[11px] text-slate-500">p-value: {inv.p_value}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
