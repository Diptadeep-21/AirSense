function resolveApiBase(): string {
  const envUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1";
  if (typeof window !== "undefined") {
    const host = window.location.hostname;
    if (
      host.endsWith("onrender.com") &&
      (envUrl.includes("localhost") || envUrl.includes("airsense-backend.onrender.com"))
    ) {
      return "https://airsense-backend-qogj.onrender.com/api/v1";
    }
  }
  return envUrl;
}

export const API_BASE = resolveApiBase();

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token =
    typeof window !== "undefined" ? localStorage.getItem("airsense_token") : null;

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const base = resolveApiBase();
  const res = await fetch(`${base}${path}`, {
    ...options,
    headers,
    cache: "no-store",
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(errText || `Request failed (${res.status})`);
  }
  return res.json() as Promise<T>;
}

export function getExportUrl(path: string): string {
  return `${resolveApiBase()}${path}`;
}
