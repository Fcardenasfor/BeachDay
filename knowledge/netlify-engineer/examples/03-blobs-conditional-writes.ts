// Example 3: Netlify Blobs conditional writes (onlyIfNew / onlyIfMatch) against the official local
// BlobsServer from @netlify/blobs, so a proposal can be created once and approved only once.
// Run: node --experimental-strip-types 03-blobs-conditional-writes.ts
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { BlobsServer } from "@netlify/blobs/server";
import { getStore } from "@netlify/blobs";

const dir = mkdtempSync(join(tmpdir(), "blobs-"));
const token = "local-test-token";
const server = new BlobsServer({ directory: dir, token });
const { port } = await server.start();
try {
  const store = getStore({ name: "proposals", siteID: "beachday-local", token, edgeURL: `http://localhost:${port}`, uncachedEdgeURL: `http://localhost:${port}`, consistency: "strong" });
  // On Netlify, siteID, token and the edge URLs are injected automatically; only the local server needs them spelled out.

  // 1. Create: onlyIfNew makes creation idempotent (background-function retries can't duplicate it).
  const proposal = { id: "prop_1", status: "pending", files: ["src/scoring/config.ts"] };
  const first = await store.setJSON("prop_1", proposal, { onlyIfNew: true });
  const retry = await store.setJSON("prop_1", { ...proposal, files: [] }, { onlyIfNew: true });
  assert.equal(first.modified, true);
  assert.equal(retry.modified, false, "a retried create does not overwrite");

  // 2. Approve exactly once: read with etag, then write with onlyIfMatch.
  const read = await store.getWithMetadata("prop_1", { type: "json" });
  assert.ok(read && read.etag);
  const approveA = await store.setJSON("prop_1", { ...read.data, status: "approved" }, { onlyIfMatch: read.etag });
  const approveB = await store.setJSON("prop_1", { ...read.data, status: "approved" }, { onlyIfMatch: read.etag }); // a double-click / second tab
  assert.equal(approveA.modified, true);
  assert.equal(approveB.modified, false, "stale etag: the second approval is refused");
  const final = await store.get("prop_1", { type: "json" });
  assert.equal(final.status, "approved");
  assert.deepEqual(final.files, ["src/scoring/config.ts"]);
  console.log("03-blobs-conditional-writes: create-once and approve-once both hold");
} finally {
  await server.stop();
  rmSync(dir, { recursive: true, force: true });
}
