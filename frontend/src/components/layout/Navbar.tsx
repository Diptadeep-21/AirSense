"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  Bot,
  Building2,
  HeartPulse,
  LogIn,
  LogOut,
  MapPin,
  Moon,
  ShieldAlert,
  Sliders,
  Sun,
  Wind,
} from "lucide-react";
import { useAuth } from "@/lib/auth";
import { apiFetch } from "@/lib/api";

const NAV_ITEMS = [
  { href: "/", label: "Live Map", icon: MapPin },
  { href: "/forecast", label: "Forecast & Models", icon: Activity },
  { href: "/enforcement", label: "Enforcement", icon: ShieldAlert },
  { href: "/citizen", label: "Citizen Advisory", icon: HeartPulse },
  { href: "/compare", label: "Multi-City", icon: Building2 },
  { href: "/assistant", label: "Ask AirSense", icon: Bot },
  { href: "/admin", label: "System", icon: Sliders },
];

export function Navbar() {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const [dark, setDark] = useState(false);
  const [demoMode, setDemoMode] = useState(true);

  useEffect(() => {
    apiFetch<{ demo_mode: boolean }>("/health")
      .then((res) => setDemoMode(res.demo_mode))
      .catch(() => {});
  }, []);

  const toggleTheme = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur">
      <div className="max-w-[1600px] mx-auto px-4 h-14 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link href="/" className="flex items-center gap-2 font-bold text-slate-900 dark:text-white">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-sky-600 text-white">
              <Wind className="h-4 w-4" />
            </span>
            <span className="tracking-tight">AirSense India</span>
          </Link>
          {demoMode ? (
            <span
              title="Running with deterministic synthetic demo data (no external API keys needed)"
              className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-200 border border-amber-300 dark:border-amber-700"
            >
              DEMO MODE · Synthetic Data
            </span>
          ) : (
            <span
              title="Streaming real-time air quality and meteorological feeds from Open-Meteo & NASA"
              className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-emerald-100 text-emerald-900 dark:bg-emerald-900/40 dark:text-emerald-200 border border-emerald-300 dark:border-emerald-700"
            >
              LIVE DATA · Real-Time Feed
            </span>
          )}
        </div>

        <nav className="hidden lg:flex items-center gap-1" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
                  active
                    ? "bg-sky-600 text-white"
                    : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          <button
            onClick={toggleTheme}
            aria-label="Toggle light or dark mode"
            className="p-2 rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            {dark ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4 text-slate-700" />}
          </button>

          {user ? (
            <div className="flex items-center gap-2">
              <span className="hidden sm:inline-block text-xs px-2 py-1 rounded bg-slate-100 dark:bg-slate-800 font-medium">
                {user.role.replace("_", " ").toUpperCase()}
              </span>
              <button
                onClick={logout}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign out
              </button>
            </div>
          ) : (
            <Link
              href="/login"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold bg-slate-900 dark:bg-sky-600 text-white hover:opacity-90"
            >
              <LogIn className="h-3.5 w-3.5" />
              Officer / Admin Login
            </Link>
          )}
        </div>
      </div>

      {/* Mobile horizontal nav */}
      <nav className="lg:hidden flex overflow-x-auto gap-1 px-3 py-1.5 border-t border-slate-100 dark:border-slate-800">
        {NAV_ITEMS.map((item) => {
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`whitespace-nowrap px-2.5 py-1 rounded text-xs font-medium ${
                active ? "bg-sky-600 text-white" : "text-slate-600 dark:text-slate-300"
              }`}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>
    </header>
  );
}
