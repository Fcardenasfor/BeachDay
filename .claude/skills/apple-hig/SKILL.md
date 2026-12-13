---
name: apple-hig
description: "Apple Human Interface Guidelines applied to Beach Day: navigation, layout, touch targets, typography, controls, feedback, writing style and platform conventions for an installed web app. Use when designing or reviewing flows, screens, components or UI copy."
user-invocable: false
---

# Apple Human Interface Guidelines for Beach Day

Beach Day is a web app, so follow HIG principles with web-native, accessible HTML. Don't fake native controls in ways that break assistive technology.

## Principles
- **Clarity:** one primary question per screen ("Is today a good beach day at <beach>?"). The verdict comes first, details second.
- **Deference:** content (the verdict, the conditions) is the hero. Chrome, glass and decoration support it.
- **Depth:** use layering and motion to show hierarchy and transitions, never just for decoration.

## Navigation and structure
- Flat hierarchy: **Beaches** (list and search) → **Beach detail** (today, best time, 7 days) → **Day detail** (hourly). Settings and About sit in a toolbar or tab.
- Use a tab bar only if there are 2–5 top-level sections. Otherwise use a navigation bar with a back control. Keep the back label meaningful.
- Remember the last selected beach and open straight to it.
- The console lives at its own route (`/console`), separate from the public app's navigation.

## Layout
- Respect safe areas. Single column on phones. Use readable line lengths on larger screens.
- Touch targets ≥ 44×44 pt, with spacing between adjacent targets.
- Use system-like font stacks (`-apple-system, BlinkMacSystemFont, "SF Pro Text", system-ui, sans-serif`) and support Dynamic Type through `rem` and relative sizing.

## Controls and feedback
- Use standard controls: buttons, lists, segmented controls (for example Today / 7 days) and sheets for secondary content.
- Destructive or consequential actions need confirmation. The console's **Approve** opens a sheet or alert that states exactly what happens ("Commit 3 files to main and deploy").
- Show progress for anything over about 1 s (skeletons for forecasts, a streaming indicator for chat). Never leave the user guessing.
- Use pull to refresh or a refresh button. Show "Updated N min ago".

## Writing style
- Plain, friendly and brief. Use sentence case for labels and buttons. Start buttons with a verb ("Approve and deploy", "Pick a beach").
- Avoid jargon (write "Waves 2–3 ft", not "Hs 0.8 m"). Write out units for screen readers where helpful.
- Error messages say what happened and what to do next.

## Dark mode and accessibility
Support light and dark appearance (`prefers-color-scheme`), Reduce Motion (`prefers-reduced-motion`), Increase Contrast (`prefers-contrast`) and Reduce Transparency. With reduced transparency, glass becomes solid. See the `accessibility-wcag22` skill.
