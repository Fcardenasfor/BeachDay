---
name: frontend-performance-offline
description: "Front-end performance and offline-data practices for Beach Day: bundle and loading budgets, fast first verdict, caching forecasts, stale-while-revalidate UX and data freshness labels. Use when building screens, fetching forecasts or reviewing performance."
user-invocable: false
---

# Front-end performance and offline data

## Budgets (mobile, mid-range phone, 4G)
- JS ≤ 100 KB gzipped for the beach app (the console is code-split and lazy-loaded). CSS ≤ 30 KB.
- LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1.
- Measure with Lighthouse (performance) and the browser Performance panel on a throttled profile. Report the numbers in hand-offs that touch the UI.

## Loading the verdict fast
- Show the last cached verdict immediately with its age, then refresh in the background (stale-while-revalidate in the UI layer, network-first in the service worker).
- Fetch Forecast and Marine **in parallel** for the selected beach only. Prefetch other beaches only on intent (hover, focus or list scroll stop).
- Use skeletons with fixed dimensions to avoid layout shift. No spinners for over 1 s without text.
- Use `AbortController`: cancel stale requests when the user switches beach. Time out after about 4 s and fall back to the cache.

## Freshness and caching rules
- Refresh at most every 30–60 minutes per beach (respect Open-Meteo limits). Always show "Updated N min ago" and an offline badge when applicable.
- Persist the selected beach and the last results in `localStorage` or IndexedDB (small JSON). Never store console data or session info there.
- Version cached data with the schema version, and discard it on mismatch.

## Rendering
- Avoid heavy chart libraries: draw small inline SVG charts, each with a text-table alternative.
- Lazy-load images and use modern formats (AVIF or WebP with fallback). Give images explicit `width` and `height`.
- Debounce search input. Use virtual lists only if the beach list grows large (it is small for v1).

## Console specifics
- Stream chat text with minimal re-render (append text nodes). Batch DOM updates per animation frame.
- Poll job status with back-off (2 s, 5 s, then 10 s). Stop when the tab is hidden (`visibilitychange`).
