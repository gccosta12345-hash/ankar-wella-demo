import { CATEGORIES, TEMPLATES } from "./catalog";
import { evaluateClaim } from "./engine";
import { buildIngredients, getFormulations } from "./formulations";
import { CLAIM_PREAMBLE, SKIP_IN_CLAIMS, TITLE_NOUN, claimText, elementFromIngredient, els } from "./patents";
import { addDays, between, int, mulberry32, pick, randomDate, round, sample, weighted } from "./rng";
import type { Category, ClaimElement, ElementResult, MarketProduct, WellaPatent } from "./types";

export const MINTEL_FILES = [
  { name: "GNPD_Export_HairColour_Lightening_Jun-Nov2026.rtf", uploaded: "2026-12-02", by: "Isilay Keser", products: 0 },
  { name: "GNPD_Export_HairCare_Styling_Jun-Nov2026.rtf", uploaded: "2026-12-02", by: "Isilay Keser", products: 0 },
];

const COLOUR_CATS: Category[] = ["Permanent colour", "Demi-permanent colour", "Lightener", "Developer"];

// ————— Wella's own patent portfolio —————

const W_HERO: WellaPatent[] = [
  {
    id: "EP3761204B1",
    number: "EP 3 761 204 B1",
    title: "Lightening composition comprising a persulfate and succinic acid as fibre-protecting agent",
    status: "Granted",
    priorityDate: "2018-07-12",
    expiry: "2039-07-11",
    countries: ["DE", "FR", "GB", "IT", "ES", "PL", "NL"],
    protects: "Bond-protect lightener range",
    claims: [
      {
        num: 1,
        independent: true,
        text: "",
        elements: [
          els.cat("1a", ["Lightener"], "An agent for lightening keratin fibres"),
          els.ing("1b", "20–50 wt% of at least one persulfate", ["Potassium Persulfate", "Ammonium Persulfate", "Sodium Persulfate"], 20, 50),
          els.ing("1c", "0.2–3 wt% of succinic acid", ["Succinic Acid"], 0.2, 3),
          els.ing("1d", "0.5–5 wt% of silica", ["Silica"], 0.5, 5),
        ],
      },
    ],
  },
  {
    id: "EP3902418B1",
    number: "EP 3 902 418 B1",
    title: "Oxidative hair colour comprising 2-methoxymethyl-p-phenylenediamine and histidine for reduced sensitisation",
    status: "Granted",
    priorityDate: "2019-02-25",
    expiry: "2040-02-24",
    countries: ["DE", "FR", "GB", "IT", "ES", "CH", "AT", "BE"],
    protects: "ME+ permanent colour range",
    claims: [
      {
        num: 1,
        independent: true,
        text: "",
        elements: [
          els.cat("1a", ["Permanent colour"], "A composition for the oxidative dyeing of keratin fibres"),
          els.ing("1b", "0.1–4 wt% of 2-methoxymethyl-p-phenylenediamine", ["2-Methoxymethyl-p-Phenylenediamine"], 0.1, 4),
          els.ing("1c", "0.05–2 wt% of histidine", ["Histidine"], 0.05, 2),
          els.ph("1d", "a pH of 8.5 to 10.8", 8.5, 10.8),
        ],
      },
    ],
  },
  {
    id: "EP4120977B1",
    number: "EP 4 120 977 B1",
    title: "Acidic conditioning composition comprising maleic acid and an amino-functional silicone",
    status: "Granted",
    priorityDate: "2020-11-16",
    expiry: "2041-11-15",
    countries: ["DE", "FR", "GB", "IT", "ES"],
    protects: "Post-colour acidic care",
    claims: [
      {
        num: 1,
        independent: true,
        text: "",
        elements: [
          els.cat("1a", ["Conditioner & mask", "Bond care"], "A hair conditioning composition"),
          els.ing("1b", "0.1–2 wt% of maleic acid", ["Maleic Acid"], 0.1, 2),
          els.ing("1c", "0.2–3 wt% of amodimethicone", ["Amodimethicone"], 0.2, 3),
          els.ph("1d", "a pH of 3.0 to 4.5", 3.0, 4.5),
        ],
      },
    ],
  },
];

