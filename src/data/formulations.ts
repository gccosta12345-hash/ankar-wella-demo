import { CATEGORIES, DOMAIN_OWNERS, SITES, TEMPLATES, type Template } from "./catalog";
import { between, chance, int, mulberry32, pick, randomDate, round, weighted, type Rng } from "./rng";
import type { Category, Formulation, FormulationStatus, Ingredient } from "./types";

export const FORMULATION_COUNT = 10412;

const SHADES = ["5/0", "6/0", "6/1", "7/0", "7/1", "7/43", "8/0", "8/38", "9/16", "10/1", "4/77", "5/5", "6/45", "3/0", "9/0", "8/1", "66/44", "7/7"];

function amount(r: Rng, min: number, max: number) {
  const v = between(r, min, max);
  return v >= 1 ? round(v, 1) : round(v, 2);
}

export function buildIngredients(r: Rng, t: Template): Ingredient[] {
  const list: Ingredient[] = [];
  const has = new Set<string>();
  const add = (inci: string, min: number, max: number) => {
    if (has.has(inci)) return;
    has.add(inci);
    list.push({ inci, pct: amount(r, min, max) });
  };
  for (const [inci, min, max] of t.base) add(inci, min, max);
  for (const g of t.groups) {
    const n = int(r, g.pick[0], g.pick[1]);
    const pool = g.items.slice();
    for (let i = 0; i < n && pool.length; i++) {
      const chosen = weighted(r, pool.map((it) => [it, it[3]] as const));
      pool.splice(pool.indexOf(chosen), 1);
      add(chosen[0], chosen[1], chosen[2]);
    }
  }
  for (const [inci, min, max, p] of t.optional) if (chance(r, p)) add(inci, min, max);
  list.sort((a, b) => b.pct - a.pct);
  if (t.aqua) {
    const sum = list.reduce((s, i) => s + i.pct, 0);
    list.unshift({ inci: "Aqua", pct: round(Math.max(5, 100 - sum), 1) });
  }
  return list;
}

function makeName(r: Rng, cat: Category, t: Template) {
  const base = pick(r, t.names);
  if (cat === "Permanent colour" || cat === "Demi-permanent colour") return `${base} ${pick(r, SHADES)} – Base ${String.fromCharCode(65 + int(r, 0, 10))}`;
  if (cat === "Developer") return `${base} ${pick(r, ["1.9%", "3%", "6%", "9%", "12%"])}`;
  if (cat === "Lightener") return `${base} ${pick(r, ["7+", "8+", "9+", "Free-lift", "Dust-free"])}`;
  return `${base} ${pick(r, ["", "Pro ", "Salon ", "Retail ", "Travel "])}v${int(r, 1, 6)}`.replace("  ", " ");
}

