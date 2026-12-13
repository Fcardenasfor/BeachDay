// Example 2: Approve -> one atomic commit to main via the Git Data API, against an in-memory fake GitHub.
// Run: node --experimental-strip-types --test 02-atomic-commit.test.ts
// What good looks like (../docs/github-git-trees-commits-refs.md):
//   - verify the exact approved content (sha256 of the proposal) before writing anything
//   - stop with a conflict if main moved since the proposal (never silently rebase)
//   - tree with base_tree (or unlisted files would be deleted), commit with parents [head], ref update with force:false
//   - map GitHub statuses to safe messages; never log the token
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";

interface File { path: string; content: string | null } // null = delete
interface Proposal { id: string; baseSha: string; summary: string; files: File[]; agent: string }
const API = "https://api.github.com", OWNER = "fcardenasfor", REPO = "beachday";

export const proposalHash = (p: Proposal) =>
  createHash("sha256").update(JSON.stringify(p.files.map((f) => [f.path, f.content]))).digest("hex");

export class ConflictError extends Error {}

export async function commitProposal(p: Proposal, approvedHash: string, token: string, fetchImpl: typeof fetch) {
  if (proposalHash(p) !== approvedHash) throw new Error("Approved content does not match the stored proposal.");
  const gh = async (method: string, path: string, body?: unknown) => {
    const res = await fetchImpl(`${API}/repos/${OWNER}/${REPO}${path}`, {
      method, body: body ? JSON.stringify(body) : undefined,
      headers: { authorization: `Bearer ${token}`, accept: "application/vnd.github+json", "x-github-api-version": "2026-03-10", "content-type": "application/json" },
    });
    if (res.status === 409 || res.status === 422) throw new ConflictError(`GitHub ${res.status} on ${method} ${path}`);
    if (res.status === 401 || res.status === 403) throw new Error("GitHub refused the token. Check GITHUB_TOKEN permissions and expiry.");
    if (!res.ok) throw new Error(`GitHub ${res.status} on ${method} ${path}`);
    return res.json() as Promise<any>;
  };
  const ref = await gh("GET", "/git/ref/heads/main");
  const headSha: string = ref.object.sha;
  if (headSha !== p.baseSha) throw new ConflictError("main changed since this proposal");
  const head = await gh("GET", `/git/commits/${headSha}`);
  const tree = await gh("POST", "/git/trees", {
    base_tree: head.tree.sha,
    tree: p.files.map((f) => f.content === null
      ? { path: f.path, mode: "100644", type: "blob", sha: null }
      : { path: f.path, mode: "100644", type: "blob", content: f.content }),
  });
  const commit = await gh("POST", "/git/commits", {
    message: `${p.summary}\n\nProposal: ${p.id}\nApproved-in: Agent Console\nAgent: ${p.agent}`,
    tree: tree.sha, parents: [headSha],
  });
  await gh("PATCH", "/git/refs/heads/main", { sha: commit.sha, force: false });
  return commit.sha as string;
}

// ---------- in-memory fake GitHub (just enough of trees/commits/refs) ----------
function fakeGitHub(initialFiles: Record<string, string>) {
  let n = 0; const id = () => (++n).toString(16).padStart(40, "0");
  const trees = new Map<string, Record<string, string>>(), commits = new Map<string, { tree: string; parents: string[]; message: string }>();
  const t0 = id(); trees.set(t0, { ...initialFiles });
  const c0 = id(); commits.set(c0, { tree: t0, parents: [], message: "init" });
  const state = { main: c0, calls: [] as string[], tokensSeen: new Set<string>() };
  const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
  const f = (async (url: string, init: RequestInit = {}) => {
    const { pathname } = new URL(url); const path = pathname.replace(`/repos/${OWNER}/${REPO}`, ""); const method = init.method ?? "GET";
    state.calls.push(`${method} ${path}`); state.tokensSeen.add(new Headers(init.headers).get("authorization") ?? "");
    const body = init.body ? JSON.parse(String(init.body)) : {};
    if (method === "GET" && path === "/git/ref/heads/main") return json(200, { object: { sha: state.main } });
    if (method === "GET" && path.startsWith("/git/commits/")) { const c = commits.get(path.split("/").pop()!); return c ? json(200, { tree: { sha: c.tree } }) : json(404, {}); }
    if (method === "POST" && path === "/git/trees") {
      const base = body.base_tree ? { ...trees.get(body.base_tree)! } : {};
      for (const e of body.tree) {
        if ("sha" in e && "content" in e) return json(422, { message: "sha and content both set" });
        if (e.sha === null) { if (!(e.path in base)) return json(422, { message: "delete of missing file" }); delete base[e.path]; }
        else base[e.path] = e.content;
      }
      const t = id(); trees.set(t, base); return json(201, { sha: t });
    }
    if (method === "POST" && path === "/git/commits") { const c = id(); commits.set(c, { tree: body.tree, parents: body.parents, message: body.message }); return json(201, { sha: c }); }
    if (method === "PATCH" && path === "/git/refs/heads/main") {
      const fastForward = commits.get(body.sha)?.parents.includes(state.main);
      if (!fastForward && body.force !== true) return json(422, { message: "Update is not a fast forward" });
      state.main = body.sha; return json(200, { object: { sha: state.main } });
    }
    return json(404, { message: "not faked" });
  }) as unknown as typeof fetch;
  const filesAtMain = () => trees.get(commits.get(state.main)!.tree)!;
  const advanceMain = () => { const c = id(); commits.set(c, { tree: commits.get(state.main)!.tree, parents: [state.main], message: "someone else" }); state.main = c; };
  return { fetch: f, state, filesAtMain, advanceMain };
}

