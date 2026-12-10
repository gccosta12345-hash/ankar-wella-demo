import type {
  Category,
  Claim,
  ClaimElement,
  ElementResult,
  Formulation,
  FormulationMatch,
  Ingredient,
  Patent,
  Recommendation,
  Relation,
  Risk,
  ScreeningResult,
} from "./types";

export interface Screenable {
  category: Category;
  ph?: number;
  ingredients: Ingredient[];
}

const fmtPct = (x: number) => `${x}%`;

function rangeText(min?: number, max?: number) {
  if (min != null && max != null) return `${min}–${max} wt%`;
  if (min != null) return `≥ ${min} wt%`;
  if (max != null) return `≤ ${max} wt%`;
  return "any amount";
}

export function evaluateElement(el: ClaimElement, item: Screenable): ElementResult {
  switch (el.kind) {
    case "category": {
      const ok = el.categories.includes(item.category);
      return { elementId: el.id, status: ok ? "met" : "not", evidence: ok ? `${item.category} product` : `Product type is ${item.category}` };
    }
    case "ph": {
      if (item.ph == null) return { elementId: el.id, status: "partial", evidence: "pH not disclosed" };
      const inside = item.ph >= el.min && item.ph <= el.max;
      const near = item.ph >= el.min - 0.5 && item.ph <= el.max + 0.5;
      return {
        elementId: el.id,
        status: inside ? "met" : near ? "partial" : "not",
        evidence: `pH ${item.ph}${inside ? "" : ` (claimed ${el.min}–${el.max})`}`,
      };
    }
    case "absent": {
      const found = item.ingredients.find((i) => el.anyOf.includes(i.inci));
      return found
        ? { elementId: el.id, status: "not", evidence: `Contains ${found.inci} ${fmtPct(found.pct)}` }
        : { elementId: el.id, status: "met", evidence: `No ${el.anyOf.join(" / ")}` };
    }
    case "novel":
      return { elementId: el.id, status: "not", evidence: "No corresponding compound in formulation" };
    case "ingredient": {
      const hits = item.ingredients.filter((i) => el.anyOf.includes(i.inci));
      if (!hits.length) return { elementId: el.id, status: "not", evidence: `No ${el.anyOf.length > 1 ? "listed alternative" : el.anyOf[0]}` };
      const total = Math.round(hits.reduce((s, h) => s + h.pct, 0) * 100) / 100;
      const label = hits.map((h) => `${h.inci} ${fmtPct(h.pct)}`).join(" + ");
      const okMin = el.min == null || total >= el.min;
      const okMax = el.max == null || total <= el.max;
      if (okMin && okMax) return { elementId: el.id, status: "met", evidence: label };
      return { elementId: el.id, status: "partial", evidence: `${label} — outside claimed ${rangeText(el.min, el.max)}` };
    }
  }
}

export function coverageOf(results: ElementResult[]) {
  if (!results.length) return 0;
  const s = results.reduce((acc, r) => acc + (r.status === "met" ? 1 : r.status === "partial" ? 0.5 : 0), 0);
  return s / results.length;
}

export function evaluateClaim(claim: Claim, item: Screenable) {
  const results = claim.elements.map((el) => evaluateElement(el, item));
  return { results, coverage: coverageOf(results) };
}

/** Prior art if the formulation was on the market before the patent's priority date; otherwise an FTO question. */
export function relationOf(f: Formulation, priorityDate: string): Relation {
  if (f.firstMarketed && f.firstMarketed < priorityDate) return "prior-art";
  if (f.status === "Development" && f.created < priorityDate) return "internal";
  return "fto";
}

export const independentClaims = (p: { claims: Claim[] }) => p.claims.filter((c) => c.independent);

const HERO_IDS = new Set(["WF-PC-01188", "WF-PC-D2291", "WF-LT-00734", "WF-LT-00412", "WF-PC-03302", "WF-BC-00219", "WF-DP-00561"]);

/** Screens one patent's independent claim 1 against the whole formulation library. */
export function screenPatent(p: Patent, formulations: Formulation[]): ScreeningResult {
  const claim = independentClaims(p)[0];
  const matches: FormulationMatch[] = [];
  // Cheap pre-filter: category element and at least one ingredient element hit.
  const cat = claim.elements.find((e) => e.kind === "category") as Extract<ClaimElement, { kind: "category" }> | undefined;
  const ingEls = claim.elements.filter((e) => e.kind === "ingredient") as Extract<ClaimElement, { kind: "ingredient" }>[];
  const needed = new Set(ingEls.flatMap((e) => e.anyOf));
  for (const f of formulations) {
    if (cat && !cat.categories.includes(f.category)) continue;
    if (needed.size && !f.ingredients.some((i) => needed.has(i.inci))) continue;
    const { results, coverage } = evaluateClaim(claim, f);
    // Only literal overlaps (all met) and near-misses on amounts/pH (partial, nothing missing) count.
    if (results.every((x) => x.status !== "not")) matches.push({ formulationId: f.id, coverage, results, relation: relationOf(f, p.priorityDate) });
  }
  const relRank = { "prior-art": 0, fto: 1, internal: 2 } as const;
  const isHero = (id: string) => (HERO_IDS.has(id) ? 0 : 1);
  matches.sort((a, b) => b.coverage - a.coverage || isHero(a.formulationId) - isHero(b.formulationId) || relRank[a.relation] - relRank[b.relation] || a.formulationId.localeCompare(b.formulationId));
  const high = matches.filter((m) => m.coverage === 1);
  const watch = matches.filter((m) => m.coverage < 1);
  const priorArt = high.filter((m) => m.relation === "prior-art").length;
  const fto = high.filter((m) => m.relation === "fto").length;
  const risk: Risk = high.length ? "High" : watch.length ? "Watch" : "Low";
  let recommendation: Recommendation = "No action";
  if (risk === "High") {
    if (priorArt && !p.granted) recommendation = "File third-party observation";
    else if (priorArt && p.granted) recommendation = p.office === "EP" ? "Consider opposition" : "Challenge validity";
    else recommendation = "FTO review";
  } else if (risk === "Watch") recommendation = "Put on watch";
  return {
    patentId: p.id,
    risk,
    recommendation,
    matches: matches.slice(0, 60),
    highCount: high.length,
    watchCount: watch.length,
    priorArtCount: priorArt,
    ftoCount: fto,
  };
}

/** Screens a single (draft) formulation against many patents — used by the R&D pre-check. */
export function screenFormulation(item: Screenable, patents: Patent[]) {
  return patents
    .map((p) => {
      const claim = independentClaims(p)[0];
      const { results, coverage } = evaluateClaim(claim, item);
      return { patent: p, results, coverage };
    })
    .filter((x) => x.results.every((r) => r.status !== "not"))
    .sort((a, b) => b.coverage - a.coverage);
}

export function oppositionDeadline(p: Patent) {
  if (!p.granted || p.office !== "EP") return null;
  const d = new Date(p.pubDate + "T00:00:00Z");
  d.setUTCMonth(d.getUTCMonth() + 9);
  return d.toISOString().slice(0, 10);
}
