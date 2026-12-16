"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth";

export default function AssistantPage() {
  const { user } = useAuth();
  const [city, setCity] = useState("delhi");
  const [question, setQuestion] = useState("Which 5 wards need action tomorrow and why?");
  const [result, setResult] = useState<any>(null);
  const [decisions, setDecisions] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  const loadDecisions = () => {
    if (!user) return;
    apiFetch<any[]>("/agents/decisions").then(setDecisions).catch(() => {});
  };

  useEffect(() => {
    loadDecisions();
  }, [user]);

  const handleAsk = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await apiFetch<any>("/assistant/ask", {
        method: "POST",
        body: JSON.stringify({ question, city_code: city }),
      });
      setResult(res);
      loadDecisions();
    } finally {
      setLoading(false);
    }
  };

  if (!user) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-12 space-y-4">
        <div className="overline">Restricted Access</div>
        <h1 className="font-serif text-3xl font-semibold text-ink">Ask AirSense</h1>
        <p className="text-sm text-ink-secondary leading-relaxed">
          Sign in as a City Administrator or Enforcement Officer to query the multi-agent orchestrator over live ward telemetry, forecasts, and enforcement queues.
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
    <div className="max-w-5xl mx-auto px-4 lg:px-6 py-6 space-y-6">
      <header className="pb-4 border-b border-hairline">
        <div className="overline">Multi-Agent Orchestrator</div>
        <h1 className="font-serif text-3xl font-semibold text-ink mt-1">Ask AirSense</h1>
        <p className="text-sm text-ink-secondary mt-1">
          Tool-grounded operational briefing over ward telemetry, 24-hour forecasts, source attribution, and inspection queues.
        </p>
      </header>

      <form onSubmit={handleAsk} className="flex flex-col sm:flex-row gap-2.5">
        <select
          value={city}
          onChange={(e) => setCity(e.target.value)}
          aria-label="Select city"
          className="px-3 py-2 rounded border border-hairline bg-surface text-sm text-ink"
        >
          <option value="delhi">Delhi</option>
          <option value="mumbai">Mumbai</option>
          <option value="kolkata">Kolkata</option>
          <option value="bengaluru">Bengaluru</option>
          <option value="chennai">Chennai</option>
        </select>
        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          className="flex-1 px-3 py-2 rounded border border-hairline bg-surface text-sm text-ink"
          placeholder="Ask e.g. Which 5 wards need action tomorrow and why?"
        />
        <button
          type="submit"
          disabled={loading}
          className="px-4 py-2 rounded bg-ink text-canvas text-sm font-medium hover:opacity-90 disabled:opacity-50"
        >
          {loading ? "Analyzing..." : "Run query"}
        </button>
      </form>

      {result && (
        <section className="border border-hairline rounded bg-surface p-5 space-y-3">
          <div className="overline">Grounded Briefing</div>
          <div className="whitespace-pre-line text-sm text-ink leading-relaxed">{result.answer}</div>
          <div className="border-t border-hairline pt-2.5 flex flex-wrap gap-3 text-xs font-mono text-ink-muted">
            <span>Tools: {result.tools_called?.join(", ")}</span>
            <span>· Trace: {result.trace_id}</span>
          </div>
        </section>
      )}

      <section className="section-rule space-y-3">
        <div className="overline">Audit Trail</div>
        <h2 className="font-serif text-lg font-semibold text-ink">Agent decision log</h2>
        <div className="border border-hairline rounded bg-surface overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="text-[11px] font-semibold uppercase tracking-wider text-ink-secondary border-b border-hairline bg-subtle/60">
                <th className="py-2 px-3 text-left">Agent</th>
                <th className="py-2 px-3 text-left">Decision Summary</th>
                <th className="py-2 px-3 text-right">Latency</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline">
              {decisions.map((d) => (
                <tr key={d.id}>
                  <td className="py-2 px-3 font-mono font-medium text-accent">{d.agent_name}</td>
                  <td className="py-2 px-3 text-ink-secondary">{d.decision_summary}</td>
                  <td className="py-2 px-3 text-right font-mono tabular-nums text-ink-muted">{d.latency_ms} ms</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
