// Example 3: decide which install UI to show, as a pure function you can unit-test,
// following MDN (prefer <install>/Navigator.install(), beforeinstallprompt as fallback) and
// web.dev (iOS has no prompt API: show Share -> Add to Home Screen instructions).
// Run: node --experimental-strip-types 03-install-ui-decision.ts
import assert from "node:assert/strict";

export interface Env {
  standalone: boolean;              // matchMedia('(display-mode: standalone)').matches || navigator.standalone === true
  hasInstallElement: boolean;       // 'HTMLInstallElement' in window
  hasNavigatorInstall: boolean;     // 'install' in navigator
  deferredPrompt: boolean;          // a beforeinstallprompt event was captured and not used yet
  isIOS: boolean;                   // feature-based where possible; UA is a last resort
  dismissedAt: number | null;       // when the user closed our hint (localStorage)
  now: number;
}
export type InstallUi = "none" | "install-element" | "navigator-install" | "deferred-prompt" | "ios-instructions";

const SNOOZE_MS = 14 * 24 * 3600 * 1000; // don't nag: hide a dismissed hint for two weeks

export function installUi(e: Env): InstallUi {
  if (e.standalone) return "none"; // already installed and running as an app
  if (e.dismissedAt !== null && e.now - e.dismissedAt < SNOOZE_MS) return "none";
  if (e.hasInstallElement) return "install-element";
  if (e.hasNavigatorInstall) return "navigator-install";
  if (e.deferredPrompt) return "deferred-prompt"; // prompt() may be called once
  if (e.isIOS) return "ios-instructions";
  return "none"; // e.g. Firefox desktop: no manifest install; don't show a dead button
}

export const IOS_HINT = "Install Beach Day: tap Share, then Add to Home Screen.";

const base: Env = { standalone: false, hasInstallElement: false, hasNavigatorInstall: false, deferredPrompt: false, isIOS: false, dismissedAt: null, now: Date.UTC(2026, 11, 13) };
const cases: [Partial<Env>, InstallUi][] = [
  [{ standalone: true, deferredPrompt: true }, "none"],
  [{ hasInstallElement: true, hasNavigatorInstall: true, deferredPrompt: true }, "install-element"],
  [{ hasNavigatorInstall: true, deferredPrompt: true }, "navigator-install"],
  [{ deferredPrompt: true }, "deferred-prompt"],                           // Chrome on Android today
  [{ isIOS: true }, "ios-instructions"],                                   // Safari/Chrome/Edge/Firefox on iOS 16.4+
  [{ isIOS: true, dismissedAt: base.now - 3 * 24 * 3600 * 1000 }, "none"], // snoozed
  [{ isIOS: true, dismissedAt: base.now - 15 * 24 * 3600 * 1000 }, "ios-instructions"],
  [{}, "none"],
];
for (const [patch, want] of cases) assert.equal(installUi({ ...base, ...patch }), want, JSON.stringify(patch));
assert.match(IOS_HINT, /Share.*Add to Home Screen/);
console.log(`03-install-ui-decision: ${cases.length} cases passed`);
