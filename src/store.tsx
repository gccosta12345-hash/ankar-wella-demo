import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { DOMAIN_OWNERS } from "./data/catalog";
import { CURRENT_WEEK, getPatent } from "./data/patents";
import { getScreening } from "./data/screening";

export type PatentStatus = "New" | "In review" | "On watch" | "TPO drafted" | "Opposition prep" | "FTO opinion requested" | "Actioned" | "Dismissed";

export const STATUSES: PatentStatus[] = ["New", "In review", "On watch", "TPO drafted", "Opposition prep", "FTO opinion requested", "Actioned", "Dismissed"];

export interface Comment {
  author: string;
  role: string;
  at: string;
  text: string;
}

// The signed-in user shown in the app. Wella's IP manager is a separate person in the demo data.
export const CURRENT_USER = { name: "Gustavo Costa", initials: "GC", role: "Ankar" };
export const WELLA_IP_MANAGER = "Isilay Keser";

const SEED_COMMENTS: Record<string, Comment[]> = {
  EP4812337A1: [
    {
      author: "Dr. Katrin Vogel",
      role: "Domain owner · Hair colour",
      at: "2026-12-09T14:22:00Z",
      text: "Claim 1 reads directly on our ME+ Base A (WF-PC-01188) — 0.8% maleic acid, 4.5% MEA, pH 9.8. That base has been on the market since March 2018, so well before their 2023 priority. Batch records and launch documentation are available from Darmstadt.",
    },
  ],
  EP4805912B1: [
    {
      author: "Dr. Marco Bianchi",
      role: "Domain owner · Lighteners",
      at: "2026-12-09T16:05:00Z",
      text: "Our Lightening Paste 9+ Bond-Protect launched Sept 2022 — after their May 2021 priority. The 2019 feasibility work (WF-LT-00412) was never published. We need an FTO opinion and should look for prior art for an opposition.",
    },
  ],
};

interface Persisted {
  status: Record<string, PatentStatus>;
  critical: string[];
  owners: Record<string, string>;
  comments: Record<string, Comment[]>;
  agenda: Record<string, boolean>;
  decisions: Record<string, string>;
}

const KEY = "ankar-wella-demo-v1";
const empty: Persisted = { status: {}, critical: [], owners: {}, comments: {}, agenda: {}, decisions: {} };

function load(): Persisted {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? { ...empty, ...JSON.parse(raw) } : empty;
  } catch {
    return empty;
  }
}

export function defaultStatus(id: string): PatentStatus {
  const p = getPatent(id);
  if (!p) return "New";
  if (p.week === CURRENT_WEEK) return id === "EP4812337A1" || id === "EP4805912B1" ? "In review" : "New";
  const s = getScreening(id);
  return s.risk === "High" ? "Actioned" : s.risk === "Watch" ? "On watch" : "Dismissed";
}

export interface Toast {
  id: number;
  text: string;
}

interface Store {
  statusOf: (id: string) => PatentStatus;
  setStatus: (id: string, s: PatentStatus) => void;
  isCritical: (id: string) => boolean;
  toggleCritical: (id: string) => void;
  ownerOf: (id: string) => string;
  setOwner: (id: string, o: string) => void;
  commentsOf: (id: string) => Comment[];
  addComment: (id: string, c: Comment) => void;
  onAgenda: (id: string) => boolean;
  setAgenda: (id: string, v: boolean) => void;
  decisionOf: (id: string) => string | undefined;
  setDecision: (id: string, d: string) => void;
  reset: () => void;
  // assistant
  assistantOpen: boolean;
  setAssistantOpen: (v: boolean) => void;
  askAssistant: (prompt: string) => void;
  pendingPrompt: string | null;
  consumePrompt: () => string | null;
  context: { label: string; detail: string; suggestions: string[] };
  setContext: (c: { label: string; detail: string; suggestions: string[] }) => void;
  // toasts
  toasts: Toast[];
  toast: (text: string) => void;
}

const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<Persisted>(load);
  const [assistantOpen, setAssistantOpen] = useState(true);
  const [pendingPrompt, setPendingPrompt] = useState<string | null>(null);
  const [context, setContext] = useState({ label: "", detail: "", suggestions: [] as string[] });
  const [toasts, setToasts] = useState<Toast[]>([]);
  const toastId = useRef(0);

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(data));
    } catch {
      /* storage unavailable (private mode, sandboxed frame): state lasts for this visit */
    }
  }, [data]);

  const toast = useCallback((text: string) => {
    const id = ++toastId.current;
    setToasts((t) => [...t, { id, text }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3200);
  }, []);

  const store = useMemo<Store>(
    () => ({
      statusOf: (id) => data.status[id] ?? defaultStatus(id),
      setStatus: (id, s) => setData((d) => ({ ...d, status: { ...d.status, [id]: s } })),
      isCritical: (id) => data.critical.includes(id),
      toggleCritical: (id) =>
        setData((d) => ({ ...d, critical: d.critical.includes(id) ? d.critical.filter((x) => x !== id) : [...d.critical, id] })),
      ownerOf: (id) => data.owners[id] ?? (getPatent(id) ? DOMAIN_OWNERS[getPatent(id)!.domain] : "Unassigned"),
      setOwner: (id, o) => setData((d) => ({ ...d, owners: { ...d.owners, [id]: o } })),
      commentsOf: (id) => [...(SEED_COMMENTS[id] ?? []), ...(data.comments[id] ?? [])],
      addComment: (id, c) => setData((d) => ({ ...d, comments: { ...d.comments, [id]: [...(d.comments[id] ?? []), c] } })),
      onAgenda: (id) => {
        if (id in data.agenda) return data.agenda[id];
        const p = getPatent(id);
        return !!p && p.week >= 49 && getScreening(id).risk !== "Low";
      },
      setAgenda: (id, v) => setData((d) => ({ ...d, agenda: { ...d.agenda, [id]: v } })),
      decisionOf: (id) => data.decisions[id],
      setDecision: (id, v) => setData((d) => ({ ...d, decisions: { ...d.decisions, [id]: v } })),
      reset: () => setData(empty),
      assistantOpen,
      setAssistantOpen,
      askAssistant: (prompt) => {
        setAssistantOpen(true);
        setPendingPrompt(prompt);
      },
      pendingPrompt,
      consumePrompt: () => {
        const p = pendingPrompt;
        setPendingPrompt(null);
        return p;
      },
      context,
      setContext,
      toasts,
      toast,
    }),
    [data, assistantOpen, pendingPrompt, context, toasts, toast],
  );

  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}

export function useStore() {
  const s = useContext(Ctx);
  if (!s) throw new Error("StoreProvider missing");
  return s;
}

/** Pages call this to tell the Assistant what the user is looking at. */
export function useAssistantContext(label: string, detail: string, suggestions: string[]) {
  const { setContext } = useStore();
  const key = label + "|" + detail + "|" + suggestions.join("|");
  useEffect(() => {
    setContext({ label, detail, suggestions });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
}
