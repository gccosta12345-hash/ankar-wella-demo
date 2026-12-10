import type Anthropic from "@anthropic-ai/sdk";
import { DOMAIN_OWNERS } from "../src/data/catalog";
import { oppositionDeadline, screenFormulation } from "../src/data/engine";
import { FORMULATION_COUNT, getFormulation, getFormulations } from "../src/data/formulations";
import { getMarketHits, getMarketProducts, getWellaPatents } from "../src/data/market";
import { CURRENT_WEEK, WEEKS, getPatent, getPatents, weekLabel } from "../src/data/patents";
import { CYCLE_WEEKS, byRisk, getExposureIndex, getScreening, getWeekScreening } from "../src/data/screening";
import type { Category, Ingredient, Patent } from "../src/data/types";

export class ToolInputError extends Error {}

const CATEGORIES: Category[] = ["Permanent colour", "Demi-permanent colour", "Lightener", "Developer", "Bond care", "Shampoo", "Conditioner & mask", "Styling", "Perm & texture"];

// ——— tiny input validation (tool inputs are streamed eagerly, so validate before running) ———
type Obj = Record<string, unknown>;
function obj(x: unknown): Obj {
  if (!x || typeof x !== "object" || Array.isArray(x)) throw new ToolInputError("Input must be a JSON object.");
  return x as Obj;
}
function optStr(o: Obj, k: string): string | undefined {
  const v = o[k];
  if (v == null || v === "") return undefined;
  if (typeof v !== "string") throw new ToolInputError(`"${k}" must be a string.`);
  return v;
}
function reqStr(o: Obj, k: string): string {
  const v = optStr(o, k);
  if (!v) throw new ToolInputError(`"${k}" is required.`);
  return v;
}
function optNum(o: Obj, k: string): number | undefined {
  const v = o[k];
  if (v == null) return undefined;
  const n = typeof v === "string" ? Number(v) : v;
  if (typeof n !== "number" || Number.isNaN(n)) throw new ToolInputError(`"${k}" must be a number.`);
  return n;
}
function optBool(o: Obj, k: string): boolean | undefined {
  const v = o[k];
  if (v == null) return undefined;
  if (typeof v !== "boolean") throw new ToolInputError(`"${k}" must be a boolean.`);
  return v;
}
const clamp = (n: number | undefined, d: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, Math.round(n ?? d)));

const norm = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, "");
export function findPatent(ref: string): Patent | undefined {
  const n = norm(ref);
  return getPatent(ref) ?? getPatents().find((p) => p.id === n || norm(p.number) === n) ?? getPatents().find((p) => p.id.startsWith(n) && n.length >= 8);
}

function patentRow(p: Patent) {
  const s = getScreening(p.id);
  const top = s.matches.slice(0, 3).map((m) => {
    const f = getFormulation(m.formulationId)!;
    return `${f.id} (${f.name}; ${m.coverage === 1 ? "all elements" : "near-miss"}; ${m.relation})`;
  });
  return {
    id: p.id,
    number: p.number,
    title: p.title,
    applicant: p.applicant,
    status: p.granted ? "granted" : "published application",
    published: p.pubDate,
    priority: p.priorityDate,
    alert_profile: p.alertProfile,
    domain_owner: DOMAIN_OWNERS[p.domain],
    risk: s.risk,
    recommendation: s.recommendation,
    formulations_all_elements_met: s.highCount,
    formulations_near_miss: s.watchCount,
    of_which_prior_art: s.priorArtCount,
    of_which_fto: s.ftoCount,
    top_matches: top,
  };
}

