export function resolveApiBase(): string {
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
  let lastError: Error | null = null;

  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const res = await fetch(`${base}${path}`, {
        ...options,
        headers,
        cache: "no-store",
      });

      if (res.status === 502 || res.status === 503 || res.status === 504) {
        await new Promise((r) => setTimeout(r, 3000));
        continue;
      }

      if (!res.ok) {
        const errText = await res.text();
        throw new Error(errText || `Request failed (${res.status})`);
      }
      return (await res.json()) as T;
    } catch (err: any) {
      lastError = err;
      if (attempt < 3) {
        await new Promise((r) => setTimeout(r, 2500));
        continue;
      }
    }
  }
  throw lastError || new Error("Backend request failed");
}

export function getExportUrl(path: string): string {
  return `${resolveApiBase()}${path}`;
}
