import "./env.js";
import type { IncomingMessage, ServerResponse } from "node:http";
import { app } from "./app.js";

/**
 * Vercel function entry. Every /api/* and /files/* request is routed here with its original
 * path in ?__path=…; put it back so Express sees the same URL as on any other server.
 */
export default function handler(req: IncomingMessage, res: ServerResponse) {
  const u = new URL(req.url ?? "/", "http://local");
  const original = u.searchParams.get("__path");
  if (original !== null) {
    u.searchParams.delete("__path");
    const rest = u.searchParams.toString();
    req.url = original + (rest ? `?${rest}` : "");
  }
  return app(req as Parameters<typeof app>[0], res as Parameters<typeof app>[1]);
}
