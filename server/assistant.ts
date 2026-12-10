import Anthropic from "@anthropic-ai/sdk";
import { timingSafeEqual } from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";
import { OFFLINE_NOTE, scripted } from "./offline";
import { SYSTEM } from "./prompt";
import { TOOLS, TOOL_LABELS, ToolInputError, runTool } from "./tools";

const MODEL = process.env.ASSISTANT_MODEL || "claude-opus-5-5";
const EFFORT = (process.env.ASSISTANT_EFFORT || "medium") as "low" | "medium" | "high" | "xhigh" | "max";
const MAX_TURNS = 10;



type Emit = (ev: Record<string, unknown>) => void;

// When DEMO_ACCESS_CODE is set (e.g. on a public Vercel link), the live API is only used
// for requests that send the matching code; everyone else gets the scripted answers.
function unlocked(req: IncomingMessage) {
  const required = process.env.DEMO_ACCESS_CODE;
  if (!required) return true;
  const sent = req.headers["x-demo-code"];
  if (typeof sent !== "string") return false;
  const a = Buffer.from(sent);
  const b = Buffer.from(required);
  return a.length === b.length && timingSafeEqual(a, b);
}

async function readBody(req: IncomingMessage) {
  const chunks: Buffer[] = [];
  for await (const c of req) chunks.push(c as Buffer);
  return JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}");
}

export async function handleAssistant(req: IncomingMessage, res: ServerResponse) {
  if (req.method !== "POST") {
    res.statusCode = 405;
    return res.end();
  }
  const body = await readBody(req);
  const prompt = String(body.prompt ?? "").slice(0, 8000);
  const ctx = body.context ?? {};
  const history: Anthropic.Beta.BetaMessageParam[] = Array.isArray(body.history) ? body.history : [];

  res.writeHead(200, { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-cache", "X-Accel-Buffering": "no" });
  const emit: Emit = (ev) => res.write(JSON.stringify(ev) + "\n");

  if (!unlocked(req)) {
    await offline(prompt, ctx, emit, true);
    return res.end();
  }

  const userContent: Anthropic.Beta.BetaContentBlockParam[] = [];
  if (ctx.label || ctx.detail) userContent.push({ type: "text", text: `<ui_context>\n${ctx.label ?? ""}\n${ctx.detail ?? ""}\n</ui_context>` });
  userContent.push({ type: "text", text: prompt });
  const messages: Anthropic.Beta.BetaMessageParam[] = [...history, { role: "user", content: userContent }];

  let streamedAny = false;
  try {
    const client = new Anthropic();
    for (let turn = 0; turn < MAX_TURNS; turn++) {
      const stream = client.beta.messages.stream({
        model: MODEL,
        max_tokens: 16000,
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        output_config: { effort: EFFORT },
        cache_control: { type: "ephemeral" },
        system: SYSTEM,
        tools: TOOLS,
        messages,
      });
      stream.on("text", (delta) => {
        streamedAny = true;
        emit({ t: "text", v: delta });
      });
      const msg = await stream.finalMessage();
      if (turn === 0) emit({ t: "mode", mode: "live", model: msg.model });
      messages.push({ role: "assistant", content: msg.content as Anthropic.Beta.BetaContentBlockParam[] });

      if (msg.stop_reason === "refusal") {
        emit({ t: "error", message: "The assistant declined this request." });
        break;
      }
      if (msg.stop_reason === "max_tokens") {
        emit({ t: "error", message: "The answer was cut off (length limit)." });
        break;
      }
      if (msg.stop_reason !== "tool_use") break;

      const results: Anthropic.Beta.BetaToolResultBlockParam[] = [];
      for (const block of msg.content) {
        if (block.type !== "tool_use") continue;
        const label = TOOL_LABELS[block.name]?.((block.input ?? {}) as Record<string, unknown>) ?? block.name;
        emit({ t: "tool", label });
        try {
          const out = runTool(block.name, block.input);
          results.push({ type: "tool_result", tool_use_id: block.id, content: JSON.stringify(out) });
        } catch (e) {
          const message = e instanceof ToolInputError ? e.message : `Tool failed: ${e instanceof Error ? e.message : String(e)}`;
          results.push({ type: "tool_result", tool_use_id: block.id, content: message, is_error: true });
        }
      }
      if (streamedAny) emit({ t: "text", v: "\n\n" });
      messages.push({ role: "user", content: results });
    }
    emit({ t: "history", messages });
  } catch (err) {
    if (!streamedAny && isUnavailable(err)) {
      await offline(prompt, ctx, emit);
    } else {
      emit({ t: "error", message: describeError(err) });
    }
  }
  res.end();
}

function isUnavailable(err: unknown) {
  if (err instanceof Anthropic.AuthenticationError || err instanceof Anthropic.PermissionDeniedError || err instanceof Anthropic.APIConnectionError) return true;
  // Missing credentials are raised before any request is made.
  return err instanceof Anthropic.AnthropicError && !(err instanceof Anthropic.APIError);
}

function describeError(err: unknown) {
  if (err instanceof Anthropic.RateLimitError) return "Rate limited by the API — try again in a moment.";
  if (err instanceof Anthropic.BadRequestError) return `Bad request: ${err.message}`;
  if (err instanceof Anthropic.APIError) return `API error ${err.status}: ${err.message}`;
  return err instanceof Error ? err.message : String(err);
}

// ———————————— Offline mode: scripted answers built from the same demo data ————————————

async function offline(prompt: string, ctx: { label?: string; detail?: string }, emit: Emit, locked = false) {
  emit({ t: "mode", mode: "offline", locked });
  let text = scripted(prompt, ctx);
  if (locked) text = text.replace(OFFLINE_NOTE, "enter the demo access code in Assistant settings for live answers");
  emit({ t: "tool", label: "Reading workspace data" });
  await sleep(500);
  for (const chunk of text.match(/[\s\S]{1,24}/g) ?? []) {
    emit({ t: "text", v: chunk });
    await sleep(12);
  }
}
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
