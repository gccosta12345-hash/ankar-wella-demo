import { OFFLINE_NOTE, scripted } from "../../server/offline";
import { SYSTEM } from "../../server/prompt";
import { TOOLS, TOOL_LABELS, runTool } from "../../server/tools";
import { claudeUse } from "./platform";

// The Assistant inside a claude.ai artifact: Claude answers on the viewer's own account through
// the artifact `sample` capability, calling the same workspace tools, which run here in the page.

export type AssistantEvent = { t: string; [k: string]: unknown };
type Turn = { role: "user" | "assistant"; content: string };
type SampleTool = { name: string; description: string; inputSchema?: unknown; execute(input: Record<string, unknown>): unknown };
type SampleFn = ((input: Turn[], opts: { tools?: SampleTool[]; onText?: (u: { text: string; delta: string }) => void; signal?: AbortSignal; cache?: false }) => Promise<{ text: string; truncated: boolean }>) & {
  limits(): Promise<{ tools?: { maxCount: number } }>;
};

const ARTIFACT_RULES = `${SYSTEM}

## Format
Reply in GitHub-flavoured markdown. The workspace tools are available as page functions; call them for every fact about patents, formulations, products or screening results.`;

const MAX_RESULT = 30000;

async function offline(prompt: string, ctx: { label?: string; detail?: string }, emit: (e: AssistantEvent) => void) {
  emit({ t: "mode", mode: "offline" });
  emit({ t: "tool", label: "Reading workspace data" });
  await new Promise((r) => setTimeout(r, 400));
  emit({ t: "text", v: scripted(prompt, ctx).replace(OFFLINE_NOTE, "allow this artifact to use Claude for live answers") });
}

export async function askInArtifact(args: {
  prompt: string;
  ctx: { label?: string; detail?: string };
  history: unknown[];
  emit: (e: AssistantEvent) => void;
}) {
  const { prompt, ctx, emit } = args;
  const history = (args.history as Turn[]).filter((t) => t && (t.role === "user" || t.role === "assistant") && typeof t.content === "string" && t.content);
  const sample = await claudeUse<SampleFn>("sample");
  if (!sample) return offline(prompt, ctx, emit);

  const limits = await sample.limits().catch(() => null);
  const tools: SampleTool[] | undefined = limits?.tools
    ? TOOLS.slice(0, limits.tools.maxCount).map((t) => ({
        name: t.name,
        description: (t.description ?? "").slice(0, 1000),
        inputSchema: t.input_schema,
        execute(input: Record<string, unknown>) {
          emit({ t: "tool", label: TOOL_LABELS[t.name]?.(input ?? {}) ?? t.name });
          const json = JSON.stringify(runTool(t.name, input)); // a ToolInputError throws back to Claude
          return json.length > MAX_RESULT ? json.slice(0, MAX_RESULT) + " …(truncated: ask for a narrower query)" : json;
        },
      }))
    : undefined;

  const userTurn = `${ctx.label || ctx.detail ? `<ui_context>\n${ctx.label ?? ""}\n${ctx.detail ?? ""}\n</ui_context>\n\n` : ""}${prompt}`;
  const turns: Turn[] = [{ role: "user", content: ARTIFACT_RULES }, ...history.slice(-12), { role: "user", content: userTurn }];

  let streamed = false;
  try {
    const { text, truncated } = await sample(turns, {
      tools,
      cache: false,
      onText: ({ delta }) => {
        if (!streamed) emit({ t: "mode", mode: "live", model: "Claude (your claude.ai account)" });
        streamed = true;
        emit({ t: "text", v: delta });
      },
    });
    if (truncated) emit({ t: "error", message: "The answer was cut short. Try asking for less at a time." });
    emit({ t: "history", messages: [...history, { role: "user", content: userTurn }, { role: "assistant", content: text }] });
  } catch (err) {
    const e = err as { code?: string; text?: string };
    const permanent = ["not_granted", "sampling_disabled", "not_declared", "capability_disabled", "capability_removed", "tools_unavailable"];
    if (!streamed && e.code && permanent.includes(e.code)) return offline(prompt, ctx, emit);
    const copy: Record<string, string> = {
      rate_limited: "Claude is busy or your usage limit was reached. Try again in a moment.",
      session_expired: "Your claude.ai session expired. Sign in again and retry.",
      refused: "Claude declined this request. Try rephrasing it.",
      empty_completion: "Claude returned no answer. Try a simpler question.",
      prompt_too_large: "That conversation got too long. Clear it in Assistant settings and ask again.",
    };
    emit({ t: "error", message: copy[e.code ?? ""] ?? "The answer was interrupted. Try again." });
  }
}
