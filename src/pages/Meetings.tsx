import { CalendarDays, Download, Send, Sparkles, Users, Video } from "lucide-react";
import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { Avatar, Badge, Button, Card, CardTitle, Panel, PanelHeader, RecBadge, RiskBadge, Select, Stat, Td, Th, downloadDoc, fmtDate } from "../components/ui";
import { DOMAINS, DOMAIN_OWNERS } from "../data/catalog";
import { getFormulation } from "../data/formulations";
import { CYCLE_WEEKS, byRisk, getWeekScreening } from "../data/screening";
import { useAssistantContext, useStore } from "../store";

const DECISIONS = ["— Decision —", "File TPO", "Oppose", "Request FTO opinion", "Design-around", "Keep on watch", "No action"];

const PAST = [
  { date: "2026-11-18", reviewed: 812, decisions: 9, items: ["TPO filed: EP 4 761 902 A1 (L'Oréal) — Wella colour base prior art", "Opposition approved: EP 4 702 118 B1 (Henkel) — budget €45k", "FTO opinion: US 12,301,554 B2 (Kao) — design-around agreed for bond serum", "6 items kept on watch"] },
  { date: "2026-10-21", reviewed: 794, decisions: 7, items: ["TPO filed: WO 2026/151204 A1 (Coty)", "FTO opinion: EP 4 688 031 B1 (Hoyu) — not infringed (pH outside range)", "5 items kept on watch"] },
];