// ——— tool definitions ———
export const TOOLS: Anthropic.Beta.BetaTool[] = [
  {
    name: "list_monitoring_results",
    description:
      "List newly published/granted patent documents from Wella's weekly monitoring alerts, with the automatic screening result against Wella's formulation library (risk, recommendation, number of formulations hit). Use for questions about this week's / this month's alerts, high-risk items, TPO or opposition candidates. Weeks are ISO weeks of 2026 (43–50; 50 is the latest, 49–50 form the December monthly cycle).",
    input_schema: {
      type: "object",
      properties: {
        weeks: { type: "array", items: { type: "integer" }, description: "ISO weeks to include. Default: [50] (latest week). Use [49, 50] for the December monthly cycle." },
        risk: { type: "string", enum: ["High", "Watch", "Low"], description: "Filter by screening risk." },
        applicant: { type: "string", description: "Case-insensitive substring of the applicant name." },
        recommendation: { type: "string", description: "Filter by recommendation, e.g. 'File third-party observation', 'Consider opposition', 'FTO review', 'Put on watch'." },
        limit: { type: "integer", description: "Max documents to return (default 20, max 60)." },
      },
    },
    eager_input_streaming: true,
  },
  {
    name: "get_patent_analysis",
    description:
      "Full analysis of one monitored patent document: bibliographic data, claim 1 broken into elements, other claims, and the claim chart against matched Wella formulations (element-by-element evidence, coverage, and whether each formulation is prior art — marketed before the priority date — or an FTO risk). Accepts publication numbers in any format, e.g. 'EP 4 812 337 A1' or 'EP4812337'.",
    input_schema: {
      type: "object",
      properties: {
        patent: { type: "string", description: "Publication number." },
        max_matches: { type: "integer", description: "Max matched formulations to include with full claim charts (default 6, max 20)." },
      },
      required: ["patent"],
    },
    eager_input_streaming: true,
  },
  {
    name: "search_formulations",
    description:
      `Search Wella's formulation library (${FORMULATION_COUNT} formulations synced from the R&D formulation system). Filter by text, ingredient (INCI), category, status, and whether the formulation is hit by a document in the current monthly cycle. Returns totals, a breakdown by category/status, and matching formulations.`,
    input_schema: {
      type: "object",
      properties: {
        text: { type: "string", description: "Substring of formulation ID or name." },
        ingredient: { type: "string", description: "INCI name substring, e.g. 'Maleic Acid'." },
        category: { type: "string", enum: CATEGORIES },
        status: { type: "string", enum: ["Market", "Development", "Discontinued"] },
        exposed_only: { type: "boolean", description: "Only formulations hit by a document in the December 2026 cycle (weeks 49–50)." },
        limit: { type: "integer", description: "Max formulations to list (default 15, max 50)." },
      },
    },
    eager_input_streaming: true,
  },
  {
    name: "get_formulation",
    description: "Full record of one Wella formulation: composition (INCI + wt%), pH, status, dates, domain owner, and which documents in the current monthly cycle read on it.",
    input_schema: { type: "object", properties: { formulation_id: { type: "string", description: "e.g. WF-PC-01188" } }, required: ["formulation_id"] },
    eager_input_streaming: true,
  },
  {
    name: "precheck_formulation",
    description:
      "R&D pre-check: screen a draft formulation (category, pH, ingredients with wt%) against the claims of all monitored patent documents. Returns documents whose claim 1 elements are all met or only missed on amounts/pH, with element-level evidence.",
    input_schema: {
      type: "object",
      properties: {
        category: { type: "string", enum: CATEGORIES },
        ph: { type: "number" },
        ingredients: {
          type: "array",
          items: { type: "object", properties: { inci: { type: "string" }, pct: { type: "number" } }, required: ["inci", "pct"] },
        },
      },
      required: ["category", "ingredients"],
    },
    eager_input_streaming: true,
  },
  {
    name: "market_watch",
    description:
      "Competitor market products (parsed from Mintel GNPD exports; concentrations estimated from INCI order) screened against Wella's granted patents. Returns infringement candidates (all claim elements found) and near-misses. Also lists Wella's patent portfolio when list_portfolio is true.",
    input_schema: {
      type: "object",
      properties: {
        level: { type: "string", enum: ["Infringement candidate", "Near-miss"] },
        company: { type: "string", description: "Substring of competitor company name." },
        wella_patent: { type: "string", description: "Wella patent number to filter by." },
        list_portfolio: { type: "boolean" },
        limit: { type: "integer", description: "Default 20, max 50." },
      },
    },
    eager_input_streaming: true,
  },
];

export const TOOL_LABELS: Record<string, (i: Obj) => string> = {
  list_monitoring_results: (i) => `Reading monitoring results${Array.isArray(i.weeks) && i.weeks.length ? ` (week ${i.weeks.join(", ")})` : ""}`,
  get_patent_analysis: (i) => `Analysing claim chart for ${typeof i.patent === "string" ? i.patent : "document"}`,
  search_formulations: (i) => `Searching ${FORMULATION_COUNT.toLocaleString("en-GB")} formulations${typeof i.ingredient === "string" ? ` for ${i.ingredient}` : ""}`,
  get_formulation: (i) => `Opening formulation ${typeof i.formulation_id === "string" ? i.formulation_id : ""}`,
  precheck_formulation: () => "Running R&D pre-check against monitored patents",
  market_watch: () => "Screening Mintel market products against Wella patents",
};

