// netlify/functions/chat.mts (example shape). Type-checked against @netlify/functions by 02-run-function.ts.
// Real version: see knowledge/agent-console-engineer/examples for the Claude call and SSE relay.
import type { Config, Context } from "@netlify/functions";

export default async (req: Request, context: Context): Promise<Response> => {
  const body = (await req.json().catch(() => null)) as { conversationId?: unknown; text?: unknown } | null;
  if (!body || typeof body.text !== "string" || body.text.length === 0 || body.text.length > 4000) {
    return Response.json({ error: "Send a message between 1 and 4,000 characters." }, { status: 400, headers: { "cache-control": "no-store" } });
  }
  const enc = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(enc.encode(`event: token\ndata: ${JSON.stringify({ text: "Hello from Beach Day." })}\n\n`));
      controller.enqueue(enc.encode(`event: done\ndata: ${JSON.stringify({ requestId: context.requestId })}\n\n`));
      controller.close();
    },
  });
  // Work after the response (logging, budget accounting) goes in waitUntil; it still counts toward the 60 s limit.
  context.waitUntil(Promise.resolve());
  return new Response(stream, { headers: { "content-type": "text/event-stream; charset=utf-8", "cache-control": "no-store" } });
};

export const config: Config = {
  path: "/api/chat",
  method: "POST",
  rateLimit: { windowLimit: 20, windowSize: 60, aggregateBy: ["ip", "domain"], action: "rate_limit" },
};
