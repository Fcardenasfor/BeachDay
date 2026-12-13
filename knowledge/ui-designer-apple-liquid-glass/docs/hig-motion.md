# Motion — Apple HIG
Source: https://developer.apple.com/tutorials/data/design/human-interface-guidelines/motion.json (retrieved 2026-12-13; HTML page returned title only). Full read, verbatim. Reduce Motion wording is on the Accessibility page, not this one.
## Key guidance
- "Add motion purposefully, supporting the experience without overshadowing it." "Don't add motion for the sake of adding motion."
- "Make motion optional." Don't use motion "as the only way to communicate important information"; supplement it with haptics and audio.
- "Aim for brevity and precision in feedback animations."
- "In apps, generally avoid adding motion to UI interactions that occur frequently."
- "Let people cancel motion." Don't make people "wait for an animation to complete before they can do anything."
- "Strive for realistic feedback motion that follows people's gestures and expectations."
- Liquid Glass motion responds to touch "with greater emphasis" and is "more subdued" with a trackpad.
- Reduce Motion (Accessibility page): "When this setting is active, ensure your app or game responds by reducing automatic and repetitive animations, including zooming, scaling, and peripheral motion."
- Reduce Motion practices listed there: "Tightening animation springs to reduce bounce effects"; "Replacing transitions in x-, y-, and z-axes with fades to avoid motion"; "Avoiding animating depth changes in z-axis layers"; "Avoiding animating into and out of blurs."
- visionOS only: avoid sustained oscillation "around 0.2 Hz."
- No durations or easing values are given on this page.
## Notes for Beach Day (our translation, not Apple guidance)
- Wrap motion in `@media (prefers-reduced-motion: reduce)`. Replace slides and scales with opacity fades, remove spring bounce, and drop blur transitions.
- Animate only verdict changes and sheet open/close. Don't animate every card tap or scroll-linked item.
- Keep transitions short and interruptible. Never hold content behind an animation finishing.

---
How this note was obtained: fetched from Apple's official HIG JSON data endpoint (the HTML page is rendered on the client), retrieved 2026-12-13. Quoted text is verbatim from that endpoint. Where the fetch was partial, the Source line says so.
