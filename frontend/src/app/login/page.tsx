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
      setError(err.message || "Authentication failed");
    } finally {
      setLoading(false);
    }
  };

  const quickFill = (roleEmail: string) => {
    setEmail(roleEmail);
    setPassword("AirSense@2025");
  };

  return (
    <div className="max-w-lg mx-auto px-4 py-12 space-y-6">
      <header className="pb-4 border-b border-hairline">
        <div className="overline">Municipal & Enforcement Access</div>
        <h1 className="font-serif text-3xl font-semibold text-ink mt-1">Sign in to AirSense India</h1>
        <p className="text-sm text-ink-secondary mt-1">
          For city administrators, enforcement officers, and system operators. Public citizen advisories require no sign-in.
        </p>
      </header>

      {error && (
        <div className="p-3 rounded border border-accent-alert bg-surface text-accent-alert text-xs">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="login-email" className="overline block mb-1">
            Official Email
          </label>
          <input
            id="login-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full px-3 py-2 rounded border border-hairline bg-surface text-sm text-ink"
          />
        </div>
        <div>
          <label htmlFor="login-password" className="overline block mb-1">
            Password
          </label>
          <input
            id="login-password"
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full px-3 py-2 rounded border border-hairline bg-surface text-sm text-ink"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="px-5 py-2 rounded bg-ink text-canvas font-medium text-sm hover:opacity-90 disabled:opacity-50"
        >
          {loading ? "Signing in..." : "Sign in"}
        </button>
      </form>

      <div className="section-rule space-y-2 text-xs">
        <div className="overline">Evaluation Accounts</div>
        <div className="flex flex-wrap gap-4 text-accent">
          <button type="button" onClick={() => quickFill("delhi.admin@airsense.in")} className="underline">
            Fill City Administrator
          </button>
          <button type="button" onClick={() => quickFill("officer@airsense.in")} className="underline">
            Fill Enforcement Officer
          </button>
          <button type="button" onClick={() => quickFill("admin@airsense.in")} className="underline">
            Fill System Admin
          </button>
        </div>
      </div>
    </div>
  );
}
