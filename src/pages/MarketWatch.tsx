import { FileText, Info, Loader2, Plug, Upload } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { Badge, Button, Card, CardTitle, CoverageBar, Drawer, ElementIcon, Pager, Panel, PanelHeader, Select, Stat, Tabs, Td, Th, fmtDate } from "../components/ui";
import { getMarketHits, getMarketProducts, getWellaPatents, MINTEL_FILES, type MarketHit } from "../data/market";
import { useAssistantContext, useStore } from "../store";

const PAGE = 25;

export default function MarketWatch() {
  const store = useStore();
  const hits = useMemo(() => getMarketHits(), []);
  const products = getMarketProducts();
  const portfolio = getWellaPatents();
  const [tab, setTab] = useState<"hits" | "sources">("hits");
  const [level, setLevel] = useState("Infringement candidate");
  const [company, setCompany] = useState("All companies");
  const [page, setPage] = useState(0);
  const [open, setOpen] = useState<MarketHit | null>(null);
  const [uploads, setUploads] = useState<{ name: string; state: "parsing" | "done"; n: number }[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);

  const filtered = hits.filter((h) => (level === "All" || h.level === level) && (company === "All companies" || h.product.company === company));
  const companies = [...new Set(hits.map((h) => h.product.company))].sort();
  const candidates = hits.filter((h) => h.level === "Infringement candidate");

  useAssistantContext(
    "Market Watch · Mintel products vs Wella patents",
    `User is on Market Watch: ${products.length} competitor products parsed from Mintel GNPD exports, screened against ${portfolio.filter((p) => p.status === "Granted").length} granted Wella patents. ${candidates.length} infringement candidates.${open ? ` Open: ${open.product.brand} ${open.product.name} vs ${open.patent.number}.` : ""}`,
    [
      "Which competitor launches look like infringement candidates, and how strong is each case?",
      "Group the infringement candidates by competitor and Wella patent",
      "What evidence would we need to confirm infringement for the strongest case?",
    ],
  );

  return (
    <Panel className="flex h-full flex-col overflow-hidden">
      <PanelHeader
        title="Market Watch"
        sub="Competitor products from Mintel GNPD screened against Wella's patent portfolio, for infringement detection and prior-art evidence"
        right={
          <Tabs
            value={tab}
            onChange={setTab}
            items={[
              { value: "hits", label: "Infringement screening" },
              { value: "sources", label: "Sources & uploads" },
            ]}
          />
        }
      />
      <div className="scroll-thin min-h-0 flex-1 overflow-y-auto px-5 pb-5">
        <div className="mb-4 grid grid-cols-2 gap-3 xl:grid-cols-4">
          <Stat label="Market products parsed" value={products.length} sub={`From ${MINTEL_FILES.length} Mintel GNPD exports · launches Jun–Nov 2026`} />
          <Stat label="Wella patents screened" value={portfolio.filter((p) => p.status === "Granted").length} sub={`${portfolio.length} families in portfolio (${portfolio.filter((p) => p.status === "Pending").length} pending)`} />
          <Stat label="Infringement candidates" value={candidates.length} tone="red" sub="All claim 1 elements found in INCI list" />
          <Stat label="Near-misses" value={hits.length - candidates.length} tone="amber" sub="Estimated amount or pH outside the claim" />
        </div>

        {tab === "hits" ? (
          <Card className="overflow-hidden">
            <div className="flex flex-wrap items-center gap-2 border-b border-line px-3 py-2.5">
              <Tabs
                value={level}
                onChange={setLevel}
                items={[
                  { value: "Infringement candidate", label: `Candidates ${candidates.length}` },
                  { value: "Near-miss", label: `Near-miss ${hits.length - candidates.length}` },
                  { value: "All", label: `All ${hits.length}` },
                ]}
              />
              <Select value={company} onChange={setCompany} options={["All companies", ...companies]} className="ml-auto" />
            </div>
            <table className="w-full border-collapse">
              <thead>
                <tr>
                  <Th>Product</Th>
                  <Th>Company</Th>
                  <Th>Launch</Th>
                  <Th>Wella patent</Th>
                  <Th>Claim coverage</Th>
                  <Th>Assessment</Th>
                </tr>
              </thead>
              <tbody>
                {filtered.slice(page * PAGE, page * PAGE + PAGE).map((h) => (
                  <tr key={h.product.id + h.patent.id} onClick={() => setOpen(h)} className="cursor-pointer bg-white hover:bg-[#f7f8fc]">
                    <Td className="min-w-[200px]">
                      <div className="font-medium">{h.product.name}</div>
                      <div className="text-[12px] text-muted">{h.product.brand}</div>
                    </Td>
                    <Td className="text-[12.5px]">
                      <div>{h.product.company}</div>
                      <div className="text-[12px] text-faint">{h.product.gnpdId}</div>
                    </Td>
                    <Td className="whitespace-nowrap">
                      <div className="text-[12.5px]">{fmtDate(h.product.launch)}</div>
                      <div className="text-[12px] text-faint">{h.product.country}</div>
                    </Td>
                    <Td className="max-w-[260px]">
                      <div className="font-medium">{h.patent.number}</div>
                      <div className="truncate text-[12px] text-muted">{h.patent.protects}</div>
                    </Td>
                    <Td>
                      <CoverageBar value={h.coverage} />
                    </Td>
                    <Td>
                      <Badge tone={h.level === "Infringement candidate" ? "red" : "amber"}>{h.level}</Badge>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </table>
            <Pager page={page} pages={Math.ceil(filtered.length / PAGE)} onPage={setPage} total={filtered.length} label="product × patent hits" />
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            <Card>
              <CardTitle icon={<Plug size={15} />}>Mintel GNPD connection</CardTitle>
              <div className="flex flex-col gap-3 px-4 py-3 text-[13px]">
                <div className="flex items-center justify-between rounded-lg bg-panel px-3 py-2.5">
                  <span>
                    <b className="font-medium">Manual export upload</b>
                    <div className="text-[12.5px] text-muted">RTF / XLSX / CSV exports from GNPD searches</div>
                  </span>
                  <Badge tone="green">Active</Badge>
                </div>
                <div className="flex items-center justify-between rounded-lg bg-panel px-3 py-2.5">
                  <span>
                    <b className="font-medium">Native API integration</b>
                    <div className="text-[12.5px] text-muted">Use Wella's Mintel subscription directly from Ankar</div>
                  </span>
                  <Badge tone="amber">In discussion with Mintel</Badge>
                </div>
                <div className="flex gap-2 rounded-lg bg-brand-softer px-3 py-2.5 text-[12.5px] text-[#26407f]">
                  <Info size={15} className="mt-0.5 shrink-0" />
                  GNPD lists ingredients without concentrations. Ankar estimates amounts from INCI order and category norms; confirm candidates with a lab analysis before acting. Dated launches can also serve as prior-art evidence in
                  third-party observations.
                </div>
              </div>
            </Card>
            <Card>
              <CardTitle icon={<Upload size={15} />} right={<Button size="sm" variant="soft" onClick={() => fileRef.current?.click()}>Upload export</Button>}>
                Uploaded exports
              </CardTitle>
              <input
                ref={fileRef}
                type="file"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  const n = 80 + Math.floor(Math.random() * 200);
                  setUploads((u) => [...u, { name: f.name, state: "parsing", n }]);
                  setTimeout(() => {
                    setUploads((u) => u.map((x) => (x.name === f.name ? { ...x, state: "done" } : x)));
                    store.toast(`${f.name}: ${n} products parsed and queued for screening`);
                  }, 2200);
                  e.target.value = "";
                }}
              />
              <div className="flex flex-col">
                {[...MINTEL_FILES.map((f) => ({ name: f.name, state: "done" as const, n: f.products, meta: `Uploaded ${fmtDate(f.uploaded)} by ${f.by}` })), ...uploads.map((u) => ({ ...u, meta: "Uploaded just now" }))].map((f) => (
                  <div key={f.name} className="flex items-center gap-3 border-b border-line px-4 py-2.5 last:border-0">
                    <FileText size={18} className="shrink-0 text-muted" />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[13px] font-medium">{f.name}</div>
                      <div className="text-[12px] text-muted">{f.meta}</div>
                    </div>
                    {f.state === "parsing" ? (
                      <span className="inline-flex items-center gap-1.5 text-[12.5px] text-brand">
                        <Loader2 size={13} className="animate-spin" /> Parsing…
                      </span>
                    ) : (
                      <Badge tone="green">{f.n} products</Badge>
                    )}
                  </div>
                ))}
              </div>
            </Card>
          </div>
        )}
      </div>

      <Drawer open={!!open} onClose={() => setOpen(null)} title={open ? `${open.product.name} vs ${open.patent.number}` : ""} width={680}>
        {open && (
          <div className="flex flex-col gap-4 p-5">
            <div className="grid grid-cols-2 gap-2 text-[12.5px]">
              {[
                ["Product", `${open.product.brand} · ${open.product.name}`],
                ["Company", open.product.company],
                ["Launch", `${fmtDate(open.product.launch)} · ${open.product.country} · ${open.product.launchType}`],
                ["Mintel record", `${open.product.gnpdId} · ${open.product.source}`],
                ["Wella patent", `${open.patent.number} (${open.patent.status})`],
                ["In force", `${open.patent.countries.join(", ")} · expires ${fmtDate(open.patent.expiry)}`],
              ].map(([k, v]) => (
                <div key={k} className="rounded-lg bg-panel px-3 py-2">
                  <div className="text-faint">{k}</div>
                  <div className="font-medium">{v}</div>
                </div>
              ))}
            </div>
            <Card className="overflow-hidden">
              <CardTitle>Claim chart · claim 1 vs product</CardTitle>
              <table className="w-full border-collapse">
                <thead>
                  <tr>
                    <Th>Claim element</Th>
                    <Th>Product evidence (est.)</Th>
                    <Th className="w-[128px]">Literal presence</Th>
                  </tr>
                </thead>
                <tbody>
                  {open.patent.claims[0].elements.map((el) => {
                    const r = open.results.find((x) => x.elementId === el.id)!;
                    return (
                      <tr key={el.id} className="bg-white">
                        <Td>{el.text}</Td>
                        <Td>{r.evidence}</Td>
                        <Td>
                          <ElementIcon status={r.status} />
                        </Td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </Card>
            <div className="rounded-lg bg-amber-50 px-3 py-2.5 text-[12.5px] text-amber-900">
              Concentrations are estimated from the INCI declaration. Recommended next step: purchase the product{open.product.country !== "JP" && open.product.country !== "CN" ? ` in ${open.product.country}` : ""} and confirm composition by analysis
              {open.patent.countries.includes(open.product.country) ? ` — ${open.product.country} is a designated state of ${open.patent.number}.` : ` — note ${open.product.country} is not a designated state; check whether the product is also sold in ${open.patent.countries.slice(0, 3).join("/")}.`}
            </div>
            <div className="flex gap-2">
              <Button variant="primary" onClick={() => store.askAssistant(`Assess the infringement case: ${open.product.brand} "${open.product.name}" (${open.product.gnpdId}, launched ${open.product.launch} in ${open.product.country}) vs Wella patent ${open.patent.number}. What would we need to confirm it and what are our options?`)}>
                Assess with Assistant
              </Button>
              <Button onClick={() => store.toast("Added to infringement watch · Isilay Keser")}>Add to infringement watch</Button>
            </div>
          </div>
        )}
      </Drawer>
    </Panel>
  );
}
