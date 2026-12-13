// Minimal static server for the auth test app (stands in for `netlify dev` / `vite preview`).
// Serves the real supabase-js browser bundle from node_modules, and the same page for every other path (SPA routes).
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
const port = Number(process.env.PORT ?? 4174);
const umd = new URL("../../../node_modules/@supabase/supabase-js/dist/umd/supabase.js", import.meta.url);
createServer(async (req, res) => {
  try {
    const isLib = new URL(req.url, "http://x").pathname === "/supabase.js";
    const body = await readFile(isLib ? umd : new URL("./app/index.html", import.meta.url));
    res.writeHead(200, { "content-type": isLib ? "text/javascript" : "text/html", "cache-control": "no-store" });
    res.end(body);
  } catch { res.writeHead(500); res.end(); }
}).listen(port, "127.0.0.1", () => console.log(`serving on ${port}`));
