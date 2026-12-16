"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { RefreshCw } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDataOrigin } from "@/lib/aqi";

export default function AdminPage() {
  const { user } = useAuth();
  const [connectors, setConnectors] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);

  const loadData = () => {
    if (!user || user.role !== "admin") return;
    apiFetch<any[]>("/system/connectors").then(setConnectors).catch((e) => setError(e.message));
    apiFetch<any[]>("/users").then(setUsers).catch(() => {});
  };

  useEffect(() => {
    loadData();
  }, [user]);

  const syncConnector = async (name: string) => {
    await apiFetch(`/system/connectors/${name}/sync`, { method: "POST" });
    loadData();
  };

  if (!user || user.role !== "admin") {
    return (
      <div className="max-w-2xl mx-auto px-4 py-12 space-y-4">
        <div className="overline">Restricted Access</div>
        <h1 className="font-serif text-3xl font-semibold text-ink">System Administration</h1>
        <p className="text-sm text-ink-secondary leading-relaxed">
          Sign in with a System Admin account (<span className="font-mono">admin@airsense.in</span>) to inspect ingestion circuit breakers and manage RBAC users.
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
    <div className="max-w-6xl mx-auto px-4 lg:px-6 py-6 space-y-6">
      <header className="pb-4 border-b border-hairline">
        <div className="overline">Platform Operations</div>
        <h1 className="font-serif text-3xl font-semibold text-ink mt-1">
          Connectors, Circuit Breakers & RBAC
        </h1>
      </header>

      {error && (
        <div className="p-3 rounded border border-accent-alert bg-surface text-accent-alert text-sm">
          {error}
        </div>
      )}

      <section className="space-y-3">
        <div className="overline">Data Ingestion</div>
        <h2 className="font-serif text-lg font-semibold text-ink">Source connector status</h2>
        <div className="border border-hairline rounded bg-surface overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="text-[11px] font-semibold uppercase tracking-wider text-ink-secondary border-b border-hairline bg-subtle/60">
                <th className="py-2.5 px-4 text-left">Connector</th>
                <th className="py-2.5 px-4 text-left">Circuit State</th>
                <th className="py-2.5 px-4 text-left">Last Origin</th>
                <th className="py-2.5 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline">
              {connectors.map((c) => (
                <tr key={c.name}>
                  <td className="py-2.5 px-4 font-mono font-medium text-ink">{c.name}</td>
                  <td className="py-2.5 px-4 font-mono text-xs uppercase text-accent">{c.circuit_state}</td>
                  <td className="py-2.5 px-4 text-xs text-ink-secondary">{formatDataOrigin(c.last_origin)}</td>
                  <td className="py-2.5 px-4 text-right">
                    <button
                      onClick={() => syncConnector(c.name)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-hairline text-xs text-ink hover:bg-subtle"
                    >
                      <RefreshCw className="h-3 w-3" strokeWidth={1.5} /> Sync now
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="section-rule space-y-3">
        <div className="overline">Access Control</div>
        <h2 className="font-serif text-lg font-semibold text-ink">Registered accounts</h2>
        <div className="border border-hairline rounded bg-surface overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="text-[11px] font-semibold uppercase tracking-wider text-ink-secondary border-b border-hairline bg-subtle/60">
                <th className="py-2.5 px-4 text-left">Name</th>
                <th className="py-2.5 px-4 text-left">Email</th>
                <th className="py-2.5 px-4 text-left">Role</th>
                <th className="py-2.5 px-4 text-left">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="py-2.5 px-4 font-medium text-ink">{u.full_name}</td>
                  <td className="py-2.5 px-4 font-mono text-xs text-ink-secondary">{u.email}</td>
                  <td className="py-2.5 px-4 font-mono text-xs text-ink">{u.role}</td>
                  <td className="py-2.5 px-4 text-xs text-ink-secondary">{u.is_active ? "Active" : "Disabled"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