export default function Meetings() {
  const store = useStore();
  const navigate = useNavigate();
  const rows = useMemo(() => CYCLE_WEEKS.flatMap((w) => getWeekScreening(w)).sort(byRisk), []);
  const agenda = rows.filter((r) => store.onAgenda(r.patent.id));
  const critical = agenda.filter((r) => r.screening.risk === "High");
  const watch = agenda.filter((r) => r.screening.risk === "Watch");
  const reviewed = (id: string) => store.commentsOf(id).length > 0 || !["New"].includes(store.statusOf(id));

  useAssistantContext(
    "Monitoring Meeting · December 2026",
    `User is preparing the monthly patent monitoring meeting (Wed 16 Dec 2026). Agenda: ${critical.length} high-risk items and ${watch.length} watch items from weeks ${CYCLE_WEEKS.join(" and ")}.`,
    [
      "Prepare talking points for the December monitoring meeting",
      "Which agenda items still lack a domain owner review?",
      "Summarise the decisions we need to take, with recommended outcome for each",
    ],
  );

  const exportPack = () => {
    const html = `<h1>Patent Monitoring Meeting — December 2026</h1><p>Wednesday 16 December 2026, 10:00 CET · Microsoft Teams<br/>Prepared by Ankar for Wella IP</p>
<h2>Cycle summary</h2><p>${rows.length} new documents screened (weeks ${CYCLE_WEEKS.join(", ")}) against 10,412 formulations. ${critical.length} high-risk and ${watch.length} watch items on the agenda.</p>
<h2>1. Decisions required</h2><table><tr><th>Document</th><th>Applicant</th><th>Recommendation</th><th>Wella formulations</th><th>Owner</th><th>Decision</th></tr>${critical
      .map(
        (r) =>
          `<tr><td>${r.patent.number}<br/>${r.patent.title}</td><td>${r.patent.applicant}</td><td>${r.screening.recommendation}</td><td>${r.screening.highCount} overlap (${r.screening.priorArtCount} prior art, ${r.screening.ftoCount} FTO)</td><td>${store.ownerOf(r.patent.id)}</td><td>${store.decisionOf(r.patent.id) ?? ""}</td></tr>`,
      )
      .join("")}</table>
<h2>2. Watch list</h2><ul>${watch.map((r) => `<li>${r.patent.number} — ${r.patent.applicant}: ${r.patent.title}</li>`).join("")}</ul>`;
    downloadDoc("Wella_Patent_Monitoring_Dec2026.doc", "Patent Monitoring Meeting — December 2026", html);
  };

  return (
    <Panel className="flex h-full flex-col overflow-hidden">
      <PanelHeader
        title="Monitoring Meetings"
        sub="Monthly patent monitoring meeting pack, built automatically from the screening results and domain owner reviews"
        right={
          <>
            <Button onClick={() => store.toast(`Review reminders sent to ${new Set(agenda.filter((r) => !reviewed(r.patent.id)).map((r) => store.ownerOf(r.patent.id))).size} domain owners`)}>
              <Send size={15} /> Send review reminders
            </Button>
            <Button onClick={exportPack}>
              <Download size={15} /> Export pack
            </Button>
            <Button variant="primary" onClick={() => store.askAssistant("Prepare a one-page briefing for the December patent monitoring meeting: decisions needed, recommended outcome for each, and open reviews.")}>
              <Sparkles size={15} /> Generate briefing
            </Button>
          </>
        }
      />
      <div className="scroll-thin min-h-0 flex-1 overflow-y-auto px-5 pb-5">
        <Card className="mb-4 flex flex-wrap items-center gap-x-8 gap-y-2 px-5 py-4">
          <div>
            <div className="text-[16px] font-semibold">December 2026 Patent Monitoring Meeting</div>
            <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-muted">
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays size={14} /> Wed 16 Dec 2026, 10:00–11:30 CET
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Video size={14} /> Microsoft Teams
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Users size={14} /> IP team + 4 domain owners
              </span>
            </div>
          </div>
          <div className="ml-auto flex -space-x-1.5">
            {["Isilay Keser", ...DOMAINS.map((d) => d.owner)].map((n) => (
              <span key={n} className="rounded-full ring-2 ring-white">
                <Avatar name={n} size={30} />
              </span>
            ))}
          </div>
        </Card>

        <div className="mb-4 grid grid-cols-2 gap-3 xl:grid-cols-4">
          <Stat label="Documents this cycle" value={rows.length} sub={`Weeks ${CYCLE_WEEKS.join(" & ")} · all auto-screened`} />
          <Stat label="Decisions required" value={critical.length} tone="red" sub={`${critical.filter((r) => store.decisionOf(r.patent.id)).length} pre-decided`} />
          <Stat label="Watch items" value={watch.length} tone="amber" sub="Near-misses to track" />
          <Stat label="Owner reviews" value={`${agenda.filter((r) => reviewed(r.patent.id)).length}/${agenda.length}`} tone="green" sub="Completed before the meeting" />
        </div>

        <Card className="mb-4 overflow-hidden">
          <CardTitle>1 · Decisions required — high risk</CardTitle>
          <table className="w-full border-collapse">
            <thead>
              <tr>
                <Th>Document</Th>
                <Th>Wella formulations</Th>
                <Th>Recommendation</Th>
                <Th>Domain owner</Th>
                <Th>Decision</Th>
              </tr>
            </thead>
            <tbody>
              {critical.map(({ patent: p, screening: s }) => {
                const top = s.matches[0] && getFormulation(s.matches[0].formulationId);
                return (
                  <tr key={p.id} className="bg-white">
                    <Td className="max-w-[280px] min-w-[200px] cursor-pointer">
                      <div onClick={() => navigate(`/monitoring/${p.id}`)}>
                        <div className="flex items-center gap-1.5 font-medium hover:text-brand">
                          {p.number} {store.isCritical(p.id) && <Badge tone="red">Critical</Badge>}
                        </div>
                        <div className="line-clamp-2 text-[12.5px] text-muted">
                          {p.applicant} · {p.title}
                        </div>
                      </div>
                    </Td>
                    <Td className="max-w-[200px]">
                      <div className="text-[12.5px]">
                        <b className="font-semibold text-red-600">{s.highCount} overlap</b> · {s.priorArtCount} prior art · {s.ftoCount} FTO
                      </div>
                      {top && <div className="truncate text-[12px] text-muted">e.g. {top.id} · {top.name}</div>}
                    </Td>
                    <Td>
                      <RecBadge rec={s.recommendation} className="whitespace-normal" />
                    </Td>
                    <Td>
                      <div className="flex items-center gap-1.5 text-[12.5px] whitespace-nowrap">
                        <Avatar name={store.ownerOf(p.id)} size={20} />
                        {store.ownerOf(p.id).replace("Dr. ", "")}
                      </div>
                      <div className="mt-1">{reviewed(p.id) ? <Badge tone="green">Reviewed</Badge> : <Badge tone="amber">Review pending</Badge>}</div>
                    </Td>
                    <Td>
                      <Select
                        value={store.decisionOf(p.id) ?? DECISIONS[0]}
                        onChange={(v) => {
                          store.setDecision(p.id, v);
                          if (v !== DECISIONS[0]) store.toast(`Decision recorded: ${v} · ${p.number}`);
                        }}
                        options={DECISIONS}
                        className="h-8 w-[150px]"
                      />
                    </Td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>

        <div className="mb-4 grid grid-cols-1 gap-4 xl:grid-cols-[1.3fr_1fr]">
          <Card className="overflow-hidden">
            <CardTitle>2 · Watch list</CardTitle>
            <table className="w-full border-collapse">
              <tbody>
                {watch.map(({ patent: p, screening: s }) => (
                  <tr key={p.id} onClick={() => navigate(`/monitoring/${p.id}`)} className="cursor-pointer bg-white hover:bg-[#f7f8fc]">
                    <Td>
                      <RiskBadge risk={s.risk} />
                    </Td>
                    <Td>
                      <div className="font-medium">{p.number}</div>
                      <div className="line-clamp-1 text-[12px] text-muted">
                        {p.applicant} · {p.title}
                      </div>
                    </Td>
                    <Td className="text-[12.5px] whitespace-nowrap text-amber-700">{s.watchCount} near-miss</Td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
          <Card>
            <CardTitle>3 · Domain owner review progress</CardTitle>
            <div className="flex flex-col gap-3 px-4 py-3">
              {DOMAINS.map((d) => {
                const items = agenda.filter((r) => DOMAIN_OWNERS[r.patent.domain] === d.owner);
                const done = items.filter((r) => reviewed(r.patent.id)).length;
                return (
                  <div key={d.name}>
                    <div className="mb-1 flex items-center justify-between text-[13px]">
                      <span className="flex items-center gap-2">
                        <Avatar name={d.owner} size={22} />
                        <span>
                          <b className="font-medium">{d.owner}</b> <span className="text-muted">· {d.name}</span>
                        </span>
                      </span>
                      <span className="text-[12.5px] text-muted tabular-nums">
                        {done}/{items.length}
                      </span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-[#e8e8ee]">
                      <div className="h-full rounded-full bg-emerald-500" style={{ width: `${items.length ? (done / items.length) * 100 : 100}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>
        </div>

        <Card className="overflow-hidden">
          <CardTitle>Previous meetings · decision log</CardTitle>
          {PAST.map((m) => (
            <div key={m.date} className="border-b border-line px-4 py-3 last:border-0">
              <div className="flex items-center gap-3 text-[13.5px] font-semibold">
                {fmtDate(m.date)}
                <span className="text-[12.5px] font-normal text-muted">
                  {m.reviewed} documents · {m.decisions} decisions
                </span>
              </div>
              <ul className="mt-1 list-disc pl-5 text-[13px] text-[#3a3a44]">
                {m.items.map((i) => (
                  <li key={i}>{i}</li>
                ))}
              </ul>
            </div>
          ))}
        </Card>
      </div>
    </Panel>
  );
}
