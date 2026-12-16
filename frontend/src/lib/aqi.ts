export interface AqiStyle {
  label: string;
  hex: string;
  textHex: string;
}

/**
 * Official India CPCB AQI categories with WCAG AA contrast-verified foregrounds.
 * Used strictly for data encoding, never for decorative chrome.
 */
export function getCpcbAqiStyle(aqi: number): AqiStyle {
  if (aqi <= 50) return { label: "Good", hex: "#0F7B42", textHex: "#FFFFFF" };
  if (aqi <= 100) return { label: "Satisfactory", hex: "#65A30D", textHex: "#0F172A" };
  if (aqi <= 200) return { label: "Moderate", hex: "#D99B00", textHex: "#0F172A" };
  if (aqi <= 300) return { label: "Poor", hex: "#D95F02", textHex: "#FFFFFF" };
  if (aqi <= 400) return { label: "Very Poor", hex: "#B91C1C", textHex: "#FFFFFF" };
  return { label: "Severe", hex: "#7F1D1D", textHex: "#FFFFFF" };
}

export const SUPPORTED_LANGUAGES: Record<string, string> = {
  en: "English",
  hi: "हिन्दी",
  bn: "বাংলা",
  ta: "தமிழ்",
  kn: "ಕನ್ನಡ",
  mr: "मराठी",
};

export function formatIndianNumber(n: number | string | null | undefined): string {
  if (n === null || n === undefined || n === "") return "—";
  const num = Number(n);
  if (Number.isNaN(num)) return "—";
  return num.toLocaleString("en-IN");
}

export function formatIstTimestamp(iso: string | null | undefined): string {
  if (!iso) return "Timestamp unavailable";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "Timestamp unavailable";
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(d);
  const get = (type: string) => parts.find((p) => p.type === type)?.value || "";
  return `${get("day")} ${get("month")} ${get("year")}, ${get("hour")}:${get("minute")} IST`;
}

export function formatDataOrigin(origin: string | null | undefined): string {
  if (origin === "live") return "Live telemetry";
  if (origin === "cached") return "Cached telemetry";
  return "Simulated baseline";
}
