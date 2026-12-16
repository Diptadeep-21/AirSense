"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";

export default function LoginPage() {
  const { login } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState("delhi.admin@airsense.in");
  const [password, setPassword] = useState("AirSense@2025");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await login(email, password);
      router.push("/");
    } catch (err: any) {
      setError(err.message || "Login failed");
    } finally {
      setLoading(false);
    }
  };

  const quickFill = (roleEmail: string) => {
    setEmail(roleEmail);
    setPassword("AirSense@2025");
  };

  return (
    <div className="max-w-md mx-auto mt-12 p-6 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-5">
      <div>
        <h1 className="text-xl font-bold">AirSense India — Role Sign In</h1>
        <p className="text-xs text-slate-500 mt-1">
          Citizens do not need to log in. Sign in for City Admin, Enforcement, or System Admin access.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => quickFill("delhi.admin@airsense.in")}
          className="px-2.5 py-1 rounded bg-sky-50 dark:bg-sky-900/40 text-sky-800 dark:text-sky-200 text-xs font-medium"
        >
          Demo: City Admin
        </button>
        <button
          type="button"
          onClick={() => quickFill("officer@airsense.in")}
          className="px-2.5 py-1 rounded bg-amber-50 dark:bg-amber-900/40 text-amber-800 dark:text-amber-200 text-xs font-medium"
        >
          Demo: Enforcement Officer
        </button>
        <button
          type="button"
          onClick={() => quickFill("admin@airsense.in")}
          className="px-2.5 py-1 rounded bg-slate-100 dark:bg-slate-800 text-xs font-medium"
        >
          Demo: System Admin
        </button>
      </div>

      {error && <div className="p-2.5 rounded bg-red-50 text-red-700 text-xs">{error}</div>}

      <form onSubmit={handleSubmit} className="space-y-3">
        <div>
          <label className="block text-xs font-semibold mb-1">Email</label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold mb-1">Password</label>
          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="w-full py-2.5 rounded-lg bg-sky-600 text-white font-semibold text-sm hover:bg-sky-700 disabled:opacity-50"
        >
          {loading ? "Signing in..." : "Sign In"}
        </button>
      </form>
    </div>
  );
}
