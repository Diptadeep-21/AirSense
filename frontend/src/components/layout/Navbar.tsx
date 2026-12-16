"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut, Moon, Sun } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { apiFetch } from "@/lib/api";

const NAV_ITEMS = [
  { href: "/", label: "Map" },
  { href: "/forecast", label: "Forecasts" },
  { href: "/enforcement", label: "Enforcement" },
  { href: "/citizen", label: "Citizen Advisory" },
  { href: "/compare", label: "Multi-City" },
  { href: "/assistant", label: "Ask AirSense" },
  { href: "/admin", label: "System" },
];

export function Navbar() {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const [dark, setDark] = useState(false);
  const [demoMode, setDemoMode] = useState<boolean | null>(null);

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
    <header className="sticky top-0 z-40 border-b border-hairline bg-surface">
      <div className="max-w-[1600px] mx-auto px-4 lg:px-6 h-12 flex items-center justify-between gap-4">
        <div className="flex items-center gap-4 shrink-0">
          <Link href="/" className="flex items-baseline gap-2 text-ink hover:opacity-80 transition-opacity">
            <span className="font-serif text-lg font-bold tracking-tight">AirSense India</span>
            <span className="hidden xl:inline text-[11px] font-mono uppercase tracking-wider text-ink-muted">
              CPCB Intelligence
            </span>
          </Link>

          {demoMode !== null && (
            <span className="hidden md:inline-flex items-center gap-1.5 text-[11px] font-mono text-ink-secondary border-l border-hairline pl-3">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  demoMode ? "bg-amber-600" : "bg-emerald-700"
                }`}
              />
              {demoMode ? "Simulated baseline" : "Live feed"}
            </span>
          )}
        </div>

        <nav className="hidden lg:flex items-center gap-5 h-full" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`h-full inline-flex items-center text-[13px] whitespace-nowrap border-b-2 transition-colors duration-150 ${
                  active
                    ? "border-accent text-ink font-semibold"
                    : "border-transparent text-ink-secondary hover:text-ink"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            onClick={toggleTheme}
            aria-label="Toggle color theme"
            className="p-1.5 rounded border border-hairline text-ink-secondary hover:text-ink hover:bg-subtle transition-colors duration-150"
          >
            {dark ? <Sun className="h-3.5 w-3.5" strokeWidth={1.5} /> : <Moon className="h-3.5 w-3.5" strokeWidth={1.5} />}
          </button>

          {user ? (
            <div className="flex items-center gap-2 border-l border-hairline pl-2.5">
              <span className="hidden sm:inline-block text-[11px] font-mono uppercase tracking-wide text-ink-secondary">
                {user.role.replace("_", " ")}
              </span>
              <button
                onClick={logout}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-medium border border-hairline text-ink hover:bg-subtle transition-colors duration-150"
              >
                <LogOut className="h-3 w-3" strokeWidth={1.5} />
                Sign out
              </button>
            </div>
          ) : (
            <Link
              href="/login"
              className="px-3 py-1 rounded text-xs font-medium bg-ink text-canvas hover:opacity-90 transition-opacity whitespace-nowrap"
            >
              Sign in
            </Link>
          )}
        </div>
      </div>

      {/* Mobile / Tablet compact horizontal nav */}
      <nav
        className="lg:hidden flex overflow-x-auto gap-4 px-4 py-1.5 border-t border-hairline bg-canvas"
        aria-label="Mobile navigation"
      >
        {NAV_ITEMS.map((item) => {
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`whitespace-nowrap text-xs py-0.5 border-b-2 ${
                active ? "border-accent text-ink font-semibold" : "border-transparent text-ink-secondary"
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
