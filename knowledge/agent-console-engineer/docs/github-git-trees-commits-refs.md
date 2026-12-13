# GitHub Git Data API: one atomic commit for a multi-file proposal

Sources (retrieved 2026-12-13):
- https://docs.github.com/en/rest/git/trees?apiVersion=2026-03-10
- https://docs.github.com/en/rest/git/commits?apiVersion=2026-03-10
- Refs: https://docs.github.com/en/rest/git/refs. **Not retrieved in this pass** (the fetch was refused). The refs step below comes from the project's `github-git-data-api` skill and the links on the trees and commits pages. Verify its details on the live page before changing the code.

## Create a tree: `POST /repos/{owner}/{repo}/git/trees`
- Permission: "Contents" repository permissions (**write**).
- `base_tree`: the SHA of the tree to build on. **If you leave it out, files you don't list will show as deleted** in the new tree.
- `tree[]` entries: `path`, `mode` (`100644` file, `100755` executable, `040000` subdirectory, `160000` submodule, `120000` symlink), `type` (`blob`, `tree`, `commit`), and **either** `sha` **or** `content`. Using both is an error. `sha: null` deletes the file. "Returns an error if you try to delete a file that does not exist."
- Responses: 201, 403, 404, 409, 422.

## Get a tree: `GET /repos/{owner}/{repo}/git/trees/{tree_sha}?recursive=1`
- Permission: Contents (read). `recursive`: any value turns it on. The limit is 100,000 entries or 7 MB; beyond that, `truncated: true` is returned.

## Create a commit: `POST /repos/{owner}/{repo}/git/commits`
- Permission: "Contents" repository permissions (**write**).
- `message` (required), `tree` (required: "The SHA of the tree object this commit points to"), `parents`: "If omitted or empty, the commit will be written as a root commit." Always pass `[currentHeadSha]`.
- Optional `author`/`committer`. The response includes a `verification` object (signature status).
- Responses: 201, 404, 409, 422.

## Update the branch ref (from the project skill; see the warning above)
- `GET /repos/{o}/{r}/git/ref/heads/main` gives the current head SHA.
- `PATCH /repos/{o}/{r}/git/refs/heads/main` with `{ "sha": newCommitSha, "force": false }`. With `force: false`, a non-fast-forward update is refused (422), which is our conflict signal.

## The Beach Day approve flow
1. Read the head of `main` → `headSha`, and its commit → `baseTreeSha`.
2. If `headSha` differs from the `baseSha` recorded in the proposal, **stop with a conflict**. Never silently rebase someone else's change.
3. `POST git/trees` with `base_tree: baseTreeSha` and one entry per file (`content` for text, `sha: null` for deletes).
4. `POST git/commits` with `parents: [headSha]`, the tree, and a message with the proposal id and an agent trailer.
5. `PATCH git/refs/heads/main` with `force: false`. A 422 means main moved, so report a conflict.
6. Netlify sees the push to `main` and redeploys (D3).

Headers on every call: `Authorization: Bearer $GITHUB_TOKEN`, `Accept: application/vnd.github+json`, `X-GitHub-Api-Version: 2026-03-10` (the version shown in these docs' examples).
