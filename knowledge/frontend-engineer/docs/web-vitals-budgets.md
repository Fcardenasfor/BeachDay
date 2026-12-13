# Core Web Vitals targets

Source: https://web.dev/articles/vitals (web.dev, updated 2023-05-10; retrieved 2026-12-13 from the GoogleChrome/web.dev repo).

- **LCP** (loading): "LCP should occur within **2.5 seconds** of when the page first starts loading."
- **CLS** (visual stability): "pages should maintain a CLS of **0.1** or less."
- **Interactivity:** the retrieved copy still lists FID (≤ 100 ms) and announces that "Interaction to Next Paint (INP) ... [will] replace FID as a Core Web Vital in March 2024." INP is now the Core Web Vital. Its "good" threshold (≤ 200 ms) is on https://web.dev/articles/inp, which wasn't retrieved in this pass; verify it there.
- "a good threshold to measure is the **75th percentile** of page loads, segmented across mobile and desktop devices."

## Beach Day budgets (from docs/03 and docs/05)
- First verdict visible within 2.5 s at p75 on a mid-range phone over 4G. Show cached data immediately when present.
- Reserve space for the verdict card and the 7-day list (fixed min-heights) so they don't shift when data arrives: CLS ≤ 0.1.
- Keep the main bundle small. No chart library in v1.
