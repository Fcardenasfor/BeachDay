# Example 3: verdict card component spec (Sable)

What good looks like:
- Every value refers to a token in `01-design-tokens.json`.
- Glass sits on the controls layer only (HIG Materials: "Don't use Liquid Glass in the content layer").
- Every state has a solid fallback.
- The verdict never relies on colour (HIG Color, Accessibility).

## Anatomy (top to bottom)
| Part | Token(s) | Notes |
| --- | --- | --- |
| Day label "Today · Sun 13 Dec" | `type.caption`, `label.secondary` | 13 px, weight 500. Never below 11 px (HIG minimum). |
| Verdict row: glyph + word | `type.verdict`, `verdict.*` | 28 px bold, so 3:1 applies (HIG: bold text ≥ 3:1). The glyph shape differs per verdict: ✓ circle Great/Good, ◐ Fair, ✕ Poor, ⚡ No. |
| Best time | `type.body`, `label.primary` | "Best time 1 pm – 4 pm" |
| Reasons (≤ 3) | `type.body`, `label.secondary` | Plain words with units. |
| Safety line + NWS link | `type.caption`, `label.secondary`, `accent` | Always present. |

## Surface
- The card is **content**, so it uses `surface.elevated` (solid), not glass.
- The **sticky header** with the beach picker and the **bottom tab bar** use `surface.glass` with `glass.blur` and `glass.saturate`. Over the hero photo, add `glass.scrimOverBrightMedia` (35% black), as HIG Materials says for clear glass over bright content.
- Glass fallbacks:
  - Under `prefers-reduced-transparency: reduce`, or when `backdrop-filter` is unsupported, use `surface.elevated`.
  - Under `prefers-contrast: more`, use the `*IncreasedContrast` palette.

## States
| State | Visual | Text |
| --- | --- | --- |
| Loaded | as above | — |
| Loading (first visit) | skeleton bars in `surface.base`; no shimmer under Reduce Motion | "Loading forecast…" (status) |
| Stale or offline | card unchanged + a pill in `label.secondary` | "Updated 3 h ago — offline" |
| Marine data missing | the wave reason is replaced | "Surf data unavailable" |
| Error, no cache | card with an icon and a retry button (44×44 minimum) | "Can't load the forecast. Check your connection." · **Try Again** |

## Motion
- When the verdict changes (beach switch), cross-fade over `motion.fast`. No scale or slide. HIG Motion says to avoid motion on frequent interactions.
- Under Reduce Motion, use a fade only. Never animate blur (HIG Accessibility list).

## Dark mode
- Same layout. Use the dark palette, `surface.base` behind and `surface.elevated` for the card (HIG base and elevated).
- `02-check-contrast.ts` proves every pair, including glass over a white photo.

## Hand-off to frontend-engineer
Tokens become CSS custom properties: `--color-surface-glass` and so on, switched by `prefers-color-scheme` and `prefers-contrast`. A reference implementation of the card is in `knowledge/frontend-engineer/examples/01-verdict-card.html`.
