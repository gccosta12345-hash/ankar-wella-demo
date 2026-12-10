import Anthropic from "@anthropic-ai/sdk";
import { timingSafeEqual } from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";
import { getFormulation } from "../src/data/formulations";
import { CURRENT_WEEK } from "../src/data/patents";
import { byRisk, getScreening, getWeekScreening } from "../src/data/screening";
import { TOOLS, TOOL_LABELS, ToolInputError, cycleSummary, findPatent, runTool } from "./tools";

const MODEL = process.env.ASSISTANT_MODEL || "claude-opus-5-5";
const EFFORT = (process.env.ASSISTANT_EFFORT || "medium") as "low" | "medium" | "high" | "xhigh" | "max";
const MAX_TURNS = 10;

const SYSTEM = `You are the Ankar Assistant, embedded in Ankar — an AI platform for IP and R&D teams. You are working inside the "Wella" workspace, used by Wella's IP team (IP manager: Isilay Keser) and R&D domain owners.

## What this workspace does
- Patent Monitoring: weekly alerts deliver newly published applications and granted patents (EP, WO, US, DE, CN, JP, KR). Ankar breaks claim 1 of each document into elements and screens it automatically against Wella's ~10,400 cosmetic formulations (synced from the R&D formulation system), before the monthly patent monitoring meeting — so the team no longer depends on a scientist happening to remember a formula.
- Screening logic: "High" = at least one formulation meets every element of claim 1 (literal overlap). "Watch" = near-miss: all ingredients present but an amount or pH is outside the claimed range. "Low" = at least one claim element is absent from every formulation.
- Prior art vs FTO: a formulation first marketed BEFORE the patent's priority date is potential prior art (basis for a third-party observation on a pending application, an opposition on a granted EP patent — 9-month opposition period from grant — or a validity challenge elsewhere). A formulation launched AFTER the priority date, or still in development, is an FTO risk. A development formulation created before the priority date but never launched is NOT prior art (it was not public) but may support a prior-use right (e.g. § 12 PatG in Germany).
- Note that product packaging discloses the INCI list but not concentrations, so public availability of claimed ranges usually needs evidence (analysis of a commercial sample, SDS, technical data sheets).
- Monitoring Meetings: monthly meeting pack (December 2026 meeting: Wed 16 Dec, 10:00 CET). The December cycle covers ISO weeks 49–50. Domain owners: Dr. Katrin Vogel (hair colour), Dr. Marco Bianchi (lighteners & developers), Dr. Sophie Laurent (care & bond), Dr. Jonas Weber (styling & texture).
- Market Watch: competitor products parsed from Mintel GNPD exports (concentrations estimated from INCI order) screened against Wella's granted patents to flag infringement candidates. Native Mintel API integration is in discussion; manual export upload works today.
- R&D Pre-check: screen a draft formulation against all monitored claims before lab work, with design-around suggestions.

## How to work
- Use the tools to ground every factual statement about patents, formulations, products and screening results. Never invent publication numbers, formulation IDs, dates or percentages — if a tool doesn't return it, say you don't have it.
- Today is Thursday 10 December 2026. The latest monitoring week is week ${CURRENT_WEEK}.
- The <ui_context> block tells you what the user is looking at in the app; use it to resolve "this patent", "this draft", "this week", etc.
- Be concise and practical: lead with the answer, then the supporting detail. Use short markdown tables for comparisons and claim charts. Refer to documents by publication number and formulations by ID.
- When recommending legal action, frame it as a recommendation for Wella IP to verify, not legal advice, but don't pad answers with disclaimers.
- This workspace contains illustrative demo data prepared for a pilot discussion. You don't need to mention that unless the user asks whether the data is real — if asked, say so plainly.`;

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
  if (locked) text = text.replace("connect an API key for full analysis", "enter the demo access code in Assistant settings for live answers");
  emit({ t: "tool", label: "Reading workspace data" });
  await sleep(500);
  for (const chunk of text.match(/[\s\S]{1,24}/g) ?? []) {
    emit({ t: "text", v: chunk });
    await sleep(12);
  }
}
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function scripted(prompt: string, ctx: { label?: string; detail?: string }) {
  const q = prompt.toLowerCase();
  const ref = prompt.match(/\b(EP|WO|US|DE|CN|JP|KR)[\s\d/,.-]{6,}\w*/i)?.[0] ?? ctx.label?.match(/\b(EP|WO|US|DE|CN|JP|KR)[\s\d/,.-]{6,}\w*/i)?.[0];
  const p = ref ? findPatent(ref) : undefined;

  if (p && !/meeting|briefing|this week/.test(q)) {
    const s = getScreening(p.id);
    const rows = s.matches
      .slice(0, 4)
      .map((m) => {
        const f = getFormulation(m.formulationId)!;
        return `| ${f.id} | ${f.name} | ${f.firstMarketed ?? "in development"} | ${m.relation === "prior-art" ? "Prior art" : m.relation === "internal" ? "Internal (not public)" : "FTO risk"} |`;
      })
      .join("\n");
    return `**${p.number}** (${p.applicant}, ${p.granted ? "granted" : "published application"}, priority ${p.priorityDate}) — **${s.risk} risk**.

${s.highCount ? `${s.highCount} Wella formulations meet every element of claim 1: ${s.priorArtCount} were on the market before the priority date, ${s.ftoCount} came later or are in development.` : `No formulation meets every element; ${s.watchCount} are near-misses on amounts or pH.`}

| Formulation | Name | First marketed | Position |
|---|---|---|---|
${rows}

**Recommendation: ${s.recommendation}.** ${s.recommendation === "File third-party observation" ? "Our pre-priority products appear to anticipate claim 1 — file observations with evidence of the composition (sample analysis, SDS) before examination concludes." : s.recommendation === "Consider opposition" ? "Pre-priority Wella products support an opposition within the 9-month window; this also clears the later products." : s.recommendation === "FTO review" ? "Request an FTO opinion and prepare a design-around for the affected products." : "Keep on watch for claim amendments during prosecution."}

_Offline mode — connect an API key for full analysis._`;
  }
  if (/meeting|briefing|talking points|decision/.test(q)) {
    const items = cycleSummary().filter((r) => r.screening.risk === "High");
    return `**December monitoring meeting — decisions needed (${items.length})**

| Document | Applicant | Overlap | Recommendation |
|---|---|---|---|
${items.map((r) => `| ${r.patent.number} | ${r.patent.applicant} | ${r.screening.highCount} formulations (${r.screening.priorArtCount} prior art) | ${r.screening.recommendation} |`).join("\n")}

Suggested order: start with granted documents (opposition deadlines and FTO), then the third-party observation candidates, then the watch list.

_Offline mode — connect an API key for full analysis._`;
  }
  const rows = getWeekScreening(CURRENT_WEEK).sort(byRisk).filter((r) => r.screening.risk === "High");
  return `**Week ${CURRENT_WEEK}: ${getWeekScreening(CURRENT_WEEK).length} new documents screened, ${rows.length} high risk.**

| Document | Hits (prior art) | Action |
|---|---|---|
${rows.map((r) => `| ${r.patent.number} · ${r.patent.applicant.split(/[ ,]/)[0]} | ${r.screening.highCount} (${r.screening.priorArtCount}) | ${r.screening.recommendation} |`).join("\n")}

The two most urgent: **EP 4 805 912 B1** (Henkel, granted — our Lightening Paste 9+ launched after their priority; opposition window to 9 Sep 2027) and **EP 4 812 337 A1** (L'Oréal — our ME+ Base A has been on the market since 2018, a strong third-party observation case).

_Offline mode — connect an API key for full analysis._`;
}
