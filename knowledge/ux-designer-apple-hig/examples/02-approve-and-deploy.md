# Example 2: Agent Console "Approve → commit → redeploy" (Wren)

The risky moment: one tap commits files to `main` (decision D3), and Netlify redeploys the live site. Good UX makes the consequence clear, makes the deliberate choice easy, and makes a mistake recoverable.

## Proposal card (in the chat log)
- Title: **Proposed change · 3 files**
- File list: path + added/removed line counts. Each file expands to show its diff.
- Buttons: **Reject** (secondary) and **Approve…** (primary). At most one prominent button per view [buttons]. The ellipsis signals that a confirmation follows.

## Confirmation: an alert, because the action is uncommon and can't be undone in-app [alerts]
| Part | Copy | HIG rule |
| --- | --- | --- |
| Title | Commit 3 files to main? | "clearly and succinctly describes the situation"; no "Error"/"Warning" titles |
| Message | The live site redeploys in about a minute. You can roll back from Netlify. | Informative text only when it adds value |
| Buttons | **Cancel** (leading) · **Commit** (trailing, default style) | "Always use 'Cancel'"; Cancel on the leading side; no "OK" or "Yes" |

Why **not** the destructive (red) style: the lead deliberately chose Approve. HIG keeps the destructive style for destructive actions "people didn't deliberately choose".
Why focus starts on **Cancel** in the web build: a keyboard Enter shouldn't commit by accident. That's our web adaptation; on iOS the default button is the trailing one.

## After tapping Commit
1. The button turns into an inline activity indicator with the label "Committing…" [buttons: show activity inside the button]. Other proposal buttons are disabled.
2. On success, the card shows "Committed abc1234 · Deploying…" with a link to the deploy. It updates to "Live" when the deploy is ready (polled by the console function).
3. On conflict (main moved), the card shows: "main changed since this proposal. Ask the agent to refresh it." · **Refresh Proposal**. No silent retry.
4. On failure, the card shows: "Couldn't commit. GitHub said: permission denied." · **Try Again**. It names the cause, avoids blame, and never says "we".

## Things this design never does
- Auto-approve, or approve from a notification.
- Hide which branch is affected. The title always says "main".
- Show an alert for routine messages like "Proposal ready". Those appear in the log.
