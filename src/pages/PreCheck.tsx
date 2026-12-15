import { Check, Download, FileSignature, Lightbulb, Loader2, Plus, ShieldCheck, ShieldAlert, Sparkles, Trash2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Badge, Button, Card, CardTitle, CoverageBar, ElementIcon, Input, Modal, Panel, PanelHeader, Select, Td, Th, cx, downloadDoc, fmtDate } from "../components/ui";
import { CATEGORIES } from "../data/catalog";
import { screenFormulation } from "../data/engine";
import { getFormulation, getFormulations } from "../data/formulations";
import { getPatents } from "../data/patents";
import type { Category, ClaimElement, ElementResult, Ingredient, Patent } from "../data/types";
import { WELLA_IP_MANAGER, useAssistantContext, useStore } from "../store";

interface Draft {
  name: string;
  category: Category;
  ph: number;
  ingredients: Ingredient[];
}

const EXAMPLES: Draft[] = [
  {
    name: "Project AURA – lab batch 15",
    category: "Permanent colour",
    ph: 9.7,
    ingredients: [
      { inci: "Aqua", pct: 74.6 },
      { inci: "Cetearyl Alcohol", pct: 11 },
      { inci: "Ethanolamine", pct: 3.5 },
      { inci: "Ceteareth-25", pct: 2.5 },
      { inci: "Glycerin", pct: 2 },
      { inci: "2-Methoxymethyl-p-Phenylenediamine", pct: 1.4 },
      { inci: "Maleic Acid", pct: 1.0 },
      { inci: "Arginine", pct: 0.8 },
      { inci: "Parfum", pct: 0.4 },
      { inci: "2-Amino-4-Hydroxyethylaminoanisole Sulfate", pct: 0.3 },
      { inci: "Sodium Sulfite", pct: 0.3 },
      { inci: "Ascorbic Acid", pct: 0.2 },
    ],
  },
  {
    name: "Bond-protect lightener prototype LT-2027-03",
    category: "Lightener",
    ph: 10.4,
    ingredients: [
      { inci: "Potassium Persulfate", pct: 28 },
      { inci: "Paraffinum Liquidum", pct: 21 },
      { inci: "Sodium Silicate", pct: 12 },
      { inci: "Ammonium Persulfate", pct: 9 },
      { inci: "Sodium Metasilicate", pct: 3.5 },
      { inci: "Silica", pct: 1.5 },
      { inci: "Bis-Aminopropyl Diglycol Dimaleate", pct: 1.2 },
      { inci: "Guar Gum", pct: 1 },
    ],
  },
  {
    name: "Acidic bond mask concept BM-11",
    category: "Bond care",
    ph: 3.8,
    ingredients: [
      { inci: "Aqua", pct: 87.2 },
      { inci: "Cetearyl Alcohol", pct: 4.5 },
      { inci: "Glycerin", pct: 2.5 },
      { inci: "Behentrimonium Chloride", pct: 2 },
      { inci: "Succinic Acid", pct: 1.2 },
      { inci: "Citric Acid", pct: 1 },
      { inci: "Phenoxyethanol", pct: 0.6 },
      { inci: "Glycine", pct: 0.5 },
      { inci: "Panthenol", pct: 0.5 },
    ],
  },
];

type Result = { patent: Patent; results: ElementResult[]; coverage: number };

function designArounds(p: Patent, results: ElementResult[], draft: Draft) {
  const out: { score: number; text: string }[] = [];
  for (const el of p.claims[0].elements) {
    const r = results.find((x) => x.elementId === el.id);
    if (!r || r.status === "not") continue;
    out.push(...suggestionFor(el, draft));
  }
  return out
    .sort((a, b) => a.score - b.score)
    .slice(0, 3)
    .map((x) => x.text);
}

const r2 = (x: number) => Math.round(x * 100) / 100;

function suggestionFor(el: ClaimElement, draft: Draft): { score: number; text: string }[] {
  if (el.kind === "ph") {
    const target = draft.ph - el.min < el.max - draft.ph ? r2(el.min - 0.2) : r2(el.max + 0.2);
    return [{ score: 1, text: `Shift pH outside the claimed ${el.min}–${el.max} (currently ${draft.ph}), e.g. to ${target} — usually the least disruptive change; check lift/colour performance.` }];
  }
  if (el.kind === "absent") return [{ score: 1, text: `The claim requires the absence of ${el.anyOf.join("/")} — a low level (e.g. 0.3%) takes the draft outside the claim.` }];
  if (el.kind === "ingredient") {
    const hits = draft.ingredients.filter((i) => el.anyOf.includes(i.inci));
    if (!hits.length) return [];
    const total = r2(hits.reduce((s, h) => s + h.pct, 0));
    const name = hits.map((h) => h.inci).join(" + ");
    const res: { score: number; text: string }[] = [];
    if (el.min != null && total < el.min * 3) res.push({ score: 2, text: `Reduce ${name} below ${el.min} wt% (currently ${total}%).` });
    if (el.max != null && total > el.max * 0.6) res.push({ score: 2, text: `Raise ${name} above ${el.max} wt% (currently ${total}%), if the formulation allows.` });
    res.push({
      score: el.anyOf.length === 1 ? 3 : 4,
      text:
        el.anyOf.length === 1
          ? `Replace ${name} with a functional alternative — the claim names this compound specifically.`
          : `Replace ${name} with an alternative outside the claimed group (${el.anyOf.join(", ")}).`,
    });
    return res;
  }
  return [];
}

