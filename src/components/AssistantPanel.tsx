import { ArrowUp, BookOpen, Check, Lightbulb, Loader2, MessagesSquare, Mic, PanelRightClose, Settings, Sparkles, Trash2 } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { askInArtifact } from "../lib/artifactAssistant";
import { IS_ARTIFACT } from "../lib/platform";
import { useStore } from "../store";
import { cx, IconButton } from "./ui";

interface Step {
  label: string;
  done: boolean;
}
type Msg = { role: "user"; text: string } | { role: "assistant"; text: string; steps: Step[]; error?: string; pending: boolean };

type Mode = "live" | "offline" | "unknown";

const CODE_KEY = "ankar-wella-demo-code";
const storedCode = () => {
  try {
    return localStorage.getItem(CODE_KEY) ?? "";
  } catch {
    return "";
  }
};

export function AssistantPanel({ wide }: { wide?: boolean }) {
  const { setAssistantOpen, context, pendingPrompt, consumePrompt } = useStore();
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [history, setHistory] = useState<unknown[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState<Mode>("unknown");
  const [model, setModel] = useState("");
  const [locked, setLocked] = useState(false);
  const [code, setCode] = useState(storedCode);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [showTips, setShowTips] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const historyRef = useRef(history);
  historyRef.current = history;

  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight });
  }, [msgs]);

  const send = useCallback(
    async (prompt: string) => {
      const text = prompt.trim();
      if (!text || busy) return;
      setBusy(true);
      setInput("");
      setMsgs((m) => [...m, { role: "user", text }, { role: "assistant", text: "", steps: [], pending: true }]);
      const patch = (fn: (a: Extract<Msg, { role: "assistant" }>) => Extract<Msg, { role: "assistant" }>) =>
        setMsgs((m) => {
          const copy = m.slice();
          const last = copy[copy.length - 1];
          if (last?.role === "assistant") copy[copy.length - 1] = fn(last);
          return copy;
        });
      const onEvent = (ev: { t: string; [k: string]: unknown }) => {
        if (ev.t === "text") patch((a) => ({ ...a, text: a.text + String(ev.v), steps: a.steps.map((s) => ({ ...s, done: true })) }));
        else if (ev.t === "tool") patch((a) => ({ ...a, steps: [...a.steps.map((s) => ({ ...s, done: true })), { label: String(ev.label), done: false }] }));
        else if (ev.t === "mode") {
          setMode(ev.mode as Mode);
          setLocked(!!ev.locked);
          if (ev.model) setModel(String(ev.model));
        } else if (ev.t === "history") setHistory(ev.messages as unknown[]);
        else if (ev.t === "error") patch((a) => ({ ...a, error: String(ev.message) }));
      };
      try {
        if (IS_ARTIFACT) {
          await askInArtifact({ prompt: text, ctx: { label: context.label, detail: context.detail }, history: historyRef.current, emit: onEvent });
          return;
        }
        const res = await fetch("/api/assistant", {
          method: "POST",
          headers: { "Content-Type": "application/json", ...(storedCode() ? { "X-Demo-Code": storedCode() } : {}) },
          body: JSON.stringify({ history: historyRef.current, prompt: text, context: { label: context.label, detail: context.detail } }),
        });
        if (!res.body) throw new Error(`Assistant unavailable (${res.status})`);
        const reader = res.body.getReader();
        const dec = new TextDecoder();
        let buf = "";
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          buf += dec.decode(value, { stream: true });
          let nl;
          while ((nl = buf.indexOf("\n")) >= 0) {
            const line = buf.slice(0, nl).trim();
            buf = buf.slice(nl + 1);
            if (line) onEvent(JSON.parse(line));
          }
        }
      } catch (e) {
        patch((a) => ({ ...a, error: e instanceof Error ? e.message : String(e) }));
      } finally {
        patch((a) => ({ ...a, pending: false, steps: a.steps.map((s) => ({ ...s, done: true })) }));
        setBusy(false);
      }
    },
    [busy, context.label, context.detail],
  );

  useEffect(() => {
    if (pendingPrompt && !busy) {
      const p = consumePrompt();
      if (p) send(p);
    }
  }, [pendingPrompt, busy, consumePrompt, send]);

  const suggestions = context.suggestions.length ? context.suggestions : ["Summarise this week's high-risk patents", "Which formulations are most exposed this month?"];

  return (
    <section className="flex h-full min-w-0 flex-col rounded-2xl border border-line bg-panel">
      <div className="flex h-[60px] shrink-0 items-center justify-between px-5">
        <div className="relative flex items-center gap-2">
          <h2 className="text-[17px] font-semibold">Assistant</h2>
          <IconButton title="Assistant settings" onClick={() => setSettingsOpen((o) => !o)}>
            <Settings size={17} strokeWidth={1.8} />
          </IconButton>
          {settingsOpen && (
            <div className="fadein absolute top-10 left-0 z-30 w-[300px] rounded-xl border border-line bg-white p-4 text-[13px] shadow-xl">
              <div className="mb-2 font-semibold">Assistant settings</div>
              <Row k="Mode" v={mode === "live" ? (IS_ARTIFACT ? "Live (your Claude account)" : "Live (Claude API)") : mode === "offline" ? "Offline – scripted demo answers" : "Not connected yet"} />
              {model && <Row k="Model" v={model} />}
              {locked && (
                <form
                  className="mt-3 rounded-lg bg-amber-50 p-2.5 ring-1 ring-amber-200"
                  onSubmit={(e) => {
                    e.preventDefault();
                    try {
                      localStorage.setItem(CODE_KEY, code.trim());
                    } catch {
                      /* private mode: the code just won't persist */
                    }
                    setMsgs([]);
                    setHistory([]);
                    setMode("unknown");
                    setLocked(false);
                    setSettingsOpen(false);
                  }}
                >
                  <div className="mb-1.5 text-[12px] text-amber-800">Enter the demo access code to use live Claude answers.</div>
                  <div className="flex gap-1.5">
                    <input
                      type="password"
                      value={code}
                      onChange={(e) => setCode(e.target.value)}
                      placeholder="Access code"
                      className="h-8 min-w-0 flex-1 rounded-md border border-line bg-white px-2 text-[12.5px] outline-none focus:border-brand"
                    />
                    <button className="h-8 rounded-md bg-brand px-2.5 text-[12.5px] font-medium text-white hover:bg-brand-hover">Unlock</button>
                  </div>
                </form>
              )}
              <Row k="Workspace data" v="Monitoring results, 10,412 formulations, Mintel products, Wella portfolio" />
              <button
                className="mt-3 inline-flex items-center gap-1.5 text-[12.5px] text-red-600 hover:underline"
                onClick={() => {
                  setMsgs([]);
                  setHistory([]);
                  setSettingsOpen(false);
                }}
              >
                <Trash2 size={13} /> Clear conversation
              </button>
            </div>
          )}
          {mode === "offline" && <span className="rounded-md bg-amber-50 px-1.5 py-0.5 text-[11px] font-medium text-amber-700 ring-1 ring-amber-200">Offline mode</span>}
        </div>
        <IconButton title="Hide assistant" onClick={() => setAssistantOpen(false)}>
          <PanelRightClose size={17} strokeWidth={1.8} />
        </IconButton>
      </div>

      <div ref={scroller} className="scroll-thin min-h-0 flex-1 overflow-y-auto px-5">
        {msgs.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center pb-10 text-center">
            <MessagesSquare size={38} strokeWidth={1.4} className="text-ink" />
            <p className="mt-4 text-[18px] leading-snug text-ink">
              Start a conversation
              <br />
              with the assistant
            </p>
            <div className={cx("mt-6 flex flex-wrap justify-center gap-2", wide ? "max-w-[680px]" : "max-w-[360px]")}>
              {suggestions.slice(0, wide ? 4 : 3).map((s) => (
                <button key={s} onClick={() => send(s)} className="flex items-center gap-1.5 rounded-xl border border-line bg-white px-3 py-1.5 text-left text-[13.5px] font-medium text-ink hover:bg-[#f4f4f7]">
                  <Sparkles size={14} className="shrink-0 text-brand" />
                  {s}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className={cx("mx-auto flex flex-col gap-5 py-3", wide && "max-w-[820px]")}>
            {msgs.map((m, i) =>
              m.role === "user" ? (
                <div key={i} className="fadein ml-10 self-end rounded-2xl rounded-br-md bg-[#e9e9ef] px-3.5 py-2 text-[14px] whitespace-pre-wrap">
                  {m.text}
                </div>
              ) : (
                <div key={i} className="fadein">
                  {m.steps.length > 0 && (
                    <div className="mb-2 flex flex-col gap-1">
                      {m.steps.map((s, j) => (
                        <div key={j} className="flex items-center gap-1.5 text-[12.5px] text-muted">
                          {s.done ? <Check size={13} className="text-emerald-600" /> : <Loader2 size={13} className="animate-spin text-brand" />}
                          {s.label}
                        </div>
                      ))}
                    </div>
                  )}
                  {m.text ? (
                    <div className="md">
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>{m.text}</ReactMarkdown>
                    </div>
                  ) : m.pending && m.steps.length === 0 ? (
                    <div className="flex items-center gap-2 text-[13px] text-muted">
                      <Loader2 size={14} className="animate-spin" /> Thinking…
                    </div>
                  ) : null}
                  {m.error && <div className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-[12.5px] text-red-700">{m.error}</div>}
                </div>
              ),
            )}
          </div>
        )}
      </div>

      <div className="shrink-0 px-5 pt-2 pb-2">
        <div className={cx("mx-auto", wide ? "max-w-[830px]" : "")}>
          {showTips && (
            <div className="fadein mb-2 flex flex-wrap gap-1.5">
              {suggestions.map((s) => (
                <button
                  key={s}
                  onClick={() => {
                    setShowTips(false);
                    send(s);
                  }}
                  className="rounded-lg border border-line bg-white px-2.5 py-1 text-[12.5px] hover:bg-[#f4f4f7]"
                >
                  {s}
                </button>
              ))}
            </div>
          )}
          <div className="rounded-2xl border border-line bg-white px-4 pt-3 pb-2.5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
            {context.label && (
              <div className="mb-1.5 inline-flex max-w-full items-center gap-1 truncate rounded-md bg-brand-softer px-1.5 py-0.5 text-[11.5px] text-brand">Context: {context.label}</div>
            )}
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  send(input);
                }
              }}
              rows={input.split("\n").length > 2 ? 4 : 2}
              placeholder="Ask the assistant anything..."
              className="w-full resize-none bg-transparent text-[14.5px] outline-none placeholder:text-[#8b8b95]"
            />
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1 text-[#6b6b76]">
                <IconButton title="Workspace sources">
                  <BookOpen size={17} strokeWidth={1.7} />
                </IconButton>
                <IconButton title="Suggestions" onClick={() => setShowTips((s) => !s)}>
                  <Lightbulb size={17} strokeWidth={1.7} />
                </IconButton>
              </div>
              <div className="flex items-center gap-2">
                <IconButton title="Dictate">
                  <Mic size={17} strokeWidth={1.7} />
                </IconButton>
                <button
                  onClick={() => send(input)}
                  disabled={!input.trim() || busy}
                  className="grid h-9 w-9 place-items-center rounded-full bg-brand text-white transition-opacity disabled:opacity-40"
                  title="Send"
                >
                  {busy ? <Loader2 size={16} className="animate-spin" /> : <ArrowUp size={17} />}
                </button>
              </div>
            </div>
          </div>
          <p className="mt-1.5 text-center text-[12px] text-muted">
            Ankar uses AI. Verify outputs. <span className="underline">Learn more</span>
          </p>
        </div>
      </div>
    </section>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex gap-2 py-0.5">
      <span className="w-[92px] shrink-0 text-muted">{k}</span>
      <span>{v}</span>
    </div>
  );
}
