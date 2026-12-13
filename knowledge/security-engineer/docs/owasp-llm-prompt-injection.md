# OWASP LLM Prompt Injection Prevention: Agent Console

Source: https://cheatsheetseries.owasp.org/cheatsheets/LLM_Prompt_Injection_Prevention_Cheat_Sheet.html (retrieved 2026-12-13).

## Relevant attack types (section names)
Direct injection; **Remote/Indirect injection** (instructions hidden in fetched content, repo files or tool results); HTML and Markdown injection; system-prompt extraction; data exfiltration; multi-turn and persistent attacks; agent-specific attacks.

## Defences (copied)
- **Human-in-the-loop:** "Require human approval for consequential tool actions before execution. Base the decision on the proposed operation, target, arguments, and caller's authority". "The execution component must verify approval for the exact action." Also: "Reserve approval prompts for consequential actions" to avoid user fatigue.
- **Structured prompts:** "Keep trusted instructions separate from untrusted data, but do not treat text labels or prompt wording as an enforcement boundary."
- **Agent-specific:** "Validate tool calls against user permissions and session context"; "Implement tool-specific parameter validation"; "Restrict tool access based on principle of least privilege".
- **Server-side enforcement:** "A control that runs only in the browser is advisory". "Conversation history received from the client is untrusted input, not trusted state." "keep the authoritative transcript on the server and accept only a server-issued conversation or message identifier from the client". "Re-check authorization for every action at execution time ... An approval recorded in the transcript does not authorize the next call."
- **Least privilege:** "Grant minimal necessary permissions to LLM applications"; "Restrict API access scopes".
- A guardrail model "is itself susceptible to prompt injection. Treat it as one layer".

## How Beach Day applies them
| OWASP control | Beach Day implementation |
| --- | --- |
| HITL for consequential actions | Claude can only **propose** a change; a commit happens only from the Approve endpoint (D3) |
| Verify approval for the exact action | The Approve request carries `proposalId` + `sha256(files)`; the server recomputes the hash from the proposal stored in Blobs and commits only that exact content |
| Server-owned transcript | Conversations are stored in Netlify Blobs; the client sends `conversationId` + new text only |
| Tool parameter validation | `propose_change` paths pass the allow-list (no `.claude/**`, no `netlify.toml`, no `.github/**`, no `..`), with size limits |
| Least privilege | Fine-grained PAT: one repo, Contents read/write only (D5); Claude has no GitHub tool that writes |
| Markdown injection / exfiltration | Render model output as text or sanitised Markdown; no remote images; CSP `img-src 'self' data:` |
