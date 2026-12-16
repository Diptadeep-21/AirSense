"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { FileDown, Route, X } from "lucide-react";
import { apiFetch, resolveApiBase } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatIstTimestamp } from "@/lib/aqi";

export default function EnforcementPage() {
  const { user } = useAuth();
  const [city, setCity] = useState("delhi");
  const [tasks, setTasks] = useState<any[]>([]);
  const [selectedTask, setSelectedTask] = useState<any | null>(null);
  const [optimizedRoute, setOptimizedRoute] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);

  const loadQueue = useCallback(() => {
    if (!user) return;
    setError(null);
    apiFetch<any[]>(`/enforcement/queue?city_code=${city}`)
      .then((rows) => {
        setTasks(rows);
        if (rows.length > 0 && !selectedTask) setSelectedTask(rows[0]);
      })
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
    const res = await fetch(`${resolveApiBase()}/enforcement/tasks/${taskId}/evidence.pdf`, {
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
      <div className="max-w-2xl mx-auto px-4 py-12 space-y-4">
        <div className="overline">Restricted Access</div>
        <h1 className="font-serif text-3xl font-semibold text-ink">
          Enforcement Case Management
        </h1>
        <p className="text-sm text-ink-secondary leading-relaxed">
          Access to the prioritized inspection queue, route optimization, and PDF evidence packs requires an Enforcement Officer or City Administrator account.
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

  return (
    <div className="max-w-[1600px] mx-auto px-4 lg:px-6 py-6 space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 pb-4 border-b border-hairline">
        <div>
          <div className="overline">Field Operations</div>
          <h1 className="font-serif text-3xl font-semibold text-ink mt-1">
            Enforcement Inspection Queue
          </h1>
          <p className="text-sm text-ink-secondary mt-1">
            Sources ranked by upwind plume alignment, violation history, estimated AQI impact, and proximity to sensitive sites.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <select
            value={city}
            onChange={(e) => {
              setCity(e.target.value);
              setSelectedTask(null);
            }}
            aria-label="Select city"
            className="px-3 py-1.5 rounded border border-hairline bg-surface text-sm font-medium text-ink"
          >
            <option value="delhi">Delhi</option>
            <option value="mumbai">Mumbai</option>
            <option value="kolkata">Kolkata</option>
            <option value="bengaluru">Bengaluru</option>
            <option value="chennai">Chennai</option>
          </select>
          <button
            onClick={handleOptimizeRoute}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-ink text-canvas text-sm font-medium hover:opacity-90"
          >
            <Route className="h-3.5 w-3.5" strokeWidth={1.5} /> Optimize route
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded border border-accent-alert bg-surface text-accent-alert text-sm">
          {error}
        </div>
      )}

      {optimizedRoute.length > 0 && (
        <div className="p-3 rounded border border-hairline bg-subtle text-xs text-ink">
          <span className="font-semibold uppercase tracking-wider mr-2">Optimized Dispatch Sequence:</span>
          <span className="font-mono">
            {optimizedRoute.map((s) => `${s.route_order}. ${s.source_name}`).join(" → ")}
          </span>
        </div>
      )}

      {/* Case-Management Split: Dense Table + Case Detail Drawer */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-8 border border-hairline rounded bg-surface overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <thead className="bg-subtle border-b border-hairline text-left">
              <tr className="text-[11px] font-semibold uppercase tracking-wider text-ink-secondary">
                <th className="py-2.5 px-3 text-right">Priority</th>
                <th className="py-2.5 px-3">Source & Category</th>
                <th className="py-2.5 px-3">Ward</th>
                <th className="py-2.5 px-3 text-right">Est. Impact</th>
                <th className="py-2.5 px-3 text-right">Conf.</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3 text-right">Stop</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline">
              {tasks.map((t) => {
                const isSelected = selectedTask?.id === t.id;
                return (
                  <tr
                    key={t.id}
                    onClick={() => setSelectedTask(t)}
                    className={`cursor-pointer transition-colors duration-150 ${
                      isSelected ? "bg-subtle" : "hover:bg-subtle/50"
                    }`}
                  >
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-ink">
                      {t.priority_score}
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="font-medium text-ink">{t.source_name}</div>
                      <div className="text-xs text-ink-muted">{t.source_category.replace("_", " ")}</div>
                    </td>
                    <td className="py-2.5 px-3 text-ink-secondary">{t.ward_name}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-ink">
                      -{t.estimated_aqi_impact}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-ink-secondary">
                      {Math.round(t.confidence_score * 100)}%
                    </td>
                    <td className="py-2.5 px-3" onClick={(e) => e.stopPropagation()}>
                      <select
                        value={t.status}
                        onChange={(e) => updateStatus(t.id, e.target.value)}
                        aria-label={`Update status for ${t.source_name}`}
                        className="px-2 py-1 rounded border border-hairline bg-surface text-xs font-medium text-ink"
                      >
                        <option value="recommended">Recommended</option>
                        <option value="assigned">Assigned</option>
                        <option value="in_progress">In Progress</option>
                        <option value="resolved">Resolved</option>
                        <option value="escalated">Escalated</option>
                      </select>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-ink-secondary">
                      {t.route_order ? `#${t.route_order}` : "—"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Detail Drawer */}
        <aside className="lg:col-span-4 border border-hairline rounded bg-surface p-4 space-y-4">
          {selectedTask ? (
            <>
              <div className="flex items-start justify-between gap-2 border-b border-hairline pb-3">
                <div>
                  <div className="overline">Case Dossier</div>
                  <h2 className="font-serif text-xl font-semibold text-ink mt-0.5">
                    {selectedTask.source_name}
                  </h2>
                  <p className="text-xs text-ink-secondary">
                    {selectedTask.ward_name} · {selectedTask.source_category.replace("_", " ")}
                  </p>
                </div>
                <button
                  onClick={() => setSelectedTask(null)}
                  aria-label="Close case dossier"
                  className="p-1 text-ink-muted hover:text-ink"
                >
                  <X className="h-4 w-4" strokeWidth={1.5} />
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center border-b border-hairline pb-3">
                <div>
                  <div className="overline">Priority</div>
                  <div className="font-mono tabular-nums text-lg font-semibold">{selectedTask.priority_score}</div>
                </div>
                <div>
                  <div className="overline">Impact</div>
                  <div className="font-mono tabular-nums text-lg font-semibold">-{selectedTask.estimated_aqi_impact}</div>
                </div>
                <div>
                  <div className="overline">Confidence</div>
                  <div className="font-mono tabular-nums text-lg font-semibold">
                    {Math.round(selectedTask.confidence_score * 100)}%
                  </div>
                </div>
              </div>

              <div className="space-y-2 text-xs leading-relaxed">
                <div className="overline">Evidence Summary</div>
                <p className="text-ink">{selectedTask.reasoning?.summary}</p>
                <p className="text-ink-secondary">• {selectedTask.reasoning?.wind_evidence}</p>
                <p className="text-ink-secondary">• {selectedTask.reasoning?.vulnerable_proximity}</p>
                <p className="text-ink-secondary">• {selectedTask.reasoning?.violation_history}</p>
              </div>

              <div className="border-t border-hairline pt-3 space-y-2 text-xs">
                <div className="overline">Timeline</div>
                <div className="font-mono text-ink-muted">
                  Created: {formatIstTimestamp(selectedTask.created_at)}
                </div>
                <div className="font-mono text-ink-muted">
                  Updated: {formatIstTimestamp(selectedTask.updated_at)}
                </div>
              </div>

              <button
                onClick={() => downloadPdf(selectedTask.id)}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded border border-hairline bg-subtle text-ink text-xs font-semibold hover:bg-hairline/40 transition-colors"
              >
                <FileDown className="h-3.5 w-3.5" strokeWidth={1.5} /> Export evidence report (PDF)
              </button>
            </>
          ) : (
            <p className="text-xs text-ink-muted">Select a row from the inspection queue to view case evidence.</p>
          )}
        </aside>
      </div>
    </div>
  );
}
