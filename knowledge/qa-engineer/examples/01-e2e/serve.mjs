// Minimal static server for the test app (stands in for `netlify dev` / `vite preview`).
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
const port = Number(process.env.PORT ?? 4173);
createServer(async (req, res) => {
  try { const body = await readFile(new URL("./app/index.html", import.meta.url)); res.writeHead(200, { "content-type": "text/html" }); res.end(body); }
  catch { res.writeHead(500); res.end(); }
}).listen(port, "127.0.0.1", () => console.log(`serving on ${port}`));
