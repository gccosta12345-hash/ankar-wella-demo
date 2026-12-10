import { CheckCircle2, Database, RefreshCw, Search, ShieldCheck } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Badge, Button, Card, CardTitle, CoverageBar, Drawer, Input, Pager, Panel, PanelHeader, RelationBadge, RiskBadge, Select, Stat, Td, Th, cx, fmtDate } from "../components/ui";
import { CATEGORIES } from "../data/catalog";
import { FORMULATION_COUNT, getFormulation, getFormulations } from "../data/formulations";
import { getPatent } from "../data/patents";
import { getExposureIndex, getScreening } from "../data/screening";
import { useAssistantContext, useStore } from "../store";

const PAGE = 50;

export default function Formulations() {
  const navigate = useNavigate();
  const { toast, askAssistant } = useStore();
  const all = getFormulations();
  const exposure = useMemo(() => getExposureIndex(), []);
  const [q, setQ] = useState("");
  const [ing, setIng] = useState("");
  const [cat, setCat] = useState("All categories");
  const [status, setStatus] = useState("All statuses");
  const [exposedOnly, setExposedOnly] = useState(false);
  const [page, setPage] = useState(0);
  const [open, setOpen] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);

  const allIngredients = useMemo(() => [...new Set(all.flatMap((f) => f.ingredients.map((i) => i.inci)))].sort(), [all]);
  const filtered = useMemo(() => {
    const s = q.toLowerCase();
    const i = ing.toLowerCase();
    return all.filter(
      (f) =>
        (cat === "All categories" || f.category === cat) &&
        (status === "All statuses" || f.status === status) &&
        (!exposedOnly || exposure.has(f.id)) &&
        (!s || f.id.toLowerCase().includes(s) || f.name.toLowerCase().includes(s)) &&
        (!i || f.ingredients.some((x) => x.inci.toLowerCase().includes(i))),
    );
  }, [all, q, ing, cat, status, exposedOnly, exposure]);
  useEffect(() => setPage(0), [q, ing, cat, status, exposedOnly]);
  const visible = filtered.slice(page * PAGE, page * PAGE + PAGE);
  const exposedHigh = [...exposure.entries()].filter(([, l]) => l.some((e) => e.coverage === 1)).length;

  useAssistantContext(
    "Formulation Library",
    `User is browsing the formulation library (${FORMULATION_COUNT} formulations). Filters: category=${cat}, status=${status}, ingredient contains "${ing}", search "${q}".${open ? ` Open formulation: ${open}.` : ""}`,
    [
      "Which formulations are most exposed to this month's new patents?",
      "How many of our marketed formulations contain maleic acid, and in which categories?",
      open ? `Summarise the patent exposure of ${open}` : "Which development projects overlap with new competitor filings?",
    ],
  );

  return (
    <Panel className="flex h-full flex-col overflow-hidden">
      <PanelHeader
        title="Formulation Library"
        sub="Wella's formulations, synced from the R&D formulation system and searchable by ingredient"
        right={
          <Button
            onClick={() => {
              setSyncing(true);
              setTimeout(() => {
                setSyncing(false);
                toast("Sync complete · 3 formulations updated, 0 new");
              }, 1600);
            }}
          >
            <RefreshCw size={15} className={cx(syncing && "animate-spin")} /> {syncing ? "Syncing…" : "Sync now"}
          </Button>
        }
      />
      <div className="scroll-thin min-h-0 flex-1 overflow-y-auto px-5 pb-5">
        <div className="mb-4 grid grid-cols-1 gap-3 lg:grid-cols-[1.6fr_1fr_1fr_1fr]">
          <Card className="flex items-start gap-3 px-4 py-3">
            <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand">
              <Database size={18} />
            </div>
            <div className="min-w-0 text-[12.5px]">
              <div className="flex flex-wrap items-center gap-1.5 text-[13.5px] font-semibold">
                R&D Formulation System <Badge tone="green"><CheckCircle2 size={11} /> Connected</Badge>
              </div>
              <div className="mt-0.5 text-muted">API connector · last sync today 08:00</div>
              <div className="text-muted">Also accepts SDF, CSV, JSON exports</div>
            </div>
          </Card>
          <Stat label="Formulations" value={FORMULATION_COUNT.toLocaleString("en-GB")} sub={`${all.filter((f) => f.status === "Market").length.toLocaleString("en-GB")} on market · ${all.filter((f) => f.status === "Development").length.toLocaleString("en-GB")} in development`} />
          <Stat label="Exposed this cycle" value={exposedHigh} tone="red" sub="Literal overlap with a Dec 2026 document" />
          <Stat label="Patent-protected" value={all.filter((f) => f.patentFamily).length.toLocaleString("en-GB")} sub="Linked to a Wella patent family" />
        </div>

        <Card className="overflow-hidden">
          <div className="flex flex-wrap items-center gap-2 border-b border-line px-3 py-2.5">
            <div className="relative">
              <Search size={15} className="absolute top-2.5 left-2.5 text-faint" />
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search ID or name" className="w-[220px] pl-8" />
            </div>
            <Input list="inci-list" value={ing} onChange={(e) => setIng(e.target.value)} placeholder="Contains ingredient (INCI)…" className="w-[240px]" />
            <datalist id="inci-list">
              {allIngredients.map((i) => (
                <option key={i} value={i} />
              ))}
            </datalist>
            <Select value={cat} onChange={setCat} options={["All categories", ...CATEGORIES]} />
            <Select value={status} onChange={setStatus} options={["All statuses", "Market", "Development", "Discontinued"]} />
            <label className="ml-1 flex cursor-pointer items-center gap-2 text-[13px]">
              <input type="checkbox" checked={exposedOnly} onChange={(e) => setExposedOnly(e.target.checked)} />
              Patent exposure this cycle
            </label>
          </div>
          <table className="w-full border-collapse">
            <thead>
              <tr>
                <Th>ID</Th>
                <Th>Name</Th>
                <Th>Category</Th>
                <Th>Status</Th>
                <Th>First marketed</Th>
                <Th>Ingredients</Th>
                <Th>pH</Th>
                <Th>Exposure</Th>
              </tr>
            </thead>
            <tbody>
              {visible.map((f) => {
                const ex = exposure.get(f.id);
                const high = ex?.filter((e) => e.coverage === 1).length ?? 0;
                return (
                  <tr key={f.id} onClick={() => setOpen(f.id)} className="cursor-pointer bg-white hover:bg-[#f7f8fc]">
                    <Td className="font-medium whitespace-nowrap">{f.id}</Td>
                    <Td className="max-w-[300px] min-w-[180px]"><div className="truncate" title={f.name}>{f.name}</div></Td>
                    <Td className="whitespace-nowrap text-muted">{f.category}</Td>
                    <Td>
                      <Badge tone={f.status === "Market" ? "green" : f.status === "Development" ? "blue" : "gray"}>{f.status}</Badge>
                    </Td>
                    <Td className="whitespace-nowrap text-muted">{fmtDate(f.firstMarketed)}</Td>
                    <Td className="tabular-nums text-muted">{f.ingredients.length}</Td>
                    <Td className="tabular-nums text-muted">{f.ph}</Td>
                    <Td>
                      {ex ? (
                        <Badge tone={high ? "red" : "amber"}>
                          {high ? `${high} overlap` : `${ex.length} near-miss`}
                        </Badge>
                      ) : (
                        <span className="text-faint">—</span>
                      )}
                    </Td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <Pager page={page} pages={Math.ceil(filtered.length / PAGE)} onPage={setPage} total={filtered.length} label="formulations" />
        </Card>
      </div>

      <Drawer open={!!open} onClose={() => setOpen(null)} title={open ? `${open} · ${getFormulation(open)?.name}` : ""} width={640}>
        {open && <FormulationDetail id={open} onPatent={(pid) => navigate(`/monitoring/${pid}`)} onAsk={(p) => askAssistant(p)} onPrecheck={() => navigate(`/precheck?from=${open}`)} />}
      </Drawer>
    </Panel>
  );
}

function FormulationDetail({ id, onPatent, onAsk, onPrecheck }: { id: string; onPatent: (id: string) => void; onAsk: (p: string) => void; onPrecheck: () => void }) {
  const f = getFormulation(id)!;
  const ex = getExposureIndex().get(id) ?? [];
  return (
    <div className="flex flex-col gap-4 p-5">
      <div className="grid grid-cols-3 gap-2 text-[12.5px]">
        {[
          ["Category", f.category],
          ["Status", f.status],
          ["pH", String(f.ph)],
          ["Created", fmtDate(f.created)],
          ["First marketed", fmtDate(f.firstMarketed)],
          ["Domain owner", f.owner],
          ["Site", f.site],
          ["Patent family", f.patentFamily ?? "—"],
          ["Source", "R&D Formulation System"],
        ].map(([k, v]) => (
          <div key={k} className="rounded-lg bg-panel px-3 py-2">
            <div className="text-faint">{k}</div>
            <div className="font-medium">{v}</div>
          </div>
        ))}
      </div>
      <div className="flex gap-2">
        <Button variant="soft" onClick={onPrecheck}>
          <ShieldCheck size={15} /> Run pre-check
        </Button>
        <Button onClick={() => onAsk(`Summarise the patent exposure of formulation ${f.id} (${f.name}) and what we should do about it.`)}>Ask Assistant</Button>
      </div>
      <Card className="overflow-hidden">
        <CardTitle right={<span className="text-[12px] text-muted">{ex.length} document(s)</span>}>Patent exposure · December cycle</CardTitle>
        {ex.length ? (
          <table className="w-full border-collapse">
            <tbody>
              {ex.map((e) => {
                const p = getPatent(e.patentId)!;
                return (
                  <tr key={e.patentId} onClick={() => onPatent(p.id)} className="cursor-pointer bg-white hover:bg-[#f7f8fc]">
                    <Td>
                      <div className="font-medium">{p.number}</div>
                      <div className="text-[12px] text-muted">{p.applicant}</div>
                    </Td>
                    <Td>
                      <RiskBadge risk={getScreening(p.id).risk} />
                    </Td>
                    <Td>
                      <RelationBadge relation={e.relation} />
                    </Td>
                    <Td>
                      <CoverageBar value={e.coverage} />
                    </Td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : (
          <p className="px-4 py-4 text-[13px] text-muted">No document in the current monitoring cycle reads on this formulation.</p>
        )}
      </Card>
      <Card className="overflow-hidden">
        <CardTitle right={<span className="text-[12px] text-muted">{f.ingredients.length} ingredients</span>}>Composition (INCI)</CardTitle>
        <table className="w-full border-collapse">
          <thead>
            <tr>
              <Th>INCI name</Th>
              <Th className="text-right">wt%</Th>
            </tr>
          </thead>
          <tbody>
            {f.ingredients.map((i) => (
              <tr key={i.inci} className="bg-white">
                <Td>{i.inci}</Td>
                <Td className="text-right tabular-nums">{i.pct.toFixed(i.pct < 1 ? 2 : 1)}</Td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
