import { AlertTriangle, BellRing, Check, CheckCircle2, Clock, FileText, Loader2, Plus, RefreshCw, Scale, Search, ShieldAlert } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Avatar, Badge, Button, Card, Input, Modal, Pager, Panel, PanelHeader, RecBadge, RiskBadge, Select, Stat, StatusBadge, Tabs, Td, Th, cx, fmtDate } from "../components/ui";
import { DOMAIN_OWNERS } from "../data/catalog";
import { FORMULATION_COUNT, getFormulation } from "../data/formulations";
import { ALERT_PROFILES, CURRENT_WEEK, WEEKS, weekLabel } from "../data/patents";
import { byRisk, getWeekScreening } from "../data/screening";
import type { Risk } from "../data/types";
import { CURRENT_USER, STATUSES, useAssistantContext, useStore } from "../store";

const PAGE = 25;

export default function Monitoring() {
  const navigate = useNavigate();
  const store = useStore();
  const [week, setWeek] = useState(CURRENT_WEEK);
  const [risk, setRisk] = useState<"All" | Risk>("All");
  const [q, setQ] = useState("");
  const [profile, setProfile] = useState("All alert profiles");
  const [status, setStatus] = useState("All statuses");
  const [page, setPage] = useState(0);
  const [alertsOpen, setAlertsOpen] = useState(false);
  const [rerun, setRerun] = useState<number | null>(null);
  const [completed, setCompleted] = useState("Wed 9 Dec 2026, 06:12 CET");

  const rows = useMemo(() => getWeekScreening(week).sort(byRisk), [week]);
  const counts = useMemo(() => {
    const c = { High: 0, Watch: 0, Low: 0 } as Record<Risk, number>;
    rows.forEach((r) => c[r.screening.risk]++);
    return c;
  }, [rows]);
  const granted = rows.filter((r) => r.patent.granted).length;
  const priorArt = rows.filter((r) => r.screening.risk === "High" && r.screening.priorArtCount > 0).length;
  const fto = rows.filter((r) => r.screening.risk === "High" && r.screening.ftoCount > 0).length;
  const implicated = new Set(rows.flatMap((r) => r.screening.matches.filter((m) => m.coverage === 1).map((m) => m.formulationId))).size;

  const filtered = rows.filter((r) => {
    if (risk !== "All" && r.screening.risk !== risk) return false;
    if (profile !== "All alert profiles" && r.patent.alertProfile !== profile) return false;
    if (status !== "All statuses" && store.statusOf(r.patent.id) !== status) return false;
    if (q) {
      const s = q.toLowerCase();
      if (!(r.patent.number.toLowerCase().includes(s) || r.patent.title.toLowerCase().includes(s) || r.patent.applicant.toLowerCase().includes(s))) return false;
    }
    return true;
  });
  const pages = Math.ceil(filtered.length / PAGE);
  const visible = filtered.slice(page * PAGE, page * PAGE + PAGE);
  useEffect(() => setPage(0), [week, risk, q, profile, status]);

  useAssistantContext(
    `Patent Monitoring · ${weekLabel(week)}`,
    `User is on the Patent Monitoring inbox for ${weekLabel(week)} (week ${week} of 2026): ${rows.length} new documents, ${counts.High} high risk, ${counts.Watch} watch.`,
    [
      "Summarise this week's high-risk patents and what we should do",
      "Which of these are third-party observation candidates?",
      "Which granted patents create FTO risk for products on the market?",
      "Draft an email to domain owners asking them to review this week's high-risk items",
    ],
  );

  const STEPS = [
    `Fetching alert results (${ALERT_PROFILES.length} profiles · EP, WO, US, DE, CN, JP, KR)`,
    `Parsing claims of ${rows.length} documents into claim elements`,
    `Normalising INCI names and concentration ranges`,
    `Screening against ${FORMULATION_COUNT.toLocaleString("en-GB")} formulations`,
    "Classifying prior art vs. FTO by launch and priority dates",
    "Routing to domain owners",
  ];
  useEffect(() => {
    if (rerun == null) return;
    if (rerun >= STEPS.length) {
      setCompleted("just now");
      store.toast(`Screening complete · ${rows.length} documents × ${FORMULATION_COUNT.toLocaleString("en-GB")} formulations`);
      const t = setTimeout(() => setRerun(null), 900);
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => setRerun((x) => (x == null ? x : x + 1)), 650 + rerun * 120);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rerun]);

  return (
    <Panel className="flex h-full flex-col overflow-hidden">
      <PanelHeader
        title="Patent Monitoring"
        sub="New publications and grants from your alerts, screened automatically against Wella's formulation library"
        right={
          <>
            <Select value={String(week)} onChange={(v) => setWeek(Number(v))} options={WEEKS.slice().reverse().map((w) => ({ value: String(w), label: weekLabel(w) + (w === CURRENT_WEEK ? " (latest)" : "") }))} />
            <Button onClick={() => setAlertsOpen(true)}>
              <BellRing size={15} /> Alerts
            </Button>
            <Button variant="primary" onClick={() => setRerun(0)} disabled={rerun != null}>
              <RefreshCw size={15} className={cx(rerun != null && "animate-spin")} /> Re-run screening
            </Button>
          </>
        }
      />
      <div className="scroll-thin min-h-0 flex-1 overflow-y-auto px-5 pb-5">
        {rerun != null ? (
          <Card className="mb-4 px-4 py-3">
            <div className="mb-2 flex items-center gap-2 text-[13.5px] font-semibold">
              <Loader2 size={15} className={cx("text-brand", rerun < STEPS.length && "animate-spin")} /> Screening agent running
            </div>
            <div className="grid grid-cols-2 gap-x-6 gap-y-1">
              {STEPS.map((s, i) => (
                <div key={s} className={cx("flex items-center gap-2 text-[12.5px]", i > rerun ? "text-faint" : "text-ink")}>
                  {i < rerun ? <Check size={13} className="text-emerald-600" /> : i === rerun ? <Loader2 size={13} className="animate-spin text-brand" /> : <span className="h-[13px] w-[13px] rounded-full border border-line-strong" />}
                  {s}
                </div>
              ))}
            </div>
          </Card>
        ) : (
          <div className="mb-4 flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/60 px-4 py-2.5 text-[13px]">
            <CheckCircle2 size={16} className="shrink-0 text-emerald-600" />
            <span>
              <b className="font-semibold">Automated screening complete</b> · {rows.length} documents × {FORMULATION_COUNT.toLocaleString("en-GB")} formulations · completed {week === CURRENT_WEEK ? completed : "on alert delivery"} ·
              routed to {new Set(rows.filter((r) => r.screening.risk !== "Low").map((r) => DOMAIN_OWNERS[r.patent.domain])).size} domain owners
            </span>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-5">
          <Stat label="New documents" icon={<FileText size={14} />} value={rows.length} sub={`${rows.length - granted} published · ${granted} granted`} />
          <Stat label="High risk" icon={<ShieldAlert size={14} />} value={counts.High} tone="red" sub={`${implicated} formulations with literal overlap`} />
          <Stat label="Watch" icon={<AlertTriangle size={14} />} value={counts.Watch} tone="amber" sub="Near-miss on amounts or pH" />
          <Stat label="Prior-art hits" icon={<Scale size={14} />} value={priorArt} tone="violet" sub={`TPO / opposition candidates · ${fto} with FTO exposure`} />
          <Stat label="Manual triage avoided" icon={<Clock size={14} />} value={`~${Math.round((rows.length * 11) / 60)} h`} tone="green" sub={`${counts.Low} low-relevance docs auto-cleared`} />
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="text-[12.5px] font-medium text-muted">Alert profiles:</span>
          {ALERT_PROFILES.map((p) => {
            const n = rows.filter((r) => r.patent.alertProfile === p.name).length;
            const active = profile === p.name;
            return (
              <button
                key={p.id}
                onClick={() => setProfile(active ? "All alert profiles" : p.name)}
                className={cx("rounded-lg border px-2.5 py-1 text-[12.5px]", active ? "border-brand bg-brand-softer text-brand" : "border-line bg-white hover:bg-[#f4f4f7]")}
              >
                {p.name} <span className="text-faint tabular-nums">{n}</span>
              </button>
            );
          })}
        </div>

        <Card className="mt-4 overflow-hidden">
          <div className="flex flex-wrap items-center gap-2 border-b border-line px-3 py-2.5">
            <Tabs
              value={risk}
              onChange={setRisk}
              items={[
                { value: "All", label: `All ${rows.length}` },
                { value: "High", label: `High ${counts.High}` },
                { value: "Watch", label: `Watch ${counts.Watch}` },
                { value: "Low", label: `Low ${counts.Low}` },
              ]}
            />
            <div className="relative ml-auto">
              <Search size={15} className="absolute top-2.5 left-2.5 text-faint" />
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search number, title, applicant" className="w-[260px] pl-8" />
            </div>
            <Select value={status} onChange={setStatus} options={["All statuses", ...STATUSES]} />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse">
              <thead>
                <tr>
                  <Th className="w-[74px]">Risk</Th>
                  <Th>Document</Th>
                  <Th>Wella formulations hit</Th>
                  <Th>Recommendation</Th>
                  <Th>Owner</Th>
                  <Th>Status</Th>
                </tr>
              </thead>
              <tbody>
                {visible.map(({ patent: p, screening: s }) => {
                  const top = s.matches[0] && getFormulation(s.matches[0].formulationId);
                  return (
                    <tr key={p.id} onClick={() => navigate(`/monitoring/${p.id}`)} className="cursor-pointer bg-white hover:bg-[#f7f8fc]">
                      <Td>
                        <RiskBadge risk={s.risk} />
                      </Td>
                      <Td className="max-w-[340px] min-w-[220px]">
                        <div className="flex items-center gap-1.5 font-medium">
                          {p.number}
                          {store.isCritical(p.id) && <Badge tone="red">Critical</Badge>}
                        </div>
                        <div className="line-clamp-1 text-[12.5px] text-muted">{p.title}</div>
                        <div className="text-[12px] text-faint">
                          <span className="font-medium text-[#55555f]">{p.applicant}</span> · {p.granted ? "Granted" : "Published"} {fmtDate(p.pubDate)}
                        </div>
                      </Td>
                      <Td className="max-w-[230px]">
                        {s.risk === "Low" ? (
                          <span className="text-[12.5px] text-faint">No overlap</span>
                        ) : (
                          <>
                            <div className="text-[12.5px]">
                              {s.highCount > 0 && <b className="font-semibold text-red-600">{s.highCount} literal overlap</b>}
                              {s.highCount > 0 && s.watchCount > 0 && " · "}
                              {s.watchCount > 0 && <span className="text-amber-700">{s.watchCount} near-miss</span>}
                            </div>
                            {top && <div className="truncate text-[12px] text-muted">{top.id} · {top.name}</div>}
                          </>
                        )}
                      </Td>
                      <Td className="max-w-[170px]">
                        <RecBadge rec={s.recommendation} className="whitespace-normal" />
                      </Td>
                      <Td className="whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5 text-[12.5px]">
                          <Avatar name={store.ownerOf(p.id)} size={20} />
                          {store.ownerOf(p.id).replace("Dr. ", "").split(" ")[0]}
                        </span>
                      </Td>
                      <Td>
                        <StatusBadge status={store.statusOf(p.id)} />
                      </Td>
                    </tr>
                  );
                })}
                {!visible.length && (
                  <tr>
                    <Td colSpan={6} className="py-10 text-center text-muted">No documents match these filters.</Td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <Pager page={page} pages={pages} onPage={setPage} total={filtered.length} label="documents" />
        </Card>
      </div>
      <AlertsModal open={alertsOpen} onClose={() => setAlertsOpen(false)} />
    </Panel>
  );
}

function AlertsModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { toast } = useStore();
  const [profiles, setProfiles] = useState(ALERT_PROFILES.map((p) => ({ ...p, active: true })));
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [query, setQuery] = useState("");
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Monitoring alerts"
      width={860}
      footer={
        <>
          <span className="mr-auto text-[12.5px] text-muted">Coverage: EP, WO, US, DE, CN, JP, KR · new publications and grants · results auto-screened on arrival</span>
          <Button onClick={onClose}>Close</Button>
        </>
      }
    >
      <div className="flex flex-col gap-3 p-5">
        {profiles.map((p, i) => (
          <Card key={p.id} className="px-4 py-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="text-[14px] font-semibold">{p.name}</span>
                <Badge tone="gray">{p.frequency}</Badge>
                <span className="inline-flex items-center gap-1 text-[12px] text-muted">
                  <Avatar name={p.owner} size={18} /> {p.owner}
                </span>
              </div>
              <label className="flex cursor-pointer items-center gap-2 text-[12.5px] text-muted">
                <input type="checkbox" checked={p.active} onChange={() => setProfiles((ps) => ps.map((x, j) => (j === i ? { ...x, active: !x.active } : x)))} />
                Active
              </label>
            </div>
            <code className="mt-2 block rounded-lg bg-[#f4f4f8] px-3 py-2 text-[12px] leading-relaxed whitespace-pre-wrap text-[#3c3c46]">{p.query}</code>
          </Card>
        ))}
        {adding ? (
          <Card className="flex flex-col gap-2 px-4 py-3">
            <Input placeholder="Alert name, e.g. Competitor · Olaplex" value={name} onChange={(e) => setName(e.target.value)} />
            <textarea
              placeholder={`Boolean query, e.g. PA=(Olaplex) AND (hair OR keratin*)`}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="min-h-[70px] rounded-lg border border-line-strong px-3 py-2 font-mono text-[12.5px] outline-none focus:border-brand"
            />
            <div className="flex justify-end gap-2">
              <Button onClick={() => setAdding(false)}>Cancel</Button>
              <Button
                variant="primary"
                disabled={!name.trim()}
                onClick={() => {
                  setProfiles((ps) => [...ps, { id: name, name, query: query || "(hair OR keratin*)", categories: [], frequency: "Weekly", owner: CURRENT_USER.name, active: true }]);
                  setAdding(false);
                  setName("");
                  setQuery("");
                  toast("Alert created · results will be screened automatically");
                }}
              >
                Create alert
              </Button>
            </div>
          </Card>
        ) : (
          <Button variant="soft" onClick={() => setAdding(true)}>
            <Plus size={15} /> New alert
          </Button>
        )}
      </div>
    </Modal>
  );
}