let wCache: WellaPatent[] | null = null;
export function getWellaPatents(): WellaPatent[] {
  if (wCache) return wCache;
  const r = mulberry32(777);
  const out = [...W_HERO];
  const src = getFormulations().filter((f) => f.status === "Market" && f.category !== "Developer");
  let n = 3104000;
  while (out.length < 26) {
    const f = pick(r, src);
    const ings = sample(r, f.ingredients.filter((i) => !SKIP_IN_CLAIMS.has(i.inci)), 3);
    const elements: ClaimElement[] = [els.cat("1a", [f.category], CLAIM_PREAMBLE[f.category])];
    ings.forEach((i, k) => elements.push(elementFromIngredient(r, `1${"bcd"[k]}`, i.inci, i.pct, false)));
    const pending = r() < 0.25;
    n += int(r, 3000, 60000);
    const s = String(pending ? n + 1500000 : n);
    const priorityDate = randomDate(r, "2014-01-01", pending ? "2025-03-01" : "2022-06-01");
    const keys = elements.filter((e) => e.kind === "ingredient").map((e) => e.text.replace(/^[\d.–]+ wt% of /, ""));
    out.push({
      id: `EP${s}${pending ? "A1" : "B1"}`,
      number: `EP ${s[0]} ${s.slice(1, 4)} ${s.slice(4)} ${pending ? "A1" : "B1"}`,
      title: `${TITLE_NOUN[f.category]} comprising ${keys.slice(0, 2).join(" and ")}`,
      status: pending ? "Pending" : "Granted",
      priorityDate,
      expiry: addDays(priorityDate, 365 * 20 + 4),
      countries: sample(r, ["DE", "FR", "GB", "IT", "ES", "PL", "NL", "CH", "AT", "BE", "SE"], int(r, 3, 8)),
      protects: f.name.replace(/ – Base [A-Z]| v\d/, ""),
      claims: [{ num: 1, independent: true, text: "", elements }],
    });
  }
  for (const p of out) p.claims[0].text = claimText(p.claims[0].elements.find((e) => e.kind === "category")!.text, p.claims[0].elements);
  wCache = out;
  return out;
}

// ————— Competitor market products (parsed from Mintel GNPD exports) —————

const COMPANIES = [
  ["L'Oréal", "L'Oréal Professionnel", 0.24],
  ["Henkel AG & Co. KGaA", "Schwarzkopf Professional", 0.2],
  ["Kao Corporation", "Goldwell", 0.12],
  ["Coty Inc.", "Coty Professional", 0.06],
  ["Olaplex, Inc.", "Olaplex", 0.05],
  ["Shiseido Company, Ltd.", "Shiseido Professional", 0.05],
  ["Hoyu Co., Ltd.", "Hoyu Professional", 0.07],
  ["Milbon Co., Ltd.", "Milbon", 0.05],
  ["Unilever", "Unilever Hair", 0.08],
  ["Davines S.p.A.", "Davines", 0.08],
] as const;

const PRODUCT_WORDS: Record<Category, string[]> = {
  "Permanent colour": ["Permanent Crème Colour", "Ammonia-free Colour", "Grey Cover Colour", "Intense Permanent Colour"],
  "Demi-permanent colour": ["Gloss Toner", "Acidic Glaze", "Demi Colour"],
  Lightener: ["Lightening Powder", "Bond Bleach", "Clay Lightener", "Blonde Powder"],
  Developer: ["Crème Developer", "Oxidant"],
  "Bond care": ["Bond Builder", "Bond Repair Serum", "Plex Treatment"],
  Shampoo: ["Repair Shampoo", "Colour Shampoo", "Silver Shampoo", "Bond Shampoo"],
  "Conditioner & mask": ["Repair Mask", "Acid Conditioner", "Bond Conditioner", "Smooth Mask"],
  Styling: ["Texture Spray", "Curl Cream", "Hold Gel", "Volume Mousse"],
  "Perm & texture": ["Wave Lotion", "Curl System"],
};

