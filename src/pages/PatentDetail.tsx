import { ArrowLeft, CalendarPlus, Copy, Download, Flag, MessageSquarePlus, Sparkles, Wand2, XCircle } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  Avatar,
  Badge,
  Button,
  Card,
  CardTitle,
  CoverageBar,
  ElementIcon,
  Modal,
  Panel,
  RecBadge,
  RelationBadge,
  RiskBadge,
  Select,
  StatusBadge,
  Td,
  Th,
  cx,
  downloadDoc,
  fmtDate,
} from "../components/ui";
import { DOMAINS } from "../data/catalog";
import { buildDraft, draftKindFor, relationInsight, whyItMatters, type DraftKind } from "../data/drafts";
import { oppositionDeadline } from "../data/engine";
import { getFormulation } from "../data/formulations";
import { getPatent } from "../data/patents";
import { getScreening } from "../data/screening";
import { CURRENT_USER, STATUSES, useAssistantContext, useStore, type PatentStatus } from "../store";

export default function PatentDetail() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const store = useStore();
  const patent = getPatent(id);
  const screening = useMemo(() => (patent ? getScreening(patent.id) : null), [patent]);
  const [selected, setSelected] = useState<string | null>(null);
  const [draft, setDraft] = useState<DraftKind | null>(null);
  const [comment, setComment] = useState("");
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    setSelected(screening?.matches[0]?.formulationId ?? null);
  }, [screening]);

  useAssistantContext(
    patent ? patent.number : "",
    patent && screening
      ? `User is viewing ${patent.number} (${patent.applicant}): "${patent.title}". Risk ${screening.risk}, recommendation "${screening.recommendation}". Selected formulation in the claim chart: ${selected ?? "none"}.`
      : "",
    patent
      ? [
          `Explain the risk ${patent.number} poses to Wella in plain language`,
          screening?.recommendation === "File third-party observation" ? `Draft the key arguments for a third-party observation against ${patent.number}` : `What are our options for ${patent.number}?`,
          `Suggest design-around options for the formulations hit by ${patent.number}`,
          `Which other documents this month claim similar subject-matter?`,
        ]
      : [],
  );

  if (!patent || !screening)
    return (
      <Panel className="grid h-full place-items-center">
        <div className="text-center text-muted">
          Document not found. <Link to="/monitoring" className="text-brand underline">Back to monitoring</Link>
        </div>
      </Panel>
    );

  const s = screening;
  const claim = patent.claims[0];
  const match = s.matches.find((m) => m.formulationId === selected) ?? s.matches[0];
  const form = match && getFormulation(match.formulationId);
  const insight = match && relationInsight(match, patent);
  const deadline = oppositionDeadline(patent);
  const status = store.statusOf(patent.id);
  const owners = DOMAINS.map((d) => d.owner).concat("Isilay Keser");
  const kind = draftKindFor(s, patent);
  const draftLabel = kind === "tpo" ? "Draft third-party observation" : kind === "opposition" ? "Draft opposition outline" : "Request FTO review";
  const matchesShown = showAll ? s.matches : s.matches.slice(0, 8);

  const events = [
    { at: `${fmtDate(patent.pubDate)} · 06:12`, text: `Received via alert “${patent.alertProfile}”` },
    { at: `${fmtDate(patent.pubDate)} · 06:14`, text: `Auto-screened against 10,412 formulations → ${s.risk} risk` },
    s.risk !== "Low" ? { at: `${fmtDate(patent.pubDate)} · 06:14`, text: `Routed to ${store.ownerOf(patent.id)} for domain review` } : null,
    ...store.commentsOf(patent.id).map((c) => ({ at: new Date(c.at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }), text: `${c.author} commented` })),
  ].filter(Boolean) as { at: string; text: string }[];

  return (
    <Panel className="flex h-full flex-col overflow-hidden">
      <div className="flex items-center justify-between gap-3 px-5 pt-4">
        <button onClick={() => navigate(-1)} className="inline-flex items-center gap-1.5 text-[13px] text-muted hover:text-ink">
          <ArrowLeft size={15} /> Patent Monitoring
        </button>
        <div className="flex items-center gap-2">
          <Select value={status} onChange={(v) => store.setStatus(patent.id, v as PatentStatus)} options={STATUSES} className="h-8" />
          <Select value={store.ownerOf(patent.id)} onChange={(v) => store.setOwner(patent.id, v)} options={owners} className="h-8" />
        </div>
      </div>

      <div className="px-5 pt-3 pb-4">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-[20px] font-semibold tracking-tight">{patent.number}</h1>
          <RiskBadge risk={s.risk} />
          <Badge tone={patent.granted ? "green" : "blue"}>{patent.granted ? "Granted" : "Published application"}</Badge>
          <RecBadge rec={s.recommendation} />
          {store.isCritical(patent.id) && <Badge tone="red">Critical</Badge>}
          <StatusBadge status={status} />
        </div>
        <p className="mt-1 max-w-[980px] text-[15px] leading-snug">{patent.title}</p>
        <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-[12.5px] text-muted">
          <span>
            Applicant <b className="font-medium text-ink">{patent.applicant}</b>
          </span>
          <span>Published {fmtDate(patent.pubDate)}</span>
          <span>Priority {fmtDate(patent.priorityDate)}</span>
          <span>Filed {fmtDate(patent.filingDate)}</span>
          <span>IPC {patent.ipc.join(", ")}</span>
          <span>Family: {patent.family} members</span>
          <span>Alert: {patent.alertProfile}</span>
          {deadline && <span className="font-medium text-violet-700">Opposition period ends {fmtDate(deadline)}</span>}
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {s.risk !== "Low" && (
            <Button variant="primary" onClick={() => setDraft(kind)}>
              <Wand2 size={15} /> {draftLabel}
            </Button>
          )}
          <Button
            variant={store.isCritical(patent.id) ? "danger" : "outline"}
            onClick={() => {
              store.toggleCritical(patent.id);
              store.toast(store.isCritical(patent.id) ? "Critical flag removed" : "Flagged as critical · domain owner notified");
            }}
          >
            <Flag size={15} /> {store.isCritical(patent.id) ? "Critical" : "Flag critical"}
          </Button>
          <Button
            onClick={() => {
              const v = !store.onAgenda(patent.id);
              store.setAgenda(patent.id, v);
              store.toast(v ? "Added to December monitoring meeting" : "Removed from meeting agenda");
            }}
          >
            <CalendarPlus size={15} /> {store.onAgenda(patent.id) ? "On Dec meeting agenda ✓" : "Add to Dec meeting"}
          </Button>
          <Button onClick={() => store.askAssistant(`Give me a concise risk briefing on ${patent.number} for Wella, including which formulations are affected and what we should do.`)}>
            <Sparkles size={15} /> Ask Assistant
          </Button>
          {status !== "Dismissed" && (
            <Button
              variant="ghost"
              onClick={() => {
                store.setStatus(patent.id, "Dismissed");
                store.toast("Dismissed · reason logged");
              }}
            >
              <XCircle size={15} /> Dismiss
            </Button>
          )}
        </div>
      </div>

      <div className="scroll-thin min-h-0 flex-1 overflow-y-auto px-5 pb-5">
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
          <div className="flex min-w-0 flex-col gap-4">
            <Card>
              <CardTitle
                right={
                  s.matches.length ? (
                    <Select
                      value={match?.formulationId ?? ""}
                      onChange={setSelected}
                      className="h-8 max-w-[260px]"
                      options={s.matches.map((m) => ({ value: m.formulationId, label: `${m.formulationId} · ${getFormulation(m.formulationId)!.name}` }))}
                    />
                  ) : undefined
                }
              >
                <span className="whitespace-nowrap">Claim chart · claim 1{form ? ` vs ${form.id}` : ""}</span>
              </CardTitle>
              <table className="w-full border-collapse">
                <thead>
                  <tr>
                    <Th className="w-[44px]">#</Th>
                    <Th>Claim 1 element</Th>
                    <Th>{form ? `Evidence in ${form.id}` : "Closest evidence"}</Th>
                    <Th className="w-[128px]">{match?.relation === "prior-art" ? "Disclosure" : "Literal presence"}</Th>
                  </tr>
                </thead>
                <tbody>
                  {claim.elements.map((el, i) => {
                    const r = match?.results.find((x) => x.elementId === el.id);
                    return (
                      <tr key={el.id} className="bg-white">
                        <Td className="font-medium text-muted">1.{String.fromCharCode(97 + i)}</Td>
                        <Td>{el.text}</Td>
                        <Td className={cx(!r && "text-faint")}>{r ? r.evidence : el.kind === "novel" ? "Not found in any Wella formulation" : "—"}</Td>
                        <Td>
                          <ElementIcon status={r ? r.status : "not"} mode={match?.relation === "prior-art" ? "disclosure" : "presence"} />
                        </Td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {match && form && insight && (
                <div className="flex flex-col gap-2 p-4">
                  <div className="flex flex-wrap items-center gap-2 text-[13px]">
                    <b className="font-semibold">{match.coverage === 1
                        ? match.relation === "prior-art"
                          ? "Every element disclosed — potential anticipation"
                          : "Every element literally present"
                        : "Near-miss — amount or pH outside the claimed range"}</b>
                    <RelationBadge relation={match.relation} />
                    <span className="text-muted">
                      {form.name} · {form.status}
                      {form.firstMarketed ? ` since ${fmtDate(form.firstMarketed)}` : ` · created ${fmtDate(form.created)}`}
                    </span>
                  </div>
                  <div
                    className={cx(
                      "rounded-lg px-3 py-2.5 text-[13px] leading-relaxed",
                      insight.tone === "violet" ? "bg-violet-50 text-violet-900" : insight.tone === "red" ? "bg-red-50 text-red-900" : "bg-slate-100 text-slate-800",
                    )}
                  >
                    <b className="font-semibold">{insight.title}. </b>
                    {insight.text}
                  </div>
                </div>
              )}
            </Card>

            <Card className="overflow-hidden">
              <CardTitle right={<span className="text-[12.5px] text-muted">{s.highCount} literal overlap · {s.watchCount} near-miss</span>}>Matched Wella formulations</CardTitle>
              {s.matches.length ? (
                <>
                  <table className="w-full border-collapse">
                    <thead>
                      <tr>
                        <Th>Formulation</Th>
                        <Th>Status</Th>
                        <Th>Relation to priority date</Th>
                        <Th>Claim coverage</Th>
                      </tr>
                    </thead>
                    <tbody>
                      {matchesShown.map((m) => {
                        const f = getFormulation(m.formulationId)!;
                        return (
                          <tr key={m.formulationId} onClick={() => setSelected(m.formulationId)} className={cx("cursor-pointer", m.formulationId === match?.formulationId ? "bg-brand-softer" : "bg-white hover:bg-[#f7f8fc]")}>
                            <Td>
                              <div className="font-medium">{f.id}</div>
                              <div className="text-[12.5px] text-muted">{f.name}</div>
                            </Td>
                            <Td>
                              <div className="text-[12.5px]">{f.status}</div>
                              <div className="text-[12px] text-faint">{f.firstMarketed ? `since ${fmtDate(f.firstMarketed)}` : `created ${fmtDate(f.created)}`}</div>
                            </Td>
                            <Td>
                              <RelationBadge relation={m.relation} />
                            </Td>
                            <Td>
                              <CoverageBar value={m.coverage} />
                            </Td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                  {s.matches.length > 8 && (
                    <button onClick={() => setShowAll((x) => !x)} className="w-full py-2.5 text-[13px] font-medium text-brand hover:bg-panel">
                      {showAll ? "Show fewer" : `Show all ${s.matches.length} matches`}
                    </button>
                  )}
                </>
              ) : (
                <div className="px-4 py-6 text-[13px] text-muted">No formulation meets all elements of claim 1. At least one element (marked “Absent”) is absent from all 10,412 formulations.</div>
              )}
            </Card>

            <Card>
              <CardTitle>All claims</CardTitle>
              <div className="flex flex-col gap-2.5 px-4 py-3 text-[13px] leading-relaxed">
                {patent.claims.map((c) => (
                  <p key={c.num}>
                    <b className="font-semibold">{c.num}.</b> {c.text}
                    {c.independent && c.num > 1 && <Badge className="ml-1.5" tone="gray">independent</Badge>}
                  </p>
                ))}
              </div>
            </Card>
          </div>

          <div className="flex min-w-0 flex-col gap-4">
            <Card>
              <CardTitle icon={<Sparkles size={15} className="text-brand" />}>Why this matters to Wella</CardTitle>
              <p className="px-4 py-3 text-[13.5px] leading-relaxed">{whyItMatters(patent, s)}</p>
            </Card>
            <Card>
              <CardTitle>Abstract</CardTitle>
              <p className="px-4 py-3 text-[13px] leading-relaxed text-[#3a3a44]">{patent.abstract}</p>
            </Card>
            <Card>
              <CardTitle right={<span className="text-[12px] text-muted">{store.commentsOf(patent.id).length}</span>}>Domain owner review</CardTitle>
              <div className="flex flex-col gap-3 px-4 py-3">
                {store.commentsOf(patent.id).map((c, i) => (
                  <div key={i} className="flex gap-2.5">
                    <Avatar name={c.author} size={28} />
                    <div className="min-w-0">
                      <div className="text-[13px]">
                        <b className="font-semibold">{c.author}</b> <span className="text-[12px] text-faint">· {c.role}</span>
                      </div>
                      <p className="mt-0.5 text-[13px] leading-relaxed text-[#33333d]">{c.text}</p>
                    </div>
                  </div>
                ))}
                {!store.commentsOf(patent.id).length && <p className="text-[13px] text-muted">No comments yet. {s.risk !== "Low" && `Awaiting review by ${store.ownerOf(patent.id)}.`}</p>}
                <div className="flex gap-2">
                  <input
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="Add a comment or @mention a domain owner"
                    className="h-9 min-w-0 flex-1 rounded-lg border border-line-strong px-3 text-[13px] outline-none focus:border-brand"
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && comment.trim()) {
                        store.addComment(patent.id, { author: CURRENT_USER.name, role: CURRENT_USER.role, at: new Date().toISOString(), text: comment.trim() });
                        setComment("");
                      }
                    }}
                  />
                  <Button
                    onClick={() => {
                      if (!comment.trim()) return;
                      store.addComment(patent.id, { author: CURRENT_USER.name, role: CURRENT_USER.role, at: new Date().toISOString(), text: comment.trim() });
                      setComment("");
                    }}
                  >
                    <MessageSquarePlus size={15} />
                  </Button>
                </div>
              </div>
            </Card>
            <Card>
              <CardTitle>Activity</CardTitle>
              <ol className="flex flex-col gap-2 px-4 py-3">
                {events.map((e, i) => (
                  <li key={i} className="flex gap-2.5 text-[12.5px]">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#b5b5c0]" />
                    <span className="w-[120px] shrink-0 text-faint">{e.at}</span>
                    <span>{e.text}</span>
                  </li>
                ))}
              </ol>
            </Card>
          </div>
        </div>
      </div>
      {draft && <DraftModal kind={draft} patentId={patent.id} onClose={() => setDraft(null)} />}
    </Panel>
  );
}

function DraftModal({ kind, patentId, onClose }: { kind: DraftKind; patentId: string; onClose: () => void }) {
  const store = useStore();
  const patent = getPatent(patentId)!;
  const doc = useMemo(() => buildDraft(kind, patent, getScreening(patentId)), [kind, patent, patentId]);
  const [phase, setPhase] = useState(0);
  useEffect(() => {
    const t = setTimeout(() => setPhase(1), 1100);
    return () => clearTimeout(t);
  }, []);
  return (
    <Modal
      open
      onClose={onClose}
      title={doc.title}
      width={900}
      footer={
        <>
          <span className="mr-auto text-[12px] text-muted">Generated from the claim chart and formulation records. Review before filing.</span>
          <Button
            onClick={() => {
              navigator.clipboard?.writeText(new DOMParser().parseFromString(doc.html, "text/html").body.innerText);
              store.toast("Copied to clipboard");
            }}
          >
            <Copy size={15} /> Copy
          </Button>
          <Button onClick={() => downloadDoc(doc.filename, doc.title, doc.html)}>
            <Download size={15} /> Export .doc
          </Button>
          <Button
            onClick={() => {
              onClose();
              store.askAssistant(`Review the ${kind === "tpo" ? "third-party observation" : kind === "opposition" ? "opposition outline" : "FTO review request"} for ${patent.number}: strengthen the arguments and list what evidence we still need.`);
            }}
          >
            <Sparkles size={15} /> Refine with Assistant
          </Button>
          <Button
            variant="primary"
            onClick={() => {
              store.setStatus(patentId, kind === "tpo" ? "TPO drafted" : kind === "opposition" ? "Opposition prep" : "FTO opinion requested");
              store.toast("Saved to case file · status updated");
              onClose();
            }}
          >
            Save to case
          </Button>
        </>
      }
    >
      {phase === 0 ? (
        <div className="flex flex-col gap-3 p-6">
          {[80, 95, 60, 90, 70, 85].map((w, i) => (
            <div key={i} className="shimmer h-3.5 rounded" style={{ width: `${w}%` }} />
          ))}
        </div>
      ) : (
        <div className="fadein md px-7 py-5 [&_h1]:text-[18px] [&_h2]:mt-5 [&_h2]:text-[14.5px]" dangerouslySetInnerHTML={{ __html: doc.html }} />
      )}
    </Modal>
  );
}
