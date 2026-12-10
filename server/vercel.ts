import type { IncomingMessage, ServerResponse } from "node:http";
import { handleAssistant } from "./assistant";

// Vercel function entry for POST /api/assistant (bundled by scripts/build-vercel.mjs).
export default function handler(req: IncomingMessage, res: ServerResponse) {
  return handleAssistant(req, res);
}
