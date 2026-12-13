---
name: liquid-glass-design-tokens
description: "Beach Day's Apple Liquid Glass-style visual language and how it becomes CSS design tokens: translucent materials with solid fallbacks, layering, colour, type scale, verdict styling, motion and dark mode, all while keeping contrast. Use when designing visuals or implementing styles and tokens."
user-invocable: false
---

# Liquid Glass visual language and design tokens

Beach Day borrows Apple's Liquid Glass *style*: translucent, light-refracting layers over content. It uses its own brand assets and doesn't copy Apple's icons or trademarks.

## Materials
- **Glass surfaces** float above content: navigation bars, toolbars, sheets and the verdict card.
  CSS: `background: color-mix(in oklab, var(--surface) 60%, transparent); backdrop-filter: blur(20px) saturate(160%); border: 1px solid var(--glass-edge); box-shadow: var(--elev-2);`
- **Always provide a fallback:**
  - Without `backdrop-filter` support, or when `prefers-reduced-transparency: reduce` or `prefers-contrast: more` is set, use an opaque `--surface`.
  - Use `@supports (backdrop-filter: blur(1px))` for the glass styling.
- **Legibility first:** text on glass must meet **4.5:1** (3:1 for large text and UI parts) against the **worst-case** background behind it. Add a tint or scrim layer when content behind the glass is busy. Test with bright sand photos and dark night skies.
- Keep glass to the chrome and key cards. Body content sits on solid surfaces.

## Token set (`src/styles/tokens.css`, owned by `frontend-engineer` from Sable's spec)
- Colour (light and dark): `--bg`, `--surface`, `--surface-2`, `--text`, `--text-2`, `--accent`, `--glass-edge`, `--focus-ring`.
- Verdict colours: `--verdict-great`, `--verdict-good`, `--verdict-fair`, `--verdict-poor`, `--verdict-no`. Each verdict **also** has an icon and a text label. Colour is never the only signal.
- Type scale in `rem`: `--font-xs` … `--font-3xl`, with `--font-display` for the verdict.
- Spacing on a 4 px base (`--space-1` … `--space-8`), radii (`--radius-s`, `--radius-m`, `--radius-l`, `--radius-pill`) and elevation (`--elev-1..3`).
- Motion: `--dur-fast: 120ms`, `--dur-base: 220ms`, `--ease-standard`. Under `prefers-reduced-motion: reduce`, durations drop to near 0, and there's no parallax and no animated waves.

## Iconography and imagery
- A simple, consistent line or filled icon set (sun, cloud, rain, storm, wind, wave, thermometer, UV, drop). Each meaningful icon has a text alternative, and decorative ones have `aria-hidden="true"`.
- App icon: legible at 48 px and maskable for Android (safe zone in the centre 80%). Provide a 180 px apple-touch-icon.

## Deliverables (Sable)
`design/ui/` holds the tokens spec (a table of name, light value, dark value and contrast ratio), component specs (verdict card, day row, hourly chart with its text-table alternative, beach list item, install card, console agent card, chat bubble, diff view, approve sheet) and the icon and splash concepts.
