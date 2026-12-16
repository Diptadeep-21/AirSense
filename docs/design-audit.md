# AirSense India — Pre-Redesign Visual & UX Audit

**Audit Date**: 16 Dec 2026  
**Target**: `https://airsense-frontend-e90i.onrender.com` (1280×800 desktop viewport)  
**Benchmark**: Modern classic institutional data desk (The Economist Data Desk, Bloomberg Terminal, Stripe Dashboard, GOV.UK).

---

## 1. Global "AI-Generated Tells" Found
1. **Default Tailwind / SaaS Look**: Cool `bg-slate-50` canvas, `#ffffff` `rounded-xl`/`rounded-2xl` cards everywhere, default `bg-sky-600` primary buttons, and generic sans-serif typography with no editorial hierarchy.
2. **Header Crowding & Wrapping**: At `1280px`, the 7 navigation items (`Live Map`, `Forecast & Models`, `Enforcement`, `Citizen Advisory`, `Multi-City`, `Ask AirSense`, `System`), status pill (`LIVE DATA · Real-Time Feed`), and `Officer / Admin Login` wrap onto two lines inside the top bar.
3. **Boxitis & Uniform Radii**: Every filter bar, layer toggle, KPI metric, and panel is wrapped in identical `rounded-xl` bordered white boxes with `shadow-sm` instead of using 1px hairline rules, alignment, and intentional whitespace.
4. **Badge & Pill Overload**: Rounded-full pills are overused for status, layer toggles, confidence scores, and demo-login presets.
5. **Noisy Basemap**: Standard OpenStreetMap raster tiles have saturated road/park colors that compete with CPCB AQI ward overlays and station markers.
6. **Numeric & Date Inconsistency**: Numbers lack `tabular-nums` alignment; population uses Western grouping (`185,000` instead of Indian `1,85,000`); timestamps lack `DD MMM YYYY, HH:MM IST` formatting; raw internal strings like `synthetic_demo` and `template_fallback` are exposed directly in the UI.
7. **Centered Login Gates**: `/enforcement`, `/compare`, `/assistant`, `/admin`, and `/login` use centered SaaS-style cards with decorative icons and rainbow-tinted demo buttons.

---

## 2. Screen-by-Screen Findings
- **`/` (Map Dashboard & Ward Panel)**:
  - Two stacked rounded white bars above the map (`City/Time/Export` + `Layers`) eat vertical space before the map even starts.
  - Ward panel mixes attribution, forecast, and advisory in one long scroll without tabbed progressive disclosure.
- **`/forecast` (Forecast & Model Performance)**:
  - 4 identical KPI cards with green sub-labels; legend at bottom of chart instead of direct/clean series labeling; Horizon table lacks right-aligned tabular numerals.
- **`/enforcement` (Enforcement Queue)**:
  - Unauthenticated view shows a centered icon-in-card gate; authenticated queue uses stacked `rounded-xl` cards instead of a dense, scannable case-management table with a detail drawer.
- **`/citizen` (Citizen View)**:
  - **Critical Visual Defect**: The main advisory header (`Ward Air Quality`, `Anand Vihar`, `218 Poor`) rendered white text on a blank white background because dynamic Tailwind classes (`bg-orange-500`) were not reliably applied.
  - 3-column selector box + 3-column tinted channel simulator (`SMS` blue, `WhatsApp` green, `IVR` indigo) feels templated rather than editorial and mobile-first.
- **`/compare` (Multi-City Dashboard)**:
  - Centered login gate; uniform single-chart + stacked list layout instead of small-multiples, ranked table, and annotated intervention analysis.
- **`/login` (Login)**:
  - Centered card with color-tinted demo pills wrapping across two lines.
