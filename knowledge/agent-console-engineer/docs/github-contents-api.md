# GitHub REST: repository contents (get, create or update, delete)

Source: https://docs.github.com/en/rest/repos/contents?apiVersion=2026-03-10 (retrieved 2026-12-13).

## Get repository content: `GET /repos/{owner}/{repo}/contents/{path}?ref=...`
- Fine-grained token permission: **"Contents" repository permissions (read)**.
- Media types:
  - `application/vnd.github.raw+json` "Returns the raw file contents".
  - `application/vnd.github.object+json` returns "a consistent object format regardless of the content type".
- The default JSON for a file has `content` (base64, `"encoding": "base64"`), `sha` (the **blob** SHA), `size`, `path` and `download_url`. A directory returns an array.
- Size limits (copied):
  - "1 MB or smaller: All features of this endpoint are supported."
  - "Between 1-100 MB: Only the `raw` or `object` custom media types are supported." With `object`, `content` is empty and `encoding` is `"none"`.
  - "Greater than 100 MB: This endpoint is not supported."

## Create or update file contents: `PUT /repos/{owner}/{repo}/contents/{path}`
- Permission: **"Contents" repository permissions (write)**, plus "Workflows" (write) for `.github/workflows`. Our PAT has no Workflows permission, and our path allow-list blocks `.github/**`.
- Body: `message` (required), `content` (required, "The new file content, using Base64 encoding"), `sha` ("**Required if you are updating a file**. The blob SHA of the file being replaced."), `branch`, `committer`/`author` (both need `name` and `email`, or the response is 422).
- Status codes: 200 updated, 201 created, 404, **409 Conflict**, 422 "Validation failed, or the endpoint has been spammed."
- **Warning (copied):** "If you use this endpoint and the 'Delete a file' endpoint in parallel, the concurrent requests will conflict and you will receive errors. You must use these endpoints serially instead."

## Delete a file: `DELETE /repos/{owner}/{repo}/contents/{path}`
- `sha` is **required** ("The blob SHA of the file being deleted"). `message` is required.

## Why Beach Day doesn't use PUT contents for proposals
Each PUT is one commit for one file, so a 3-file proposal would produce 3 commits and could fail halfway. Use the **Git Data API** instead: one tree, one commit, one ref update ([github-git-trees-commits-refs.md](github-git-trees-commits-refs.md)). PUT contents is fine for a single-file change, where the `sha` gives an optimistic-concurrency check for free (409 if the file changed).
