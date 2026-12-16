"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { getCpcbAqiStyle } from "@/lib/aqi";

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
      <div className="max-w-2xl mx-auto px-4 py-12 space-y-4">
        <div className="overline">Restricted Access</div>
        <h1 className="font-serif text-3xl font-semibold text-ink">
          Multi-City Comparative Intelligence
        </h1>
        <p className="text-sm text-ink-secondary leading-relaxed">
          Sign in with a City Administrator or System Admin account to compare cross-city AQI trends, compliance rates, and Difference-in-Differences intervention evaluations.
        </p>
        <div className="pt-2">
          <Link
            href="/login"
            className="inline-block px-4 py-2 rounded bg-ink text-canvas text-sm font-medium hover:opacity-90"
          >
            Sign in to continue
          </Link>
        </div>
      </div>
    );
  }

  const rankedCities = [...cities].sort((a, b) => b.avg_aqi - a.avg_aqi);

  return (
    <div className="max-w-6xl mx-auto px-4 lg:px-6 py-6 space-y-6">
      <header className="pb-4 border-b border-hairline">
        <div className="overline">National Benchmarking</div>
        <h1 className="font-serif text-3xl font-semibold text-ink mt-1">
          Multi-City Comparison & Intervention Impact
        </h1>
        <p className="text-sm text-ink-secondary mt-1">
          Cross-city air quality performance, compliance rates, peer matching, and Difference-in-Differences (DiD) causal estimates.
        </p>
      </header>

      {/* Top Split: Ranked Table + Small Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-6 border border-hairline rounded bg-surface overflow-hidden">
          <div className="px-4 py-3 border-b border-hairline bg-subtle/60">
            <h2 className="font-serif text-base font-semibold text-ink">City ranking by average AQI</h2>
          </div>
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="text-[11px] font-semibold uppercase tracking-wider text-ink-secondary border-b border-hairline">
                <th className="py-2.5 px-4 text-left">City</th>
                <th className="py-2.5 px-4 text-right">Avg AQI</th>
                <th className="py-2.5 px-4 text-right">Est. Bad Days/Yr</th>
                <th className="py-2.5 px-4 text-right">Compliance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline">
              {rankedCities.map((c) => {
                const st = getCpcbAqiStyle(c.avg_aqi);
                return (
                  <tr key={c.city_code}>
                    <td className="py-2.5 px-4">
                      <div className="font-medium text-ink">{c.city_name}</div>
                      <div className="text-xs text-ink-muted">{c.state}</div>
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      <span
                        className="inline-block px-2 py-0.5 rounded font-mono tabular-nums text-xs font-semibold"
                        style={{ backgroundColor: st.hex, color: st.textHex }}
                      >
                        {c.avg_aqi}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-ink-secondary">
                      {c.bad_days_est}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-ink">
                      {c.compliance_pct}%
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>

        <section className="lg:col-span-6 border border-hairline rounded bg-surface p-4 space-y-3">
          <div className="flex items-baseline justify-between">
            <h2 className="font-serif text-base font-semibold text-ink">AQI vs. source compliance</h2>
            <span className="text-xs font-mono text-ink-muted">Index / %</span>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={cities} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="2 2" stroke="#DFDBD2" vertical={false} />
                <XAxis dataKey="city_name" tick={{ fontSize: 11, fill: "#4A5568" }} axisLine={{ stroke: "#DFDBD2" }} />
                <YAxis tick={{ fontSize: 11, fill: "#6B7280" }} axisLine={false} tickLine={false} />
                <Tooltip />
                <Bar dataKey="avg_aqi" name="Avg AQI" fill="#14213D" barSize={20} radius={[2, 2, 0, 0]} />
                <Bar dataKey="compliance_pct" name="Compliance %" fill="#0F5C6E" barSize={20} radius={[2, 2, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Peer City Matching */}
      <section className="section-rule space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="overline">Peer Similarity</div>
            <h2 className="font-serif text-xl font-semibold text-ink">
              Comparable cities & transferable lessons
            </h2>
          </div>
          <select
            value={targetCity}
            onChange={(e) => setTargetCity(e.target.value)}
            aria-label="Target city for similarity"
            className="px-3 py-1.5 rounded border border-hairline bg-surface text-sm font-medium text-ink"
          >
            <option value="delhi">Delhi</option>
            <option value="mumbai">Mumbai</option>
            <option value="kolkata">Kolkata</option>
            <option value="bengaluru">Bengaluru</option>
            <option value="chennai">Chennai</option>
          </select>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {comparable.map((m) => (
            <div key={m.city_code} className="p-4 border border-hairline rounded bg-surface space-y-1.5">
              <div className="flex items-baseline justify-between">
                <span className="font-serif text-base font-semibold text-ink">{m.city_name}</span>
                <span className="text-xs font-mono tabular-nums text-accent font-medium">
                  Similarity {Math.round(m.similarity_score * 100)}%
                </span>
              </div>
              <p className="text-xs text-ink-muted font-mono">
                {m.climate_zone} · Primary source: {m.dominant_source.replace("_", " ")}
              </p>
              <p className="text-xs text-ink-secondary leading-relaxed">{m.lesson_learned}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Interventions DiD Evaluation */}
      <section className="section-rule space-y-3">
        <div>
          <div className="overline">Causal Evaluation</div>
          <h2 className="font-serif text-xl font-semibold text-ink">
            Policy interventions (Difference-in-Differences)
          </h2>
        </div>
        <div className="border border-hairline rounded bg-surface divide-y divide-hairline">
          {interventions.map((inv) => (
            <div key={inv.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="text-sm font-semibold text-ink">
                  {inv.city_name}: {inv.title}
                </div>
                <p className="text-xs text-ink-secondary leading-relaxed">{inv.summary}</p>
              </div>
              <div className="sm:text-right shrink-0">
                <div className="font-mono tabular-nums text-sm font-semibold text-accent">
                  {inv.did_effect_pct}% DiD effect
                </div>
                <div className="font-mono tabular-nums text-[11px] text-ink-muted">
                  p = {inv.p_value}
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
