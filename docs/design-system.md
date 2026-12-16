# AirSense India — Design System (`institutional-classic`)

## 1. Aesthetic Philosophy
**Modern Classic Institutional**: Calm, authoritative, and information-first—modeled after public-sector data desks (GOV.UK, The Economist Data Desk, Bloomberg). Restraint over decoration. Data carries the color; chrome stays quiet.

---

## 2. Color Tokens (CSS Variables)

| Token | Light Mode ("Paper") | Dark Mode ("Ink Charcoal") | Usage |
|---|---|---|---|
| `--bg-canvas` | `#FAF8F4` | `#0F141B` | Primary page background |
| `--bg-surface` | `#FFFFFF` | `#161D27` | Panels, tables, drawers |
| `--bg-subtle` | `#F2EFE9` | `#1E2734` | Table headers, zebra rows, code/filter wells |
| `--text-primary` | `#14213D` | `#E8EDF4` | Primary headings, body text, primary actions |
| `--text-secondary` | `#4A5568` | `#9AA5B4` | Subtitles, metadata, axis labels |
| `--text-muted` | `#717986` | `#6E7A8A` | Footnotes, timestamps, dividers |
| `--border-hairline` | `#DFDBD2` | `#283342` | 1px structural rules & table dividers |
| `--accent-primary` | `#0F5C6E` | `#38A3B8` | Deep institutional teal (links, active tabs, primary focus) |
| `--accent-alert` | `#B83A2D` | `#E06C5E` | Muted vermilion (critical actions, errors) |

### Official CPCB AQI Palette (Strictly for Data, WCAG AA Verified)
| Category | Range | Background | Foreground Text (AA ≥ 4.5:1) |
|---|---|---|---|
| Good | 0–50 | `#0F7B42` | `#FFFFFF` |
| Satisfactory | 51–100 | `#65A30D` | `#0F172A` |
| Moderate | 101–200 | `#D99B00` | `#0F172A` |
| Poor | 201–300 | `#D95F02` | `#FFFFFF` |
| Very Poor | 301–400 | `#B91C1C` | `#FFFFFF` |
| Severe | 401–500 | `#7F1D1D` | `#FFFFFF` |

---

## 3. Typography
- **Display / Headings (`--font-serif`)**: `Source Serif 4`, Georgia, serif — used for page titles, ward names, and editorial AQI statements.
- **UI / Body (`--font-sans`)**: `IBM Plex Sans`, system-ui, sans-serif — crisp, legible at dense table sizes.
- **Numerics / Code (`--font-mono`)**: `IBM Plex Mono`, monospace + `font-variant-numeric: tabular-nums` — used on all AQI readings, coordinates, timestamps, and table columns.
- **Type Scale**: `12px` (overline/footnote) · `14px` (body/table) · `16px` (section lead) · `20px` (panel heading) · `28px` (page title) · `40px` (editorial AQI display).

---

## 4. Shape, Spacing & Motion
- **Radii**: `2px`–`4px` (`--radius-sm: 2px`, `--radius-md: 4px`). No `rounded-2xl` or `rounded-full` pills on UI controls.
- **Elevation**: 1px hairline borders (`1px solid var(--border-hairline)`) and top section rules. Shadows (`0 4px 16px rgba(20,33,61,0.08)`) reserved strictly for popovers, drawers, and map tooltips.
- **Spacing**: Strict `4px` / `8px` grid.
- **Motion**: `150ms ease-out` for hover, tab switches, and drawers; respects `prefers-reduced-motion: reduce`.
- **Icons**: `lucide-react` at uniform `strokeWidth={1.5}` — functional only, zero decorative icons or emoji.
