# Netlify Blobs: proposals, transcripts, job status, counters

Source: https://docs.netlify.com/build/data-and-storage/netlify-blobs/ (retrieved 2026-12-13).

## API essentials (copied)
- `getStore(name, { region, siteID, token })` "Opens a site-wide store ... Data added to that store will be persisted on new deploys, available on all deploy contexts". `siteID` and `token` are set automatically in Functions.
- `getDeployStore(name)` is scoped to one deploy. Don't use it for proposals, which must survive redeploys.
- `store.set(key, value, { metadata, onlyIfMatch, onlyIfNew })`:
  - "`onlyIfMatch` ... the write will only succeed if the entry exists and has an ETag matching this value".
  - "`onlyIfNew` ... the write will only succeed if the entry does not exist".
  - Returns `{ modified, etag }`. `modified` is "Whether the operation has actually generated a new entry".
- `setJSON`, `get(key, { consistency, type })`, `getWithMetadata(key, { consistency, etag, type })` (returns `data`, `etag`, `metadata`), `getMetadata`, `list`, `listStores`, `delete`, `deleteAll`.
- "If multiple write calls to the same key are issued, the last write wins", unless you use the conditional options.

## Consistency (copied)
"By default, the Netlify Blobs API uses an eventual consistency model ... When a blob is added, it becomes globally available immediately. **Updates and deletions are guaranteed to be propagated to all edge locations within 60 seconds.**" You can opt into `consistency: "strong"` "either for an entire store or for individual read operations", which "comes with the cost of slower reads".

## Beach Day stores
| Store | Keys | Consistency | Write pattern |
| --- | --- | --- | --- |
| `proposals` | `prop_<id>` | **strong** | `onlyIfNew` on create; status change with `onlyIfMatch: etag`, so a proposal can't be approved twice |
| `conversations` | `conv_<id>` | strong | append with `onlyIfMatch` and retry on conflict |
| `jobs` | `job_<id>` | strong | background functions write progress; the client polls |
| `counters` | `budget_<yyyy-mm-dd>` | strong | daily Claude spend cap, compare-and-swap |

## Sensitive data
The page has a "Sensitive data" section. Never put secrets in blobs, and keep transcripts free of tokens.

## Local testing note (found while running the example)
`@netlify/blobs` ships a local `BlobsServer` (`@netlify/blobs/server`). Strong-consistency reads need `uncachedEdgeURL`; Netlify injects it in production, and locally you point it at the same server ([`../examples/03-blobs-conditional-writes.ts`](../examples/03-blobs-conditional-writes.ts)).
