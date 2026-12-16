"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { RefreshCw, Shield } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth";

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
      <div className="max-w-xl mx-auto p-8 mt-10 bg-white dark:bg-slate-900 rounded-xl border text-center space-y-4">
        <Shield className="h-10 w-10 text-sky-600 mx-auto" />
        <h1 className="text-xl font-bold">System Admin Console</h1>
        <p className="text-sm text-slate-500">Sign in as System Admin (`admin@airsense.in`) to manage data connectors and RBAC users.</p>
        <Link href="/login" className="inline-block px-4 py-2 rounded-lg bg-sky-600 text-white text-sm font-semibold">
          Sign In
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto p-4 sm:p-6 space-y-6">
      <h1 className="text-2xl font-bold">System Health, Connectors & RBAC</h1>
      {error && <div className="p-3 rounded bg-red-50 text-red-700 text-sm">{error}</div>}

      {/* Connectors */}
      <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
        <h2 className="text-base font-semibold">Ingestion Connectors & Circuit Breakers</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {connectors.map((c) => (
            <div key={c.name} className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 space-y-1.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm">{c.name}</span>
                <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-900 font-semibold uppercase">
                  {c.circuit_state}
                </span>
              </div>
              <p className="text-slate-500">Origin: {c.last_origin}</p>
              <button
                onClick={() => syncConnector(c.name)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-100 dark:bg-slate-800 font-medium hover:bg-slate-200"
              >
                <RefreshCw className="h-3 w-3" /> Trigger Sync
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Users */}
      <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
        <h2 className="text-base font-semibold">RBAC Users</h2>
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs text-slate-500 border-b border-slate-200 dark:border-slate-800">
              <th className="py-2">Name</th>
              <th>Email</th>
              <th>Role</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id} className="border-b border-slate-100 dark:border-slate-800/60">
                <td className="py-2 font-medium">{u.full_name}</td>
                <td>{u.email}</td>
                <td><span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-xs">{u.role}</span></td>
                <td>{u.is_active ? "Active" : "Disabled"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