// Hand-crafted formulations the demo story is built around.
export const HERO_FORMULATIONS: Formulation[] = [
  {
    id: "WF-PC-01188",
    name: "Permanent Crème Colour 6/0 – ME+ Base A",
    category: "Permanent colour",
    status: "Market",
    created: "2016-11-04",
    firstMarketed: "2018-03-12",
    ph: 9.8,
    owner: "Dr. Katrin Vogel",
    patentFamily: "EP 3 902 418",
    site: "Darmstadt",
    ingredients: [
      { inci: "Aqua", pct: 74.2 },
      { inci: "Cetearyl Alcohol", pct: 12 },
      { inci: "Ethanolamine", pct: 4.5 },
      { inci: "Sodium Laureth Sulfate", pct: 2 },
      { inci: "Propylene Glycol", pct: 1.8 },
      { inci: "2-Methoxymethyl-p-Phenylenediamine", pct: 1.2 },
      { inci: "Maleic Acid", pct: 0.8 },
      { inci: "Oleic Acid", pct: 0.5 },
      { inci: "Histidine", pct: 0.5 },
      { inci: "Parfum", pct: 0.4 },
      { inci: "Sodium Sulfite", pct: 0.3 },
      { inci: "2-Methylresorcinol", pct: 0.3 },
      { inci: "Ascorbic Acid", pct: 0.2 },
      { inci: "Tetrasodium EDTA", pct: 0.2 },
      { inci: "m-Aminophenol", pct: 0.15 },
    ],
  },
  {
    id: "WF-PC-D2291",
    name: "Permanent Colour next-gen – Project AURA (lab batch 14)",
    category: "Permanent colour",
    status: "Development",
    created: "2026-04-21",
    ph: 9.6,
    owner: "Dr. Katrin Vogel",
    site: "Darmstadt",
    ingredients: [
      { inci: "Aqua", pct: 75.1 },
      { inci: "Cetearyl Alcohol", pct: 11 },
      { inci: "Ethanolamine", pct: 3.8 },
      { inci: "Ceteareth-25", pct: 2.5 },
      { inci: "Glycerin", pct: 2 },
      { inci: "2-Methoxymethyl-p-Phenylenediamine", pct: 1.5 },
      { inci: "Maleic Acid", pct: 1.2 },
      { inci: "Arginine", pct: 0.6 },
      { inci: "Parfum", pct: 0.4 },
      { inci: "2-Amino-4-Hydroxyethylaminoanisole Sulfate", pct: 0.35 },
      { inci: "Sodium Sulfite", pct: 0.3 },
      { inci: "Ascorbic Acid", pct: 0.2 },
    ],
  },
  {
    id: "WF-LT-00734",
    name: "Lightening Paste 9+ Bond-Protect",
    category: "Lightener",
    status: "Market",
    created: "2021-02-15",
    firstMarketed: "2022-09-05",
    ph: 10.4,
    owner: "Dr. Marco Bianchi",
    site: "Hünfeld",
    ingredients: [
      { inci: "Potassium Persulfate", pct: 30 },
      { inci: "Paraffinum Liquidum", pct: 22 },
      { inci: "Sodium Silicate", pct: 14 },
      { inci: "Ammonium Persulfate", pct: 8 },
      { inci: "Sodium Metasilicate", pct: 4 },
      { inci: "Silica", pct: 2 },
      { inci: "Bis-Aminopropyl Diglycol Dimaleate", pct: 1.5 },
      { inci: "Guar Gum", pct: 1 },
      { inci: "Disodium EDTA", pct: 0.3 },
    ],
  },
  {
    id: "WF-LT-00412",
    name: "Lightening Paste – bond additive feasibility (not launched)",
    category: "Lightener",
    status: "Development",
    created: "2019-06-03",
    ph: 10.5,
    owner: "Dr. Marco Bianchi",
    site: "Hünfeld",
    ingredients: [
      { inci: "Potassium Persulfate", pct: 32 },
      { inci: "Paraffinum Liquidum", pct: 20 },
      { inci: "Ammonium Persulfate", pct: 10 },
      { inci: "Sodium Silicate", pct: 10 },
      { inci: "Sodium Metasilicate", pct: 5 },
      { inci: "Bis-Aminopropyl Diglycol Dimaleate", pct: 2 },
      { inci: "Silica", pct: 1.5 },
    ],
  },
  {
    id: "WF-PC-03302",
    name: "Ammonia-free Permanent Colour 7/1 – Base E",
    category: "Permanent colour",
    status: "Market",
    created: "2022-08-30",
    firstMarketed: "2024-02-19",
    ph: 9.9,
    owner: "Dr. Katrin Vogel",
    site: "Darmstadt",
    ingredients: [
      { inci: "Aqua", pct: 76.3 },
      { inci: "Cetearyl Alcohol", pct: 10 },
      { inci: "Ethanolamine", pct: 4.2 },
      { inci: "Oleth-5", pct: 2.5 },
      { inci: "Propylene Glycol", pct: 2 },
      { inci: "Arginine", pct: 1 },
      { inci: "Toluene-2,5-Diamine Sulfate", pct: 0.9 },
      { inci: "Parfum", pct: 0.4 },
      { inci: "Resorcinol", pct: 0.35 },
      { inci: "Sodium Sulfite", pct: 0.3 },
      { inci: "4-Amino-2-Hydroxytoluene", pct: 0.25 },
      { inci: "Ascorbic Acid", pct: 0.2 },
    ],
  },
  {
    id: "WF-BC-00219",
    name: "Bond Repair Treatment Step 2 – Salon",
    category: "Bond care",
    status: "Market",
    created: "2019-01-14",
    firstMarketed: "2020-06-01",
    ph: 4.8,
    owner: "Dr. Sophie Laurent",
    site: "Darmstadt",
    ingredients: [
      { inci: "Aqua", pct: 86.9 },
      { inci: "Cetearyl Alcohol", pct: 4 },
      { inci: "Glycerin", pct: 2.5 },
      { inci: "Behentrimonium Chloride", pct: 2 },
      { inci: "Succinic Acid", pct: 1.5 },
      { inci: "Citric Acid", pct: 0.8 },
      { inci: "Glycine", pct: 0.6 },
      { inci: "Phenoxyethanol", pct: 0.6 },
      { inci: "Panthenol", pct: 0.4 },
      { inci: "Hydrolyzed Keratin", pct: 0.2 },
    ],
  },
  {
    id: "WF-DP-00561",
    name: "Demi-permanent Gloss 9/16 – acidic toner",
    category: "Demi-permanent colour",
    status: "Market",
    created: "2020-03-02",
    firstMarketed: "2021-05-10",
    ph: 6.8,
    owner: "Dr. Katrin Vogel",
    site: "Darmstadt",
    ingredients: [
      { inci: "Aqua", pct: 88.6 },
      { inci: "Cocamidopropyl Betaine", pct: 4 },
      { inci: "Glycerin", pct: 3 },
      { inci: "Ethanolamine", pct: 1.8 },
      { inci: "Hydroxyethylcellulose", pct: 0.8 },
      { inci: "HC Blue No. 2", pct: 0.4 },
      { inci: "Basic Red 51", pct: 0.05 },
      { inci: "Parfum", pct: 0.3 },
      { inci: "Sodium Benzoate", pct: 0.4 },
    ],
  },
];