const HERO_PRODUCTS: MarketProduct[] = [
  {
    id: "MP-0001",
    gnpdId: "GNPD 11843327",
    name: "Lightening Powder Ultra 9-Lift",
    brand: "Schwarzkopf Professional",
    company: "Henkel AG & Co. KGaA",
    category: "Lightener",
    launch: "2026-10-14",
    country: "DE",
    launchType: "New product",
    ph: 10.6,
    source: MINTEL_FILES[0].name,
    ingredients: [
      { inci: "Potassium Persulfate", pct: 30 },
      { inci: "Sodium Silicate", pct: 15 },
      { inci: "Ammonium Persulfate", pct: 10 },
      { inci: "Sodium Metasilicate", pct: 4 },
      { inci: "Silica", pct: 2 },
      { inci: "Succinic Acid", pct: 1.2 },
      { inci: "Guar Gum", pct: 1 },
      { inci: "Disodium EDTA", pct: 0.3 },
    ],
  },
  {
    id: "MP-0002",
    gnpdId: "GNPD 11790218",
    name: "Permanent Crème Colour 5/0 Pro",
    brand: "Coty Professional",
    company: "Coty Inc.",
    category: "Permanent colour",
    launch: "2026-09-07",
    country: "GB",
    launchType: "New formulation",
    ph: 10.1,
    source: MINTEL_FILES[0].name,
    ingredients: [
      { inci: "Aqua", pct: 76 },
      { inci: "Cetearyl Alcohol", pct: 11 },
      { inci: "Ethanolamine", pct: 4 },
      { inci: "Ceteareth-25", pct: 2.5 },
      { inci: "2-Methoxymethyl-p-Phenylenediamine", pct: 1.4 },
      { inci: "Histidine", pct: 0.6 },
      { inci: "Resorcinol", pct: 0.4 },
      { inci: "Parfum", pct: 0.4 },
      { inci: "Sodium Sulfite", pct: 0.3 },
    ],
  },
  {
    id: "MP-0003",
    gnpdId: "GNPD 11902655",
    name: "Acid Bond Conditioner",
    brand: "Goldwell",
    company: "Kao Corporation",
    category: "Conditioner & mask",
    launch: "2026-11-03",
    country: "JP",
    launchType: "New product",
    ph: 4.9,
    source: MINTEL_FILES[1].name,
    ingredients: [
      { inci: "Aqua", pct: 88 },
      { inci: "Cetearyl Alcohol", pct: 5 },
      { inci: "Behentrimonium Chloride", pct: 2 },
      { inci: "Glycerin", pct: 2 },
      { inci: "Amodimethicone", pct: 0.8 },
      { inci: "Maleic Acid", pct: 0.5 },
      { inci: "Phenoxyethanol", pct: 0.6 },
      { inci: "Parfum", pct: 0.4 },
    ],
  },
];

let mCache: MarketProduct[] | null = null;
export function getMarketProducts(): MarketProduct[] {
  if (mCache) return mCache;
  const r = mulberry32(4242);
  const out = [...HERO_PRODUCTS];
  let gnpd = 11600000;
  while (out.length < 412) {
    const category = weighted(r, CATEGORIES.map((c) => [c, TEMPLATES[c].weight] as const));
    const [company, brand] = weighted(r, COMPANIES.map((c) => [[c[0], c[1]] as const, c[2]] as const));
    gnpd += int(r, 200, 900);
    const n = out.length + 1;
    out.push({
      id: `MP-${String(n).padStart(4, "0")}`,
      gnpdId: `GNPD ${gnpd}`,
      name: `${pick(r, PRODUCT_WORDS[category])}${COLOUR_CATS.includes(category) && category !== "Developer" && category !== "Lightener" ? " " + pick(r, ["5/0", "6/1", "7/43", "8/0", "9/16", "10/1"]) : ""}`,
      brand,
      company,
      category,
      launch: randomDate(r, "2026-06-01", "2026-11-28"),
      country: pick(r, ["DE", "FR", "GB", "US", "IT", "ES", "JP", "BR", "CN", "KR", "PL"]),
      launchType: weighted(r, [
        ["New product", 0.35],
        ["New variety/range extension", 0.35],
        ["Relaunch", 0.15],
        ["New formulation", 0.15],
      ] as const),
      ph: round(between(r, TEMPLATES[category].ph[0], TEMPLATES[category].ph[1]), 1),
      source: COLOUR_CATS.includes(category) ? MINTEL_FILES[0].name : MINTEL_FILES[1].name,
      ingredients: buildIngredients(r, TEMPLATES[category]),
    });
  }
  MINTEL_FILES[0].products = out.filter((p) => p.source === MINTEL_FILES[0].name).length;
  MINTEL_FILES[1].products = out.filter((p) => p.source === MINTEL_FILES[1].name).length;
  mCache = out;
  return out;
}

export interface MarketHit {
  product: MarketProduct;
  patent: WellaPatent;
  results: ElementResult[];
  coverage: number;
  level: "Infringement candidate" | "Near-miss";
}

let hCache: MarketHit[] | null = null;
export function getMarketHits(): MarketHit[] {
  if (hCache) return hCache;
  const hits: MarketHit[] = [];
  const products = getMarketProducts();
  for (const patent of getWellaPatents()) {
    if (patent.status !== "Granted") continue;
    for (const product of products) {
      const { results, coverage } = evaluateClaim(patent.claims[0], product);
      if (results.some((x) => x.status === "not")) continue;
      hits.push({ product, patent, results, coverage, level: coverage === 1 ? "Infringement candidate" : "Near-miss" });
    }
  }
  const hero = (h: MarketHit) => (HERO_PRODUCTS.some((p) => p.id === h.product.id) ? 0 : 1);
  hits.sort((a, b) => b.coverage - a.coverage || hero(a) - hero(b) || b.product.launch.localeCompare(a.product.launch));
  hCache = hits;
  return hits;
}
