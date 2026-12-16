"use client";

import React, { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { resolveApiBase } from "@/lib/api";

const EXTRA_WAKEUP_URLS = ["https://aerovariance-api.onrender.com/"];

export function BackendWakeup() {
  const [waking, setWaking] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const apiBase = resolveApiBase();

    // Fire-and-forget wake-up pings to companion services
    EXTRA_WAKEUP_URLS.forEach((url) => {
      fetch(url, { mode: "no-cors", cache: "no-store" }).catch(() => {});
    });

    const wakeBackend = async () => {
      const slowTimer = setTimeout(() => {
        if (!cancelled) setWaking(true);
      }, 1500);

      for (let attempt = 0; attempt < 12; attempt++) {
        if (cancelled) break;
        try {
          const res = await fetch(`${apiBase}/health`, { cache: "no-store" });
          if (res.ok) {
            clearTimeout(slowTimer);
            if (!cancelled) {
              setWaking(false);
              window.dispatchEvent(new Event("airsense:backend-awake"));
            }
            return;
          }
        } catch {
          // Backend still waking up on Render cold start
        }
        await new Promise((r) => setTimeout(r, 3000));
      }
      clearTimeout(slowTimer);
      if (!cancelled) setWaking(false);
    };

    wakeBackend();
    return () => {
      cancelled = true;
    };
  }, []);

  if (!waking) return null;

  return (
    <div
      role="status"
      className="bg-sky-600 text-white text-xs font-medium px-4 py-2 flex items-center justify-center gap-2"
    >
      <Loader2 className="h-3.5 w-3.5 animate-spin" />
      Waking up AirSense backend & API services (Render cold start, ~20–30s)... Data will load automatically.
    </div>
  );
}
