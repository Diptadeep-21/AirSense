"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { FileDown, Route, ShieldCheck } from "lucide-react";
import { API_BASE, apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth";

export default function EnforcementPage() {
  const { user } = useAuth();
  const [city, setCity] = useState("delhi");
  const [tasks, setTasks] = useState<any[]>([]);
  const [optimizedRoute, setOptimizedRoute] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);

  const loadQueue = useCallback(() => {
    if (!user) return;
    setError(null);
    apiFetch<any[]>(`/enforcement/queue?city_code=${city}`)
      .then(setTasks)
      .catch((e) => setError(e.message));
  }, [city, user]);

  useEffect(() => {
    loadQueue();
  }, [loadQueue]);

  const updateStatus = async (taskId: string, status: string) => {
    await apiFetch(`/enforcement/tasks/${taskId}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    });
    loadQueue();
  };

  const handleOptimizeRoute = async () => {
    const ids = tasks.slice(0, 6).map((t) => t.id);
    if (!ids.length) return;
    const res = await apiFetch<any[]>("/enforcement/routes/optimize", {
      method: "POST",
      body: JSON.stringify({ task_ids: ids }),
    });
    setOptimizedRoute(res);
    loadQueue();
  };

  const downloadPdf = async (taskId: string) => {
    const token = localStorage.getItem("airsense_token");
    const res = await fetch(`${API_BASE}/enforcement/tasks/${taskId}/evidence.pdf`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `evidence_${taskId}.pdf`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!user) {
    return (
      <div className="max-w-xl mx-auto p-8 mt-10 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 text-center space-y-4">
        <ShieldCheck className="h-10 w-10 text-sky-600 mx-auto" />
        <h1 className="text-xl font-bold">Enforcement Portal Requires Officer or Admin Login</h1>
        <p className="text-sm text-slate-500">
          Sign in with an Enforcement Officer or City Administrator account to view the prioritized inspection queue and download evidence packs.
        </p>
        <Link href="/login" className="inline-block px-4 py-2 rounded-lg bg-sky-600 text-white text-sm font-semibold">
          Go to Login
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto p-4 sm:p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Enforcement Intelligence Queue</h1>
          <p className="text-sm text-slate-500">
            Ranked by AQI impact, upwind plume alignment, violation history, and proximity to schools/hospitals.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={city}
            onChange={(e) => setCity(e.target.value)}
            className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
          >
            <option value="delhi">Delhi</option>
            <option value="mumbai">Mumbai</option>
            <option value="kolkata">Kolkata</option>
            <option value="bengaluru">Bengaluru</option>
            <option value="chennai">Chennai</option>
          </select>
          <button
            onClick={handleOptimizeRoute}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-600 text-white text-sm font-medium hover:bg-sky-700"
          >
            <Route className="h-4 w-4" /> Optimize Inspector Route (TSP)
          </button>
        </div>
      </div>

      {error && <div className="p-3 rounded bg-red-50 text-red-700 text-sm">{error}</div>}

      {optimizedRoute.length > 0 && (
        <div className="p-3 rounded-xl bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800 text-sm">
          <strong>Optimized Dispatch Order:</strong>{" "}
          {optimizedRoute.map((s) => `${s.route_order}. ${s.source_name}`).join(" → ")}
        </div>
      )}

      <div className="space-y-3">
        {tasks.map((t) => (
          <div
            key={t.id}
            className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4"
          >
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2 py-0.5 rounded bg-orange-100 text-orange-900 text-xs font-bold">
                  Priority {t.priority_score}/100
                </span>
                <span className="text-xs px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 uppercase font-semibold">
                  {t.status}
                </span>
                {t.route_order && (
                  <span className="text-xs px-2 py-0.5 rounded bg-sky-100 text-sky-900 font-semibold">
                    Stop #{t.route_order}
                  </span>
                )}
              </div>
              <h3 className="font-bold text-base">
                {t.source_name} <span className="text-xs font-normal text-slate-500">({t.source_category} · {t.ward_name})</span>
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300">{t.reasoning?.summary}</p>
              <p className="text-[11px] text-slate-500">
                Est. Impact: <strong>-{t.estimated_aqi_impact} AQI</strong> · Confidence:{" "}
                <strong>{Math.round(t.confidence_score * 100)}%</strong> · {t.reasoning?.vulnerable_proximity}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={t.status}
                onChange={(e) => updateStatus(t.id, e.target.value)}
                aria-label={`Update status for ${t.source_name}`}
                className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium"
              >
                <option value="recommended">Recommended</option>
                <option value="assigned">Assigned</option>
                <option value="in_progress">In Progress</option>
                <option value="resolved">Resolved</option>
                <option value="escalated">Escalated</option>
              </select>
              <button
                onClick={() => downloadPdf(t.id)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <FileDown className="h-3.5 w-3.5" /> Evidence PDF
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
