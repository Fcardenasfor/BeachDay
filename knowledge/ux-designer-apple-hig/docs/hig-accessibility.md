# Accessibility — Apple HIG
Source: https://developer.apple.com/tutorials/data/design/human-interface-guidelines/accessibility.json (JSON read because the HTML page returned only its title; page: https://developer.apple.com/design/human-interface-guidelines/accessibility) (retrieved 2026-12-13)
## Key guidance
- An accessible interface is "Intuitive." "Perceivable." "Adaptable." (page's own terms)
- Text size: "give people the option to enlarge text by at least 200 percent (or 140 percent in watchOS apps)." Support it through Dynamic Type or custom UI.
- Type table, Default size / Minimum size: iOS, iPadOS "17 pt" / "11 pt"; macOS "13 pt" / "10 pt"; visionOS "17 pt" / "12 pt"; watchOS "16 pt" / "12 pt"; tvOS "29 pt" / "23 pt".
- Contrast: "Strive to meet color contrast minimum standards." Text up to 17 pt needs 4.5:1; 18 pt text and bold text need 3:1 (WCAG AA values). Check light and dark appearances.
- "Prefer system-defined colors." "Convey information with more than color alone."
- VoiceOver: "Describe your app's interface and content for VoiceOver." The page links to a separate VoiceOver page, and labeling detail is not on this page.
- Hit targets: "Offer sufficiently sized controls." iOS, iPadOS default control size "44x44 pt"; minimum "28x28 pt".
- Spacing: "Consider spacing between controls as important as size." Add about "12 points of padding" around elements with a bezel and "about 24 points of padding" around elements without one.
- Gestures: "Support simple gestures for common interactions." "Offer alternatives to gestures" (for example, a button alongside a swipe).
- Voice Control: "label interface elements appropriately." Full Keyboard Access: "Avoid overriding system-defined keyboard shortcuts."
- Reduce Motion: "When this setting is active, ensure your app or game responds by reducing automatic and repetitive animations." Replace x, y, and z transitions with fades; avoid animating into and out of blurs.
- Cognitive: "Keep actions simple and intuitive." "Minimize use of time-boxed interface elements." "Prefer dismissing views with an explicit action."
- Audio and video: "Let people control audio and video playback."
- Assistive Access: "Always ask for confirmation twice whenever people perform an action that's difficult to recover from."
- Clear language: this page has no separate clear-language rules. See the Writing page ("Be clear.", "Write for everyone.").
- Note: some tool output summaries said the hit-target numbers were absent. The verbatim JSON text contains them.
## Notes for Beach Day (our translation, not Apple guidance)
- Give pick and approve controls a "44x44 pt" default size, never below "28x28 pt". Pad non-bezel targets by about 24 pt.
- Do not rely on color alone for beach status (for example green/red). Add an icon or text, and keep text contrast at least 4.5:1.
- Avoid auto-dismissing status toasts. Give an explicit dismiss, and respect Reduce Motion for map and beach transitions.

---
How this note was obtained: fetched from Apple's official HIG JSON data endpoint (the HTML page is rendered on the client), retrieved 2026-12-13. Quoted text is verbatim from that endpoint. Where the fetch was partial, the Source line says so.