export default function PreCheck() {
  const store = useStore();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [draft, setDraft] = useState<Draft>(EXAMPLES[0]);
  const [phase, setPhase] = useState<"idle" | "running" | "done">("idle");
  const [step, setStep] = useState(0);
  const [results, setResults] = useState<Result[]>([]);
  const [idf, setIdf] = useState(false);
  const patents = getPatents();
  const allInci = useMemo(() => [...new Set(getFormulations().flatMap((f) => f.ingredients.map((i) => i.inci)))].sort(), []);

  useEffect(() => {
    const from = params.get("from");
    const f = from && getFormulation(from);
    if (f) {
      setDraft({ name: `${f.id} · ${f.name}`, category: f.category, ph: f.ph, ingredients: f.ingredients.map((i) => ({ ...i })) });
      setPhase("idle");
    }
  }, [params]);

  const STEPS = ["Normalising INCI names", `Searching ${patents.length.toLocaleString("en-GB")} monitored documents + landscape`, "Mapping claim elements to the draft", "Scoring and suggesting design-arounds"];
  const run = () => {
    setPhase("running");
    setStep(0);
    let i = 0;
    const tick = () => {
      i++;
      setStep(i);
      if (i < STEPS.length) setTimeout(tick, 550);
      else {
        setResults(screenFormulation({ category: draft.category, ph: draft.ph, ingredients: draft.ingredients.filter((x) => x.inci.trim()) }, patents).slice(0, 12));
        setPhase("done");
      }
    };
    setTimeout(tick, 500);
  };

  const update = (fn: (d: Draft) => Draft) => {
    setDraft(fn);
    if (phase === "done") setPhase("idle");
  };

  const full = results.filter((r) => r.coverage === 1);

  useAssistantContext(
    `R&D Pre-check · ${draft.name}`,
    `User is running an R&D pre-check on a draft formulation "${draft.name}" (${draft.category}, pH ${draft.ph}): ${draft.ingredients.map((i) => `${i.inci} ${i.pct}%`).join(", ")}.${phase === "done" ? ` Results: ${full.length} documents read on it fully, ${results.length - full.length} near-misses: ${results.map((r) => r.patent.number).join(", ")}.` : ""}`,
    [
      "Run a patent pre-check on this draft and explain the results",
      "What is the least disruptive design-around for this draft?",
      "Is there white space near this formulation that we could protect?",
    ],
  );

  return (
    <Panel className="flex h-full flex-col overflow-hidden">
      <PanelHeader
        title="R&D Pre-check"
        sub="Check a draft formulation against new and existing patents before it goes to the lab — FTO by design"
        right={
          <Select
            value=""
            onChange={(v) => {
              const ex = EXAMPLES.find((e) => e.name === v);
              if (ex) {
                setDraft(ex);
                setPhase("idle");
              }
            }}
            options={[{ value: "", label: "Load example draft…" }, ...EXAMPLES.map((e) => ({ value: e.name, label: e.name }))]}
          />
        }
      />
      <div className="scroll-thin min-h-0 flex-1 overflow-y-auto px-5 pb-5">
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.2fr)]">
          <Card className="self-start overflow-hidden">
            <CardTitle right={<span className="text-[12px] text-muted">Total {Math.round(draft.ingredients.reduce((s, i) => s + (Number(i.pct) || 0), 0) * 10) / 10}%</span>}>Draft formulation</CardTitle>
            <div className="grid grid-cols-[1fr_84px] gap-2 px-4 pt-3">
              <Input value={draft.name} onChange={(e) => update((d) => ({ ...d, name: e.target.value }))} placeholder="Draft name" className="col-span-2" />
              <Select value={draft.category} onChange={(v) => update((d) => ({ ...d, category: v as Category }))} options={CATEGORIES} />
              <Input type="number" step="0.1" value={draft.ph} onChange={(e) => update((d) => ({ ...d, ph: Number(e.target.value) }))} title="pH" />
            </div>
            <datalist id="pc-inci">
              {allInci.map((i) => (
                <option key={i} value={i} />
              ))}
            </datalist>
            <table className="mt-3 w-full border-collapse">
              <thead>
                <tr>
                  <Th>INCI</Th>
                  <Th className="w-[100px]">wt%</Th>
                  <Th className="w-[40px]" />
                </tr>
              </thead>
              <tbody>
                {draft.ingredients.map((ing, i) => (
                  <tr key={i} className="bg-white">
                    <Td className="py-1.5">
                      <input
                        list="pc-inci"
                        value={ing.inci}
                        onChange={(e) => update((d) => ({ ...d, ingredients: d.ingredients.map((x, j) => (j === i ? { ...x, inci: e.target.value } : x)) }))}
                        className="h-8 w-full rounded-md border border-transparent px-2 text-[13px] outline-none hover:border-line focus:border-brand"
                      />
                    </Td>
                    <Td className="py-1.5">
                      <input
                        type="number"
                        step="0.1"
                        value={ing.pct}
                        onChange={(e) => update((d) => ({ ...d, ingredients: d.ingredients.map((x, j) => (j === i ? { ...x, pct: Number(e.target.value) } : x)) }))}
                        className="h-8 w-full rounded-md border border-transparent px-2 text-right text-[13px] tabular-nums outline-none hover:border-line focus:border-brand"
                      />
                    </Td>
                    <Td className="py-1.5">
                      <button className="text-faint hover:text-red-600" onClick={() => update((d) => ({ ...d, ingredients: d.ingredients.filter((_, j) => j !== i) }))}>
                        <Trash2 size={14} />
                      </button>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="flex items-center justify-between gap-2 px-4 py-3">
              <Button size="sm" variant="ghost" onClick={() => update((d) => ({ ...d, ingredients: [...d.ingredients, { inci: "", pct: 0.1 }] }))}>
                <Plus size={14} /> Add ingredient
              </Button>
              <Button variant="primary" onClick={run} disabled={phase === "running"}>
                {phase === "running" ? <Loader2 size={15} className="animate-spin" /> : <ShieldCheck size={15} />} Run pre-check
              </Button>
            </div>
          </Card>

          <div className="flex min-w-0 flex-col gap-3">
            {phase === "idle" && (
              <Card className="flex flex-col items-center px-6 py-14 text-center">
                <ShieldCheck size={36} strokeWidth={1.4} className="text-brand" />
                <div className="mt-3 text-[15px] font-semibold">Check freedom to operate before the lab work starts</div>
                <p className="mt-1 max-w-[440px] text-[13px] text-muted">
                  Ankar maps the draft's ingredients, amounts and pH against the claim elements of {patents.length.toLocaleString("en-GB")} monitored documents, including this week's publications, and suggests design-arounds.
                </p>
              </Card>
            )}
            {phase === "running" && (
              <Card className="px-5 py-5">
                {STEPS.map((s, i) => (
                  <div key={s} className={cx("flex items-center gap-2 py-1 text-[13px]", i > step && "text-faint")}>
                    {i < step ? <Check size={14} className="text-emerald-600" /> : i === step ? <Loader2 size={14} className="animate-spin text-brand" /> : <span className="h-3.5 w-3.5 rounded-full border border-line-strong" />}
                    {s}
                  </div>
                ))}
              </Card>
            )}
            {phase === "done" && (
              <>
                <div
                  className={cx(
                    "fadein flex flex-wrap items-center gap-3 rounded-xl border px-4 py-3 text-[13.5px]",
                    full.length ? "border-red-200 bg-red-50 text-red-900" : results.length ? "border-amber-200 bg-amber-50 text-amber-900" : "border-emerald-200 bg-emerald-50 text-emerald-900",
                  )}
                >
                  {full.length ? <ShieldAlert size={18} /> : <ShieldCheck size={18} />}
                  <span className="min-w-[260px] flex-1">
                    {full.length ? (
                      <>
                        <b className="font-semibold">{full.length} document{full.length > 1 ? "s" : ""} read on this draft</b> ({full.filter((r) => r.patent.granted).length} granted). Review the design-arounds before scale-up.
                      </>
                    ) : results.length ? (
                      <>
                        <b className="font-semibold">No literal overlap</b>, but {results.length} near-miss{results.length > 1 ? "es" : ""} on amounts or pH.
                      </>
                    ) : (
                      <>
                        <b className="font-semibold">Clear</b> — no monitored document reads on this draft.
                      </>
                    )}
                  </span>
                  <div className="flex gap-2">
                    <Button size="sm" onClick={() => store.askAssistant(`Explain the pre-check results for "${draft.name}" and recommend the least disruptive design-around.`)}>
                      <Sparkles size={14} /> Ask Assistant
                    </Button>
                    <Button size="sm" variant="primary" onClick={() => setIdf(true)}>
                      <FileSignature size={14} /> Draft invention disclosure
                    </Button>
                  </div>
                </div>
                {results.map((r) => {
                  const da = designArounds(r.patent, r.results, draft);
                  return (
                    <Card key={r.patent.id} className="fadein overflow-hidden">
                      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-4 py-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <button onClick={() => navigate(`/monitoring/${r.patent.id}`)} className="font-semibold hover:text-brand">
                              {r.patent.number}
                            </button>
                            <Badge tone={r.patent.granted ? "green" : "blue"}>{r.patent.granted ? "Granted" : "Pending"}</Badge>
                            {r.patent.week === 50 && <Badge tone="violet">New this week</Badge>}
                          </div>
                          <div className="text-[12.5px] text-muted">
                            {r.patent.applicant} · {r.patent.title} · priority {fmtDate(r.patent.priorityDate)}
                          </div>
                        </div>
                        <CoverageBar value={r.coverage} />
                      </div>
                      <table className="w-full border-collapse">
                        <tbody>
                          {r.patent.claims[0].elements.map((el) => {
                            const res = r.results.find((x) => x.elementId === el.id)!;
                            return (
                              <tr key={el.id} className="bg-white">
                                <Td className="w-[45%] py-1.5 text-[12.5px]">{el.text}</Td>
                                <Td className="py-1.5 text-[12.5px] text-muted">{res.evidence}</Td>
                                <Td className="w-[128px] py-1.5">
                                  <ElementIcon status={res.status} />
                                </Td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                      {da.length > 0 && (
                        <div className="bg-panel px-4 py-2.5">
                          <div className="mb-1 flex items-center gap-1.5 text-[12.5px] font-semibold">
                            <Lightbulb size={14} className="text-amber-500" /> Design-around options
                          </div>
                          <ul className="list-disc pl-5 text-[12.5px] text-[#3a3a44]">
                            {da.map((d) => (
                              <li key={d}>{d}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </Card>
                  );
                })}
              </>
            )}
          </div>
        </div>
      </div>
      {idf && <IdfModal draft={draft} results={results} onClose={() => setIdf(false)} />}
    </Panel>
  );
}

function IdfModal({ draft, results, onClose }: { draft: Draft; results: Result[]; onClose: () => void }) {
  const { toast } = useStore();
  const html = `<h1>Invention Disclosure Form — draft</h1>
<p><b>Working title:</b> ${draft.name}<br/><b>Category:</b> ${draft.category}<br/><b>Submitted by:</b> R&D (prepared with Ankar)<br/><b>IP contact:</b> ${WELLA_IP_MANAGER}</p>
<h2>1. Technical problem</h2><p>[Describe the performance gap addressed by this ${draft.category.toLowerCase()} — e.g. fibre damage, colour fastness, odour, stability.]</p>
<h2>2. Proposed solution</h2><p>A ${draft.category.toLowerCase()} at pH ${draft.ph} comprising:</p>
<table><tr><th>INCI</th><th>wt%</th></tr>${draft.ingredients.map((i) => `<tr><td>${i.inci}</td><td>${i.pct}</td></tr>`).join("")}</table>
<h2>3. Closest prior art identified by pre-check</h2><ul>${results.length ? results.slice(0, 5).map((r) => `<li>${r.patent.number} (${r.patent.applicant}) — ${r.patent.title}; claim coverage ${Math.round(r.coverage * 100)}%</li>`).join("") : "<li>No monitored document reads on the draft.</li>"}</ul>
<h2>4. Differentiation</h2><p>[Explain what distinguishes the draft from the documents above — features absent from their claims, unexpected effects, data.]</p>
<h2>5. Supporting data available</h2><p>[Lab results, consumer tests, stability data.]</p>
<p><i>Draft generated from the R&D pre-check. Complete sections 1, 4 and 5 before sending to the IP team.</i></p>`;
  return (
    <Modal
      open
      onClose={onClose}
      title="Invention disclosure — draft"
      width={820}
      footer={
        <>
          <Button onClick={() => downloadDoc(`IDF_${draft.name.replace(/\W+/g, "_")}.doc`, "Invention Disclosure Form", html)}>
            <Download size={15} /> Export .doc
          </Button>
          <Button
            variant="primary"
            onClick={() => {
              toast(`Invention disclosure sent to ${WELLA_IP_MANAGER}`);
              onClose();
            }}
          >
            Send to IP team
          </Button>
        </>
      }
    >
      <div className="md px-7 py-5 [&_h1]:text-[18px] [&_h2]:mt-5 [&_h2]:text-[14.5px]" dangerouslySetInnerHTML={{ __html: html }} />
    </Modal>
  );
}
