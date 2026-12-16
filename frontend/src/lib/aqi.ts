export interface AqiStyle {
  label: string;
  bg: string;
  text: string;
  hex: string;
}

export function getCpcbAqiStyle(aqi: number): AqiStyle {
  if (aqi <= 50) return { label: "Good", bg: "bg-emerald-600", text: "text-white", hex: "#00B050" };
  if (aqi <= 100) return { label: "Satisfactory", bg: "bg-lime-500", text: "text-slate-950", hex: "#92D050" };
  if (aqi <= 200) return { label: "Moderate", bg: "bg-yellow-400", text: "text-slate-950", hex: "#FFFF00" };
  if (aqi <= 300) return { label: "Poor", bg: "bg-orange-500", text: "text-white", hex: "#FF9900" };
  if (aqi <= 400) return { label: "Very Poor", bg: "bg-red-600", text: "text-white", hex: "#FF0000" };
  return { label: "Severe", bg: "bg-red-900", text: "text-white", hex: "#990000" };
}

export const SUPPORTED_LANGUAGES: Record<string, string> = {
  en: "English",
  hi: "हिन्दी",
  bn: "বাংলা",
  ta: "தமிழ்",
  kn: "ಕನ್ನಡ",
  mr: "मराठी",
};
