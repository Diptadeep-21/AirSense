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
    return <div className="max-w-6xl mx-auto p-6 text-red-600">Error: {error}</div>;
  }

  if (!data) {
    return <div className="max-w-6xl mx-auto p-6 animate-pulse">Loading model performance metrics...</div>;
  }

  return (
    <div className="max-w-6xl mx-auto p-4 sm:p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Hyperlocal Forecasting & Model Performance</h1>
        <p className="text-sm text-slate-500">
          Backtesting evaluation of AirSense IDW + LightGBM Residual + Plume model against Persistence baseline.
        </p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="text-xs text-slate-500 uppercase">Model MAE</div>
          <div className="text-2xl font-bold mt-1">{data.overall.mae} µg/m³</div>
          <div className="text-xs text-emerald-600 mt-1">Persistence: {data.overall.persistence_mae}</div>
        </div>
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="text-xs text-slate-500 uppercase">Model RMSE</div>
          <div className="text-2xl font-bold mt-1">{data.overall.rmse} µg/m³</div>
          <div className="text-xs text-emerald-600 mt-1">Persistence: {data.overall.persistence_rmse}</div>
        </div>
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="text-xs text-slate-500 uppercase">Skill Score vs Persistence</div>
          <div className="text-2xl font-bold mt-1">{(data.overall.skill_score * 100).toFixed(1)}%</div>
          <div className="text-xs text-slate-500 mt-1">Positive = beats baseline</div>
        </div>
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="text-xs text-slate-500 uppercase">90% Interval Coverage</div>
          <div className="text-2xl font-bold mt-1">{(data.overall.coverage_90pct * 100).toFixed(1)}%</div>
          <div className="text-xs text-slate-500 mt-1">Target: 90.0%</div>
        </div>
      </div>

      {/* Backtest Chart */}
      <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
        <h2 className="text-base font-semibold mb-3">Backtest Sample: Actual vs Predicted vs Persistence (PM2.5)</h2>
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data.backtest_sample}>
              <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
              <XAxis dataKey="step" />
              <YAxis />
              <Tooltip />
              <Legend />
              <Line type="monotone" dataKey="actual_pm25" name="Actual PM2.5" stroke="#0f172a" strokeWidth={2} />
              <Line type="monotone" dataKey="predicted_pm25" name="AirSense Forecast" stroke="#0284c7" strokeWidth={2} />
              <Line type="monotone" dataKey="persistence_pm25" name="Persistence Baseline" stroke="#94a3b8" strokeDasharray="4 4" />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Horizon Breakdown & Model Card */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <h2 className="text-base font-semibold mb-3">Horizon Breakdown (24h / 48h / 72h)</h2>
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-slate-500 border-b border-slate-200 dark:border-slate-800">
                <th className="py-2">Horizon</th>
                <th>MAE</th>
                <th>RMSE</th>
                <th>Skill Score</th>
              </tr>
            </thead>
            <tbody>
              {data.horizons.map((h: any) => (
                <tr key={h.horizon} className="border-b border-slate-100 dark:border-slate-800/60">
                  <td className="py-2 font-medium">{h.horizon}</td>
                  <td>{h.mae}</td>
                  <td>{h.rmse}</td>
                  <td className="text-emerald-600 font-semibold">{(h.skill_score * 100).toFixed(1)}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2 text-sm">
          <h2 className="text-base font-semibold">Model Card</h2>
          <p><strong>Name:</strong> {data.model_card.name}</p>
          <p><strong>Baseline:</strong> {data.model_card.baseline}</p>
          <p><strong>Resolution:</strong> {data.model_card.spatial_resolution}</p>
          <p><strong>Uncertainty:</strong> {data.model_card.prediction_intervals}</p>
          <p className="text-slate-600 dark:text-slate-400"><strong>Known Limitations:</strong> {data.model_card.limitations}</p>
        </div>
      </div>
    </div>
  );
}