let cache: Formulation[] | null = null;

export function getFormulations(): Formulation[] {
  if (cache) return cache;
  const r = mulberry32(20261209);
  const out: Formulation[] = [...HERO_FORMULATIONS];
  const counters: Record<string, number> = {};
  const catWeights = CATEGORIES.map((c) => [c, TEMPLATES[c].weight] as const);
  while (out.length < FORMULATION_COUNT) {
    const category = weighted(r, catWeights);
    const t = TEMPLATES[category];
    counters[t.code] = (counters[t.code] ?? 1300) + int(r, 1, 3);
    const status: FormulationStatus = weighted(r, [
      ["Market", 0.52],
      ["Discontinued", 0.33],
      ["Development", 0.15],
    ]);
    const created =
      status === "Development" ? randomDate(r, "2024-01-01", "2026-11-30") : randomDate(r, "2004-01-01", "2025-06-30");
    const firstMarketed = status === "Development" ? undefined : randomDate(r, created, addMonths(created, int(r, 6, 22)));
    const ingredients = buildIngredients(r, t);
    const id =
      status === "Development"
        ? `WF-${t.code}-D${String(counters[t.code]).padStart(4, "0")}`
        : `WF-${t.code}-${String(counters[t.code]).padStart(5, "0")}`;
    out.push({
      id,
      name: makeName(r, category, t),
      category,
      status,
      created,
      firstMarketed: firstMarketed && firstMarketed > "2026-11-30" ? "2026-11-02" : firstMarketed,
      ph: round(between(r, t.ph[0], t.ph[1]), 1),
      ingredients,
      owner: DOMAIN_OWNERS[category],
      patentFamily: chance(r, 0.14) ? `EP ${int(r, 2, 4)} ${int(r, 100, 999)} ${int(r, 100, 999)}` : undefined,
      site: pick(r, SITES),
    });
  }
  cache = out;
  return out;
}

function addMonths(iso: string, m: number) {
  const d = new Date(iso + "T00:00:00Z");
  d.setUTCMonth(d.getUTCMonth() + m);
  return d.toISOString().slice(0, 10);
}

let byId: Map<string, Formulation> | null = null;
export function getFormulation(id: string) {
  if (!byId) byId = new Map(getFormulations().map((f) => [f.id, f]));
  return byId.get(id);
}

export function uniqueIngredientCount() {
  const s = new Set<string>();
  for (const f of getFormulations()) for (const i of f.ingredients) s.add(i.inci);
  return s.size;
}
