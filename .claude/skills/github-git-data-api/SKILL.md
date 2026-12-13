---
name: github-git-data-api
description: "GitHub REST knowledge for the Agent Console's approve-to-commit flow: fine-grained PAT permissions, reading contents and trees, atomic multi-file commits with the Git Data API (trees, commits, refs with force false), conflicts and commit conventions. Use when writing or reviewing code that reads from or commits to the repo."
user-invocable: false
---

# GitHub REST and Git Data API

Source: GitHub REST docs; design in `docs/04-agent-console.md` §3. Decisions: D3 (commit straight to `main`), D5 (fine-grained PAT).

## Auth
- `Authorization: Bearer ${GITHUB_TOKEN}`, `Accept: application/vnd.github+json`, `X-GitHub-Api-Version: 2022-11-28` and a `User-Agent` header.
- Token: fine-grained PAT, owner `fcardenasfor`, repo `beachday` only, **Contents: read and write** (Metadata read is automatic). No Workflows permission, so `.github/workflows` can't be changed even by mistake, and no Pull requests permission.
- The PAT acts as its creator. It fails if it expires or access is lost, so surface a clear "token expired" error.

## Reading (agent tools)
- File: `GET /repos/{owner}/{repo}/contents/{path}?ref=main` returns base64 content and a `sha`. Use the raw media type for large files.
- Tree: `GET /repos/{owner}/{repo}/git/trees/{tree_sha}?recursive=1` for `list_files`. Filter results through the allow-list before showing them to the model.

## Atomic commit on Approve
1. `GET /repos/{o}/{r}/git/ref/heads/main` → `headSha`.
2. If `headSha` ≠ the proposal's `baseSha`, check whether any proposed path changed between them (`GET /repos/{o}/{r}/compare/{base}...{head}`). If one changed, mark the proposal `stale` and stop. Otherwise continue on the new head.
3. `GET /repos/{o}/{r}/git/commits/{headSha}` → `tree.sha`.
4. `POST /repos/{o}/{r}/git/trees` with `{ base_tree, tree: [{ path, mode: "100644", type: "blob", content }] }`. To delete a file, use `sha: null`.
5. `POST /repos/{o}/{r}/git/commits` with `{ message, tree, parents: [headSha] }`.
6. `PATCH /repos/{o}/{r}/git/refs/heads/main` with `{ sha: newCommit, force: false }`. A 422 means not a fast-forward, so re-check from step 1 once, then report a conflict.
- The Contents API `PUT` handles one file per call and needs `sha` for updates (409 on conflict). Don't use it for multi-file proposals.

## Conventions
- Commit message: `agent(<agent-name>): <proposal title>`, a blank line, then `Proposal: <id> approved in Agent Console`.
- One proposal is one commit. Never force-push, never rewrite history, never touch other branches.
- Record the resulting commit SHA and URL on the proposal, and show it in the UI. The Netlify deploy follows automatically.
- Handle 401/403 (token problem), 404 (path or repo), 409/422 (conflict) and 5xx (retry once with back-off) with user-safe messages.
