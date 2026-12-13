// Example 3: lint UI copy against HIG Writing, Alerts, Buttons, Toolbars and Tab bars rules.
// Run: node --experimental-strip-types 03-check-ui-copy.ts
// Rules checked (see ../docs/hig-*.md):
//   alerts: ≤ 3 buttons; "Cancel" spelled exactly; no OK/Yes/No in a non-informational alert; no "Error" titles; Cancel first (leading)
//   buttons: start with a verb, title case, 1-3 words
//   toolbars: titles under 15 characters
//   tab bars: navigation nouns, not actions; avoid more than 5
//   writing: avoid "we"/"our" (Beach Day voice), no blame ("you failed"), no exclamation marks in errors
//   auth (D6, design/ux/auth-flows.md): no account-enumeration phrases; one vocabulary ("Log in/out", never "Sign in/out");
//   links: no "click here" / bare "here" / "learn more"
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const copy = JSON.parse(readFileSync(new URL("./03-ui-copy.json", import.meta.url), "utf8"));
const VERBS = new Set([
  "try", "approve", "reject", "commit", "cancel", "refresh", "share", "add", "install", "retry", "open", "save", "delete", "done",
  "log", "sign", "continue", "send", "resend", "show", "hide", "go",
]);
// Short prepositions stay lower case in title case ("Continue with Google", "Go to Forecast").
const LOWER_IN_TITLE = new Set(["to", "with", "from", "into", "onto", "over"]);
// Copy that tells a stranger whether an address has an account (D6: never).
const ENUMERATION = /\b(already (registered|in use|taken)|account (with this email |for this email )?already exists|no account (found|with|for|exists)|not registered|(does ?n[o']t|do ?n[o']t) have an account|(user|email|account) not found|unknown (email|user|account)|welcome back)\b/i;
const SIGN_IN_OUT = /\bsign(ed|ing)?[ -](in|out)\b/i;

export function lint(c: typeof copy): string[] {
  const p: string[] = [];
  for (const b of c.buttons as string[]) {
    const words = b.replace("…", "").split(/\s+/);
    if (!VERBS.has(words[0]!.toLowerCase())) p.push(`button "${b}": start with a verb`);
    if (words.length > 4) p.push(`button "${b}": keep to a few words`);
    if (words.some((w) => w.length > 3 && w[0] !== w[0]!.toUpperCase() && !LOWER_IN_TITLE.has(w))) p.push(`button "${b}": use title case`);
  }
  for (const l of (c.links ?? []) as string[]) {
    if (/^(click here|here|learn more|more)$/i.test(l.trim()) || /click here/i.test(l)) p.push(`link "${l}": say where it goes`);
  }
  const alerts = c.alerts as { title: string; message: string; buttons: string[] }[];
  const everything = [
    ...(c.buttons as string[]), ...((c.links ?? []) as string[]), ...(c.messages as string[]), ...(c.toolbarTitles as string[]),
    ...alerts.flatMap((a) => [a.title, a.message, ...a.buttons]),
  ];
  for (const s of everything) {
    if (ENUMERATION.test(s)) p.push(`"${s}": reveals whether an account exists`);
    if (SIGN_IN_OUT.test(s)) p.push(`"${s}": use "Log in"/"Log out", not "Sign in"/"Sign out"`);
  }
  for (const a of c.alerts as { title: string; message: string; buttons: string[] }[]) {
    if (a.buttons.length > 3) p.push(`alert "${a.title}": at most three buttons`);
    if (/^(error|warning)\b/i.test(a.title)) p.push(`alert "${a.title}": describe the situation, not "Error"`);
    if (a.buttons.some((b) => /^(ok|yes|no)$/i.test(b))) p.push(`alert "${a.title}": avoid OK/Yes/No; name the result`);
    if (a.buttons.some((b) => /^cancel$/i.test(b) && b !== "Cancel")) p.push(`alert "${a.title}": use "Cancel"`);
    if (a.buttons.includes("Cancel") && a.buttons[0] !== "Cancel") p.push(`alert "${a.title}": Cancel goes on the leading side`);
  }
  for (const t of c.toolbarTitles as string[]) if (t.length >= 15) p.push(`toolbar title "${t}": under 15 characters`);
  const tabs = c.tabs as string[];
  if (tabs.length > 5) p.push("tab bar: too many tabs");
  for (const t of tabs) if (VERBS.has(t.split(" ")[0]!.toLowerCase())) p.push(`tab "${t}": tabs navigate; don't use action verbs`);
  for (const m of [...(c.messages as string[]), ...(c.alerts as { message: string }[]).map((a) => a.message)]) {
    if (/\b(we|our|us)\b/i.test(m)) p.push(`message "${m}": avoid "we"`);
    if (/you (failed|forgot|made an error)/i.test(m)) p.push(`message "${m}": don't blame the person`);
    if (/!/.test(m)) p.push(`message "${m}": no exclamation marks in status or error text`);
  }
  return p;
}

const problems = lint(copy);
assert.deepEqual(problems, [], problems.join("\n"));

// Show it catches bad copy.
const bad = lint({
  buttons: ["OK", "Click here to retry"],
  alerts: [{ title: "Error", message: "Oops! We couldn't do that.", buttons: ["Yes", "cancel"] }],
  toolbarTitles: ["South Beach Forecast Details"],
  tabs: ["Today", "Share", "Week"],
  messages: ["You failed to connect!"],
});
console.log(bad.map((b) => "  caught: " + b).join("\n"));
assert.ok(bad.length >= 9);

// Auth copy (D6): enumeration, vocabulary and link text are caught; the neutral wording passes.
const badAuth = lint({
  buttons: ["Sign In"],
  alerts: [],
  toolbarTitles: [],
  tabs: [],
  links: ["Click here"],
  messages: ["No account found for that email.", "This email is already registered.", "Welcome back, your account is ready."],
});
console.log(badAuth.map((b) => "  caught: " + b).join("\n"));
assert.equal(badAuth.filter((m) => m.includes("reveals whether an account exists")).length, 3);
assert.ok(badAuth.some((m) => m.includes('not "Sign in"')));
assert.ok(badAuth.some((m) => m.startsWith('link "Click here"')));
assert.deepEqual(
  lint({ buttons: [], alerts: [], toolbarTitles: [], tabs: [], messages: ["If an account exists for {email}, a reset link is on its way."] }),
  [],
);
console.log(`03-check-ui-copy: real copy is clean; ${bad.length} problems caught in the bad sample`);
