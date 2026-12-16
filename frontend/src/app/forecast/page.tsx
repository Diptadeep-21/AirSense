"use client";

import React, { useEffect, useState } from "react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { apiFetch } from "@/lib/api";

export default function ForecastPerformancePage() {
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<any>("/models/performance")
      .then(setData)
      .catch((e) => setError(e.message));
  }, []);

  if (error) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-8 text-sm text-accent-alert">
        Unable to load model metrics: {error}
      </div>
    );
  }

  if (!data) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-8 text-sm text-ink-muted">
        Loading model evaluation metrics...
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 lg:px-6 py-6 space-y-6">
      <header className="pb-4 border-b border-hairline">
        <div className="overline">Model Evaluation</div>
        <h1 className="font-serif text-3xl font-semibold text-ink mt-1">
          Hyperlocal Forecast Performance
        </h1>
        <p className="text-sm text-ink-secondary mt-1">
          Rolling backtest of IDW + LightGBM residual + Gaussian plume dispersion against the persistence baseline.
        </p>
      </header>

      {/* Editorial KPI Strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-6 py-3 border-b border-hairline">
        <div>
          <div className="overline">Mean Absolute Error</div>
          <div className="font-mono tabular-nums text-2xl font-semibold text-ink mt-1">
            {data.overall.mae} <span className="text-xs font-normal text-ink-muted">µg/m³</span>
          </div>
          <div className="text-xs text-ink-secondary font-mono tabular-nums mt-0.5">
            Persistence: {data.overall.persistence_mae}
          </div>
        </div>
        <div>
          <div className="overline">Root Mean Square Error</div>
          <div className="font-mono tabular-nums text-2xl font-semibold text-ink mt-1">
            {data.overall.rmse} <span className="text-xs font-normal text-ink-muted">µg/m³</span>
          </div>
          <div className="text-xs text-ink-secondary font-mono tabular-nums mt-0.5">
            Persistence: {data.overall.persistence_rmse}
          </div>
        </div>
        <div>
          <div className="overline">Skill Score vs Persistence</div>
          <div className="font-mono tabular-nums text-2xl font-semibold text-accent mt-1">
            {(data.overall.skill_score * 100).toFixed(1)}%
          </div>
          <div className="text-xs text-ink-muted mt-0.5">1 − (RMSE / RMSE_pers)</div>
        </div>
        <div>
          <div className="overline">90% Interval Coverage</div>
          <div className="font-mono tabular-nums text-2xl font-semibold text-ink mt-1">
            {(data.overall.coverage_90pct * 100).toFixed(1)}%
          </div>
          <div className="text-xs text-ink-muted mt-0.5">Nominal target: 90.0%</div>
        </div>
      </div>

      {/* Backtest Chart */}
      <section className="border border-hairline rounded bg-surface p-4 space-y-3">
        <div className="flex items-baseline justify-between">
          <h2 className="font-serif text-lg font-semibold text-ink">
            Backtest sample: Actual vs. forecast vs. persistence
          </h2>
          <span className="text-xs font-mono text-ink-muted">PM₂.₅ (µg/m³)</span>
        </div>
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data.backtest_sample} margin={{ top: 8, right: 16, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="2 2" stroke="#DFDBD2" vertical={false} />
              <XAxis dataKey="step" tick={{ fontSize: 11, fill: "#6B7280" }} axisLine={{ stroke: "#DFDBD2" }} />
              <YAxis tick={{ fontSize: 11, fill: "#6B7280" }} axisLine={false} tickLine={false} />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: "12px" }} />
              <Line type="monotone" dataKey="actual_pm25" name="Observed" stroke="#14213D" strokeWidth={1.75} dot={false} />
              <Line type="monotone" dataKey="predicted_pm25" name="AirSense Forecast" stroke="#0F5C6E" strokeWidth={1.75} dot={false} />
              <Line type="monotone" dataKey="persistence_pm25" name="Persistence" stroke="#9AA5B4" strokeDasharray="4 4" strokeWidth={1.25} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Horizon Table + Model Card */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
        <section className="md:col-span-7 border border-hairline rounded bg-surface overflow-hidden">
          <div className="px-4 py-3 border-b border-hairline bg-subtle/60">
            <h2 className="font-serif text-base font-semibold text-ink">Accuracy by forecast horizon</h2>
          </div>
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="text-[11px] font-semibold uppercase tracking-wider text-ink-secondary border-b border-hairline">
                <th className="py-2.5 px-4 text-left">Horizon</th>
                <th className="py-2.5 px-4 text-right">MAE</th>
                <th className="py-2.5 px-4 text-right">RMSE</th>
                <th className="py-2.5 px-4 text-right">Persistence RMSE</th>
                <th className="py-2.5 px-4 text-right">Skill Score</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline">
              {data.horizons.map((h: any) => (
                <tr key={h.horizon}>
                  <td className="py-2.5 px-4 font-mono font-medium text-ink">{h.horizon}</td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums">{h.mae}</td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums">{h.rmse}</td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums text-ink-secondary">{h.persistence_rmse}</td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold text-accent">
                    {(h.skill_score * 100).toFixed(1)}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="md:col-span-5 section-rule space-y-2.5 text-sm">
          <div className="overline">Methodology & Limitations</div>
          <h2 className="font-serif text-base font-semibold text-ink">{data.model_card.name}</h2>
          <dl className="space-y-1.5 text-xs">
            <div>
              <dt className="inline font-semibold text-ink">Baseline: </dt>
              <dd className="inline text-ink-secondary">{data.model_card.baseline}</dd>
            </div>
            <div>
              <dt className="inline font-semibold text-ink">Spatial resolution: </dt>
              <dd className="inline text-ink-secondary">{data.model_card.spatial_resolution}</dd>
            </div>
            <div>
              <dt className="inline font-semibold text-ink">Uncertainty: </dt>
              <dd className="inline text-ink-secondary">{data.model_card.prediction_intervals}</dd>
            </div>
            <div className="pt-1 border-t border-hairline">
              <dt className="font-semibold text-ink">Known limitations</dt>
              <dd className="text-ink-secondary leading-relaxed mt-0.5">{data.model_card.limitations}</dd>
            </div>
          </dl>
        </section>
      </div>
    </div>
  );
}
