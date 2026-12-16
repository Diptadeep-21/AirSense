"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Bot, Send } from "lucide-react";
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
      <div className="max-w-xl mx-auto p-8 mt-10 bg-white dark:bg-slate-900 rounded-xl border text-center space-y-4">
        <Bot className="h-10 w-10 text-sky-600 mx-auto" />
        <h1 className="text-xl font-bold">Ask AirSense Assistant</h1>
        <p className="text-sm text-slate-500">Sign in as a City Administrator or Enforcement Officer to query the multi-agent orchestrator.</p>
        <Link href="/login" className="inline-block px-4 py-2 rounded-lg bg-sky-600 text-white text-sm font-semibold">
          Sign In
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto p-4 sm:p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Ask AirSense — Multi-Agent Assistant</h1>
        <p className="text-sm text-slate-500">
          Natural-language tool-calling over live/demo ward telemetry, 24h forecasts, attribution, and enforcement queues.
        </p>
      </div>

      <form onSubmit={handleAsk} className="flex flex-col sm:flex-row gap-2 bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
        <select
          value={city}
          onChange={(e) => setCity(e.target.value)}
          className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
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
          className="flex-1 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
          placeholder="Ask e.g. Which 5 wards need action tomorrow and why?"
        />
        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-sky-600 text-white text-sm font-semibold hover:bg-sky-700 disabled:opacity-50"
        >
          <Send className="h-4 w-4" /> {loading ? "Analyzing..." : "Ask"}
        </button>
      </form>

      {result && (
        <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
          <div className="whitespace-pre-line text-sm leading-relaxed">{result.answer}</div>
          <div className="border-t border-slate-200 dark:border-slate-800 pt-3 flex flex-wrap gap-2 text-xs text-slate-500">
            <span>Tools: {result.tools_called?.join(", ")}</span>
            <span>· Trace ID: {result.trace_id}</span>
          </div>
        </div>
      )}

      {/* Agent Decision Traceability Log */}
      <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
        <h2 className="text-base font-semibold">Agent Decision Traceability Log</h2>
        <div className="space-y-2 text-xs">
          {decisions.map((d) => (
            <div key={d.id} className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/70 flex justify-between gap-4">
              <div>
                <span className="font-bold text-sky-700 dark:text-sky-400">{d.agent_name}</span>:{" "}
                <span>{d.decision_summary}</span>
              </div>
              <span className="text-slate-400 shrink-0">{d.latency_ms} ms</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
