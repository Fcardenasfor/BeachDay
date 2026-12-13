# Tab bars — Apple HIG
Source: https://developer.apple.com/tutorials/data/design/human-interface-guidelines/tab-bars.json (JSON read because the HTML page returned only its title; page: https://developer.apple.com/design/human-interface-guidelines/tab-bars) (retrieved 2026-12-13)
## Key guidance
- "A tab bar lets people navigate between top-level sections of your app."
- "Use a tab bar to support navigation, not to provide actions." Use a toolbar for controls that act on the current view.
- "Make sure the tab bar is visible when people navigate to different sections of your app." Only a modal view may cover it.
- Count: "Use the appropriate number of tabs required to help people navigate your app." "it's generally easier to navigate among fewer tabs." The page gives no iPhone tab count. The only number is "aim for a default list of five or fewer" for user-customized tabs on iPadOS.
- "Avoid overflow tabs." When space runs out, the trailing tab becomes a "More" tab, which makes hidden content harder to reach.
- "Don't disable or hide tab bar buttons, even when their content is unavailable." If a section is empty, explain why.
- "Include tab labels to help with navigation." "Use single words whenever possible."
- Icons: use SF Symbols and "Prefer filled symbols or icons for consistency with the platform."
- Badges: "Reserve badges for critical information."
- iOS: "A tab bar floats above content at the bottom of the screen." A dedicated search tab can sit at the trailing end.
- Complex structures: "consider a sidebar or a tab bar that adapts to a sidebar."
- Customization: let people add frequent items if there are many sections.
## Notes for Beach Day (our translation, not Apple guidance)
- Use tabs only for top-level sections such as Beaches, Deploys, and Settings. Keep the count low, since the page gives no iPhone number.
- Put actions on a beach (approve, deploy) in a toolbar on the screen, not in tabs.
- Keep the tab bar visible on top-level screens. Empty sections should keep their tab and explain why they are empty.

---
How this note was obtained: fetched from Apple's official HIG JSON data endpoint (the HTML page is rendered on the client), retrieved 2026-12-13. Quoted text is verbatim from that endpoint. Where the fetch was partial, the Source line says so.
