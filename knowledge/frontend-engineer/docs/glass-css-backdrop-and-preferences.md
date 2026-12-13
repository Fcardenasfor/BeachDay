# Glass effects in CSS: `backdrop-filter`, reduced transparency, reduced motion

Sources (retrieved 2026-12-13 from the official mdn/content repo):
- https://developer.mozilla.org/en-US/docs/Web/CSS/backdrop-filter
- https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-reduced-transparency
- https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-reduced-motion

## `backdrop-filter`
- "lets you apply graphical effects such as blurring or color shifting to the area behind an element. Because it applies to everything *behind* the element, to see the effect the element or its background needs to be transparent or partially transparent."
- Typical value: `backdrop-filter: blur(10px)`. It accepts the same filter functions as `filter` (blur, brightness, contrast, saturate, …) or `none`.
- **Rule:** the text contrast on a glass surface must hold with the *worst-case* backdrop. Give glass a tinted, mostly opaque background colour. Never rely on blur for legibility.

## `prefers-reduced-transparency` (experimental)
- Detects "if a user has enabled a setting on their device to reduce the transparent or translucent layer effects". "Switching on such a setting can help improve contrast and readability".
- On iOS the setting is Settings > Accessibility > Display & Text Size > Reduce Transparency. On macOS it is System Settings > Accessibility > Display > Reduce transparency.
- It is marked **experimental**, so browsers without support never match it. The solid fallback must also apply under `@supports not (backdrop-filter: blur(1px))`.

## `prefers-reduced-motion`
- Detects "if a user has enabled a setting on their device to minimize the amount of non-essential motion". "Animations such as scaling or panning large objects can be vestibular motion triggers."
- `@media (prefers-reduced-motion)` is equivalent to `@media (prefers-reduced-motion: reduce)`.
- On iOS it's Settings > Accessibility > Motion. On Android 9+ it's Settings > Accessibility > Remove animations.

## Beach Day pattern
```css
.glass {
  background: rgb(255 255 255 / 0.72);          /* the contrast is computed on this colour */
  -webkit-backdrop-filter: blur(20px) saturate(1.4);
  backdrop-filter: blur(20px) saturate(1.4);
}
@supports not (backdrop-filter: blur(1px)) { .glass { background: var(--surface-solid); } }
@media (prefers-reduced-transparency: reduce) { .glass { background: var(--surface-solid); backdrop-filter: none; } }
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { animation-duration: 0.01ms !important; animation-iteration-count: 1 !important; transition-duration: 0.01ms !important; scroll-behavior: auto !important; }
}
```