const TOKEN = "github_pat_TEST_ONLY";

test("approve commits all files in one commit and keeps unlisted files", async () => {
  const gh = fakeGitHub({ "src/scoring/config.ts": "GUST=32", "README.md": "hi", "docs/old.md": "old" });
  const p: Proposal = { id: "prop_1", baseSha: gh.state.main, agent: "beach-scoring-analyst", summary: "Lower gust gate to 30 mph",
    files: [{ path: "src/scoring/config.ts", content: "GUST=30" }, { path: "tests/gust.test.ts", content: "// test" }, { path: "docs/old.md", content: null }] };
  const before = gh.state.main;
  const sha = await commitProposal(p, proposalHash(p), TOKEN, gh.fetch);
  assert.equal(gh.state.main, sha);
  assert.notEqual(sha, before);
  assert.deepEqual(gh.filesAtMain(), { "src/scoring/config.ts": "GUST=30", "README.md": "hi", "tests/gust.test.ts": "// test" });
  assert.deepEqual(gh.state.calls, ["GET /git/ref/heads/main", `GET /git/commits/${before}`, "POST /git/trees", "POST /git/commits", "PATCH /git/refs/heads/main"]);
});

test("conflict: main moved after the proposal was made -> nothing is written", async () => {
  const gh = fakeGitHub({ "src/a.ts": "1" });
  const p: Proposal = { id: "prop_2", baseSha: gh.state.main, agent: "x", summary: "s", files: [{ path: "src/a.ts", content: "2" }] };
  gh.advanceMain();
  await assert.rejects(commitProposal(p, proposalHash(p), TOKEN, gh.fetch), ConflictError);
  assert.ok(!gh.state.calls.some((c) => c.startsWith("POST")), "no tree or commit created");
});

test("race: main moves between read and ref update -> force:false makes GitHub refuse (422)", async () => {
  const gh = fakeGitHub({ "src/a.ts": "1" });
  const p: Proposal = { id: "prop_3", baseSha: gh.state.main, agent: "x", summary: "s", files: [{ path: "src/a.ts", content: "2" }] };
  const realFetch = gh.fetch;
  const racing = (async (url: string, init?: RequestInit) => { if (init?.method === "PATCH") gh.advanceMain(); return realFetch(url, init); }) as typeof fetch;
  await assert.rejects(commitProposal(p, proposalHash(p), TOKEN, racing), ConflictError);
  assert.deepEqual(gh.filesAtMain(), { "src/a.ts": "1" }, "the other change survives; ours is not forced");
});

test("content changed after approval is refused before any GitHub call", async () => {
  const gh = fakeGitHub({ "src/a.ts": "1" });
  const p: Proposal = { id: "prop_4", baseSha: gh.state.main, agent: "x", summary: "s", files: [{ path: "src/a.ts", content: "2" }] };
  const approved = proposalHash(p);
  p.files[0]!.content = "2; stealAllTheThings()";
  await assert.rejects(commitProposal(p, approved, TOKEN, gh.fetch), /does not match/);
  assert.equal(gh.state.calls.length, 0);
});
