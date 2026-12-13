# Example 1: "Is it a beach day?" flow, from launch to answer (Wren)

What good looks like:
- The answer appears on the first screen.
- Navigation lives in the tab bar, actions live in the content.
- Nothing is in the way at launch: no alert, no forced onboarding.
- Every state has words.

The HIG pages behind each step are in `../docs/` and named in brackets.

## Information architecture
| Tab (navigation only [tab-bars]) | Content |
| --- | --- |
| **Today** | Verdict for the selected beach, best time, reasons, safety line |
| **Week** | 7 rows: day, verdict word + glyph, best time |
| **Beaches** | Searchable list; star a favourite |
| **About** | Data sources, attribution, safety links, install help, Account section (log in or out) |

The Agent Console isn't a tab. It is a separate URL (`/console`), gated by Supabase Auth plus the `super_admin` role and checked in every function (D6). The forecast tabs never need an account. Auth flows and copy: `design/ux/auth-flows.md`.

## Flow
1. **Launch.** Show the last beach, with cached data if present, and its age ("Updated 40 min ago"). Never show an alert at launch [alerts: "Avoid showing an alert when your app starts"]. With no cache, show a skeleton and "Loading forecast…" [loading: show something as soon as possible].
2. **First visit only.** There's no onboarding carousel. Open on South Beach with a one-line tip under the header: "Pick your beach" → opens Beaches. The tip dismisses itself after the first pick [onboarding: optional, contextual].
3. **Pick a beach.** The Beaches list is in a sheet at medium detent, with a search field at the top. Tapping a row selects it and closes the sheet. One sheet at a time [sheets]. Rows are at least 44 pt tall [buttons/accessibility].
4. **Answer.** The verdict word comes first in reading order, then best time, then reasons, then the safety line [layout: order by importance].
5. **Week.** Tapping a day row opens that day's detail. The back button says "Week" [layout/toolbars: titles under 15 characters].
6. **Offline.** Keep the content and add "Offline — showing forecast from 9:40 am". Don't replace the screen with an error.
7. **Install hint.** Show it only after the second visit, as a dismissible row in About and on Today: "Add Beach Day to your Home Screen". Never as a modal [alerts: don't use alerts merely to inform].

## Copy, screen by screen
| Element | Copy |
| --- | --- |
| Header title | South Beach |
| Verdict | Good |
| Best time | Best time 1 pm – 4 pm |
| Reasons | Breezy: wind 20 mph · Surf roughness: waves about 4 ft · Water 78 °F |
| Safety | Forecast guidance only. Check lifeguard flags and the NWS Surf Zone Forecast before swimming. |
| Search placeholder | Search beaches |
| Empty search | No beaches match "xyz". |
| Error, no cache | Can't load the forecast. Check your connection, then try again. · **Try Again** |

## Accessibility checks for this flow
- The VoiceOver order matches the visual order. The verdict is announced once as a status.
- At 200% text, rows wrap and nothing truncates the verdict word [accessibility: 200%].
- Every state is described in words, not only colour or motion.