// ——— tool implementations ———
export function runTool(name: string, rawInput: unknown): unknown {
  const i = obj(rawInput);
  switch (name) {
    case "list_monitoring_results": {
      const weeks = Array.isArray(i.weeks) && i.weeks.length ? i.weeks.map(Number).filter((w) => WEEKS.includes(w)) : [CURRENT_WEEK];
      if (!weeks.length) throw new ToolInputError(`weeks must be within ${WEEKS[0]}–${WEEKS[WEEKS.length - 1]}.`);
      const risk = optStr(i, "risk");
      const applicant = optStr(i, "applicant")?.toLowerCase();
      const rec = optStr(i, "recommendation")?.toLowerCase();
      const rows = weeks.flatMap((w) => getWeekScreening(w)).sort(byRisk);
      const counts = { High: 0, Watch: 0, Low: 0 } as Record<string, number>;
      rows.forEach((r) => counts[r.screening.risk]++);
      const filtered = rows.filter(
        (r) =>
          (!risk || r.screening.risk === risk) &&
          (!applicant || r.patent.applicant.toLowerCase().includes(applicant)) &&
          (!rec || r.screening.recommendation.toLowerCase().includes(rec)),
      );
      return {
        weeks: weeks.map(weekLabel),
        total_documents: rows.length,
        counts_by_risk: counts,
        granted: rows.filter((r) => r.patent.granted).length,
        matching_filter: filtered.length,
        documents: filtered.slice(0, clamp(optNum(i, "limit"), 20, 1, 60)).map((r) => patentRow(r.patent)),
      };
    }
    case "get_patent_analysis": {
      const ref = reqStr(i, "patent");
      const p = findPatent(ref);
      if (!p) throw new ToolInputError(`No monitored document matches "${ref}".`);
      const s = getScreening(p.id);
      const claim = p.claims[0];
      const max = clamp(optNum(i, "max_matches"), 6, 1, 20);
      return {
        ...patentRow(p),
        filing_date: p.filingDate,
        family_members: p.family,
        ipc: p.ipc,
        opposition_deadline: oppositionDeadline(p),
        abstract: p.abstract,
        claim_1_elements: claim.elements.map((e, k) => ({ ref: `1.${String.fromCharCode(97 + k)}`, text: e.text })),
        other_claims: p.claims.slice(1).map((c) => `${c.num}. ${c.text}`),
        matches: s.matches.slice(0, max).map((m) => {
          const f = getFormulation(m.formulationId)!;
          return {
            formulation: f.id,
            name: f.name,
            status: f.status,
            first_marketed: f.firstMarketed ?? null,
            created: f.created,
            relation: m.relation === "prior-art" ? "prior art (marketed before priority date)" : m.relation === "internal" ? "internal, never published (not prior art)" : "FTO risk (after priority date or in development)",
            coverage: Math.round(m.coverage * 100) + "%",
            claim_chart: m.results.map((r, k) => ({ element: `1.${String.fromCharCode(97 + k)}`, status: r.status, evidence: r.evidence })),
          };
        }),
        more_matches_not_shown: Math.max(0, s.matches.length - max),
      };
    }
    case "search_formulations": {
      const text = optStr(i, "text")?.toLowerCase();
      const ing = optStr(i, "ingredient")?.toLowerCase();
      const cat = optStr(i, "category");
      const status = optStr(i, "status");
      const exposed = optBool(i, "exposed_only");
      const ex = getExposureIndex();
      const res = getFormulations().filter(
        (f) =>
          (!text || f.id.toLowerCase().includes(text) || f.name.toLowerCase().includes(text)) &&
          (!ing || f.ingredients.some((x) => x.inci.toLowerCase().includes(ing))) &&
          (!cat || f.category === cat) &&
          (!status || f.status === status) &&
          (!exposed || ex.has(f.id)),
      );
      const by = (k: (f: (typeof res)[number]) => string) => res.reduce<Record<string, number>>((a, f) => ((a[k(f)] = (a[k(f)] ?? 0) + 1), a), {});
      const list = res
        .slice()
        .sort((a, b) => (ex.get(b.id)?.length ?? 0) - (ex.get(a.id)?.length ?? 0))
        .slice(0, clamp(optNum(i, "limit"), 15, 1, 50));
      return {
        total_matching: res.length,
        library_size: FORMULATION_COUNT,
        by_category: by((f) => f.category),
        by_status: by((f) => f.status),
        formulations: list.map((f) => ({
          id: f.id,
          name: f.name,
          category: f.category,
          status: f.status,
          first_marketed: f.firstMarketed ?? null,
          ph: f.ph,
          matched_ingredient: ing ? f.ingredients.filter((x) => x.inci.toLowerCase().includes(ing)).map((x) => `${x.inci} ${x.pct}%`) : undefined,
          documents_hitting_it_this_cycle: (ex.get(f.id) ?? []).map((e) => `${getPatent(e.patentId)!.number} (${Math.round(e.coverage * 100)}%, ${e.relation})`),
        })),
      };
    }
    case "get_formulation": {
      const id = reqStr(i, "formulation_id").toUpperCase().trim();
      const f = getFormulation(id);
      if (!f) throw new ToolInputError(`No formulation with ID ${id}.`);
      return {
        ...f,
        exposure_december_cycle: (getExposureIndex().get(f.id) ?? []).map((e) => {
          const p = getPatent(e.patentId)!;
          return { document: p.number, applicant: p.applicant, granted: p.granted, coverage: Math.round(e.coverage * 100) + "%", relation: e.relation, recommendation: getScreening(p.id).recommendation };
        }),
      };
    }
    case "precheck_formulation": {
      const category = reqStr(i, "category") as Category;
      if (!CATEGORIES.includes(category)) throw new ToolInputError(`category must be one of ${CATEGORIES.join(", ")}.`);
      if (!Array.isArray(i.ingredients) || !i.ingredients.length) throw new ToolInputError("ingredients must be a non-empty array.");
      const ingredients: Ingredient[] = i.ingredients.map((x, k) => {
        const o = obj(x);
        const pct = optNum(o, "pct");
        if (pct == null) throw new ToolInputError(`ingredients[${k}].pct is required.`);
        return { inci: reqStr(o, "inci"), pct };
      });
      const res = screenFormulation({ category, ph: optNum(i, "ph"), ingredients }, getPatents()).slice(0, 10);
      return {
        documents_screened: getPatents().length,
        results: res.map((r) => ({
          document: r.patent.number,
          applicant: r.patent.applicant,
          granted: r.patent.granted,
          priority: r.patent.priorityDate,
          coverage: Math.round(r.coverage * 100) + "%",
          claim_chart: r.patent.claims[0].elements.map((e, k) => ({ element: e.text, status: r.results[k].status, evidence: r.results[k].evidence })),
        })),
      };
    }
    case "market_watch": {
      if (optBool(i, "list_portfolio"))
        return getWellaPatents().map((p) => ({ number: p.number, title: p.title, status: p.status, priority: p.priorityDate, expiry: p.expiry, protects: p.protects, states: p.countries }));
      const level = optStr(i, "level");
      const company = optStr(i, "company")?.toLowerCase();
      const wp = optStr(i, "wella_patent");
      const hits = getMarketHits().filter(
        (h) => (!level || h.level === level) && (!company || h.product.company.toLowerCase().includes(company)) && (!wp || norm(h.patent.number).startsWith(norm(wp).slice(0, 9))),
      );
      return {
        products_parsed: getMarketProducts().length,
        total_hits: hits.length,
        hits: hits.slice(0, clamp(optNum(i, "limit"), 20, 1, 50)).map((h) => ({
          level: h.level,
          product: `${h.product.brand} — ${h.product.name}`,
          company: h.product.company,
          gnpd: h.product.gnpdId,
          launch: h.product.launch,
          country: h.product.country,
          wella_patent: h.patent.number,
          wella_patent_states: h.patent.countries,
          claim_chart: h.results.map((r, k) => ({ element: h.patent.claims[0].elements[k].text, status: r.status, evidence_estimated: r.evidence })),
        })),
      };
    }
  }
  throw new ToolInputError(`Unknown tool ${name}`);
}

export function cycleSummary() {
  return CYCLE_WEEKS.flatMap((w) => getWeekScreening(w)).sort(byRisk);
}
