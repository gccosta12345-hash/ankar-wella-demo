import { CATEGORIES, TEMPLATES } from "./catalog";
import { getFormulations } from "./formulations";
import { addDays, between, chance, int, mulberry32, pick, round, sample, weighted, type Rng } from "./rng";
import type { Category, Claim, ClaimElement, Patent } from "./types";

export const CURRENT_WEEK = 50;
export const WEEKS = [43, 44, 45, 46, 47, 48, 49, 50];
export const weekMonday = (w: number) => addDays("2026-12-07", (w - 50) * 7);
export const weekLabel = (w: number) => {
  const mon = weekMonday(w);
  const sun = addDays(mon, 6);
  const f = (iso: string) => new Date(iso + "T00:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
  return `Week ${w} · ${f(mon)} – ${f(sun)}`;
};

export const ALERT_PROFILES = [
  {
    id: "colour",
    name: "Competitors · Hair colour",
    query: `PA=(L'Oreal OR Henkel OR Kao OR Coty OR Hoyu OR Shiseido OR "Procter & Gamble") AND CPC=(A61Q5/10 OR A61K8/41) AND (oxidati* OR "direct dye*" OR developer*)`,
    categories: ["Permanent colour", "Demi-permanent colour", "Developer"] as Category[],
    frequency: "Weekly",
    owner: "Dr. Katrin Vogel",
  },
  {
    id: "lightening",
    name: "Lightening & bleach",
    query: `(bleach* OR lighten* OR blond*) AND (persulfat* OR persulphat* OR peroxodisulfat*) AND (hair OR keratin*)`,
    categories: ["Lightener"] as Category[],
    frequency: "Weekly",
    owner: "Dr. Marco Bianchi",
  },
  {
    id: "bond",
    name: "Bond-building technology",
    query: `(bond* OR disulfid* OR "dicarboxylic acid" OR maleic OR succinic OR dimaleate) AND (hair OR keratin*) AND (repair* OR protect*)`,
    categories: ["Bond care"] as Category[],
    frequency: "Weekly",
    owner: "Dr. Sophie Laurent",
  },
  {
    id: "care",
    name: "Care & cleansing · key competitors",
    query: `PA=(L'Oreal OR Henkel OR Kao OR Unilever OR Beiersdorf OR Olaplex) AND CPC=(A61Q5/02 OR A61Q5/12) AND (shampoo* OR condition* OR mask*)`,
    categories: ["Shampoo", "Conditioner & mask"] as Category[],
    frequency: "Weekly",
    owner: "Dr. Sophie Laurent",
  },
  {
    id: "styling",
    name: "Styling & texture",
    query: `CPC=(A61Q5/06 OR A61Q5/04) AND (hair) AND (styling OR fixing OR wav* OR curl*)`,
    categories: ["Styling", "Perm & texture"] as Category[],
    frequency: "Monthly",
    owner: "Dr. Jonas Weber",
  },
];

export const profileFor = (c: Category) => ALERT_PROFILES.find((p) => p.categories.includes(c))!.name;

const APPLICANTS = [
  ["L'Oréal", 0.22],
  ["Henkel AG & Co. KGaA", 0.16],
  ["Kao Corporation", 0.1],
  ["Hoyu Co., Ltd.", 0.07],
  ["Coty Inc.", 0.05],
  ["Shiseido Company, Ltd.", 0.05],
  ["Unilever IP Holdings B.V.", 0.05],
  ["The Procter & Gamble Company", 0.05],
  ["Beiersdorf AG", 0.04],
  ["Amorepacific Corporation", 0.04],
  ["Milbon Co., Ltd.", 0.04],
  ["Olaplex, Inc.", 0.03],
  ["LG Household & Health Care Ltd.", 0.03],
  ["BASF SE", 0.03],
  ["Evonik Operations GmbH", 0.02],
  ["Croda International PLC", 0.02],
] as const;

const CLASSES: Record<string, { label: string; members: string[] }> = {
  Ethanolamine: { label: "an alkanolamine", members: ["Ethanolamine", "Aminomethyl Propanol"] },
  "Maleic Acid": { label: "a dicarboxylic acid selected from maleic, succinic and tartaric acid", members: ["Maleic Acid", "Succinic Acid", "Tartaric Acid"] },
  "Succinic Acid": { label: "a C4 dicarboxylic acid", members: ["Succinic Acid", "Maleic Acid"] },
  Arginine: { label: "a basic amino acid", members: ["Arginine", "Lysine", "Histidine"] },
  Histidine: { label: "a basic amino acid", members: ["Arginine", "Lysine", "Histidine"] },
  "Potassium Persulfate": { label: "a persulfate salt", members: ["Potassium Persulfate", "Ammonium Persulfate", "Sodium Persulfate"] },
  "Behentrimonium Chloride": { label: "a cationic surfactant", members: ["Behentrimonium Chloride", "Cetrimonium Chloride", "Stearamidopropyl Dimethylamine"] },
  "Sodium Silicate": { label: "an alkali metal silicate", members: ["Sodium Silicate", "Sodium Metasilicate"] },
};

export const TITLE_NOUN: Record<Category, string> = {
  "Permanent colour": "Oxidative hair dyeing composition",
  "Demi-permanent colour": "Hair colouring composition with direct dyes",
  Lightener: "Hair lightening composition",
  Developer: "Stabilised oxidising composition for hair treatment",
  "Bond care": "Hair treatment composition for repairing disulfide bonds",
  Shampoo: "Cleansing hair composition",
  "Conditioner & mask": "Hair conditioning composition",
  Styling: "Hair styling composition",
  "Perm & texture": "Composition for the permanent reshaping of hair",
};

export const CLAIM_PREAMBLE: Record<Category, string> = {
  "Permanent colour": "A composition for the oxidative dyeing of keratin fibres, in particular human hair",
  "Demi-permanent colour": "A composition for colouring keratin fibres",
  Lightener: "An agent for lightening keratin fibres",
  Developer: "An oxidising composition for use with a hair colouring or lightening agent",
  "Bond care": "A hair treatment composition",
  Shampoo: "A cleansing composition for keratin fibres",
  "Conditioner & mask": "A hair conditioning composition",
  Styling: "A hair styling composition",
  "Perm & texture": "A composition for the permanent shaping of keratin fibres",
};

const BENEFIT: Record<Category, string> = {
  "Permanent colour": "improved grey coverage and colour fastness while reducing hair damage",
  "Demi-permanent colour": "intense, glossy tone-on-tone results with low fibre damage",
  Lightener: "up to 9 levels of lift with reduced breakage and dust formation",
  Developer: "improved storage stability of the peroxide",
  "Bond care": "restoration of internal fibre strength after chemical treatment",
  Shampoo: "gentle cleansing with improved colour retention",
  "Conditioner & mask": "improved combability and reduced breakage",
  Styling: "long-lasting hold without residue",
  "Perm & texture": "defined curls with reduced odour and damage",
};

const NOVEL = [
  "a cationic azo direct dye of formula (I)",
  "a pyrazolo[1,5-a]pyridine coupler of formula (II)",
  "a grafted cationic polysaccharide having a charge density of 1.2–2.5 meq/g",
  "an amino-functional silicone of formula (III)",
  "a peptide comprising SEQ ID NO: 1",
  "a fermented Camellia extract obtained by the process of claim 12",
  "a hydrophobically modified polyurethane thickener",
  "a sugar-derived glucamide surfactant of formula (IV)",
  "an encapsulated bleach activator having a D50 of 20–80 µm",
];

export const els = {
  cat: (id: string, cats: Category[], text: string): ClaimElement => ({ id, kind: "category", text, categories: cats }),
  ing: (id: string, text: string, anyOf: string[], min?: number, max?: number): ClaimElement => ({ id, kind: "ingredient", text, anyOf, min, max }),
  ph: (id: string, text: string, min: number, max: number): ClaimElement => ({ id, kind: "ph", text, min, max }),
  absent: (id: string, text: string, anyOf: string[]): ClaimElement => ({ id, kind: "absent", text, anyOf }),
  novel: (id: string, text: string): ClaimElement => ({ id, kind: "novel", text }),
};

export function claimText(preamble: string, elements: ClaimElement[]) {
  const parts = elements.filter((e) => e.kind !== "category").map((e, i) => `(${String.fromCharCode(97 + i)}) ${e.text}`);
  return `${preamble}, comprising: ${parts.join("; ")}.`;
}

function dependentClaims(r: Rng, cat: Category, start: number): Claim[] {
  const pool = [
    "The composition according to claim 1, wherein the composition is free of ammonia.",
    "The composition according to claim 1 or 2, further comprising a fatty alcohol in an amount of 2–15 wt%.",
    "The composition according to any preceding claim, in the form of a cream or gel.",
    "A kit-of-parts comprising the composition of claim 1 and a separately packaged oxidising agent.",
    "A method for treating keratin fibres, comprising applying the composition of any of claims 1 to 5 to the fibres and rinsing after 5–45 minutes.",
    `Use of the composition according to claim 1 for ${BENEFIT[cat]}.`,
  ];
  return sample(r, pool, int(r, 3, 5)).map((text, i) => ({ num: start + i, independent: text.startsWith("A method") || text.startsWith("A kit"), text, elements: [] }));
}

// ————————————————— hero patents (this week's headline documents) —————————————————

const HERO: Patent[] = [
  {
    id: "EP4812337A1",
    number: "EP 4 812 337 A1",
    title: "Oxidation dye composition comprising 2-methoxymethyl-p-phenylenediamine, an alkanolamine and maleic acid",
    applicant: "L'Oréal",
    office: "EP",
    kind: "A1",
    granted: false,
    pubDate: "2026-12-09",
    priorityDate: "2023-06-14",
    filingDate: "2024-06-13",
    week: 50,
    domain: "Permanent colour",
    alertProfile: "Competitors · Hair colour",
    ipc: ["A61K 8/41", "A61K 8/362", "A61Q 5/10"],
    family: 7,
    hero: true,
    abstract:
      "The invention relates to a composition for the oxidative dyeing of keratin fibres comprising 2-methoxymethyl-p-phenylenediamine as oxidation base, an alkanolamine as alkalising agent and maleic acid as a fibre-protecting agent, having a pH of 8.5 to 10.5. The composition provides intense, durable colour with reduced fibre damage and improved skin tolerance.",
    claims: [
      {
        num: 1,
        independent: true,
        text: "",
        elements: [
          els.cat("1a", ["Permanent colour"], "A composition for the oxidative dyeing of keratin fibres"),
          els.ing("1b", "0.1–5 wt% of 2-methoxymethyl-p-phenylenediamine or a salt thereof", ["2-Methoxymethyl-p-Phenylenediamine"], 0.1, 5),
          els.ing("1c", "1–8 wt% of an alkanolamine", ["Ethanolamine", "Aminomethyl Propanol"], 1, 8),
          els.ing("1d", "0.1–2 wt% of maleic acid", ["Maleic Acid"], 0.1, 2),
          els.ph("1e", "the composition having a pH of 8.5 to 10.5", 8.5, 10.5),
        ],
      },
      { num: 2, independent: false, text: "The composition according to claim 1, which is free of ammonia.", elements: [] },
      { num: 3, independent: false, text: "The composition according to claim 1 or 2, further comprising 2-methylresorcinol as coupler.", elements: [] },
      { num: 4, independent: false, text: "The composition according to any preceding claim, further comprising a basic amino acid.", elements: [] },
      { num: 5, independent: true, text: "A kit-of-parts comprising the composition of claim 1 and an oxidising composition comprising hydrogen peroxide.", elements: [] },
    ],
  },
  {
    id: "EP4805912B1",
    number: "EP 4 805 912 B1",
    title: "Anhydrous bleaching paste comprising persulfates, bis-aminopropyl diglycol dimaleate and an alkali metasilicate",
    applicant: "Henkel AG & Co. KGaA",
    office: "EP",
    kind: "B1",
    granted: true,
    pubDate: "2026-12-09",
    priorityDate: "2021-05-18",
    filingDate: "2022-05-16",
    week: 50,
    domain: "Lightener",
    alertProfile: "Lightening & bleach",
    ipc: ["A61K 8/23", "A61K 8/44", "A61Q 5/08"],
    family: 5,
    hero: true,
    abstract:
      "An anhydrous paste for lightening keratin fibres comprising 20–50 wt% of at least one persulfate, 0.5–5 wt% of bis-aminopropyl diglycol dimaleate, 1–10 wt% of an alkali metasilicate and 15–35 wt% of a liquid paraffin carrier. The paste is dust-free and reduces fibre breakage during high-lift bleaching.",
    claims: [
      {
        num: 1,
        independent: true,
        text: "",
        elements: [
          els.cat("1a", ["Lightener"], "An anhydrous agent for lightening keratin fibres"),
          els.ing("1b", "20–50 wt% of at least one persulfate selected from potassium, ammonium and sodium persulfate", ["Potassium Persulfate", "Ammonium Persulfate", "Sodium Persulfate"], 20, 50),
          els.ing("1c", "0.5–5 wt% of bis-aminopropyl diglycol dimaleate", ["Bis-Aminopropyl Diglycol Dimaleate"], 0.5, 5),
          els.ing("1d", "1–10 wt% of sodium metasilicate", ["Sodium Metasilicate"], 1, 10),
          els.ing("1e", "15–35 wt% of paraffinum liquidum", ["Paraffinum Liquidum"], 15, 35),
        ],
      },
      { num: 2, independent: false, text: "The agent according to claim 1, further comprising 0.5–3 wt% of silica.", elements: [] },
      { num: 3, independent: false, text: "The agent according to claim 1 or 2, wherein the persulfate comprises potassium persulfate and ammonium persulfate in a weight ratio of 2:1 to 5:1.", elements: [] },
      { num: 4, independent: true, text: "A method for lightening hair comprising mixing the agent of claim 1 with an oxidising composition and applying the mixture to the hair.", elements: [] },
    ],
  },
  {
    id: "US12487220B2",
    number: "US 12,487,220 B2",
    title: "Ammonia-free oxidation hair colouring composition comprising ethanolamine and a basic amino acid",
    applicant: "L'Oréal",
    office: "US",
    kind: "B2",
    granted: true,
    pubDate: "2026-12-08",
    priorityDate: "2022-01-20",
    filingDate: "2023-01-18",
    week: 50,
    domain: "Permanent colour",
    alertProfile: "Competitors · Hair colour",
    ipc: ["A61K 8/41", "A61K 8/44", "A61Q 5/10"],
    family: 9,
    hero: true,
    abstract:
      "Ammonia-free oxidation dye compositions comprising ethanolamine as sole alkalising agent in combination with a basic amino acid and at least one para-phenylenediamine-type oxidation base, providing low odour and grey coverage comparable to ammonia-based systems.",
    claims: [
      {
        num: 1,
        independent: true,
        text: "",
        elements: [
          els.cat("1a", ["Permanent colour"], "An oxidation hair colouring composition"),
          els.absent("1b", "the composition being free of ammonia", ["Ammonia"]),
          els.ing("1c", "2–8 wt% of ethanolamine", ["Ethanolamine"], 2, 8),
          els.ing("1d", "0.5–3 wt% of a basic amino acid selected from arginine, lysine and histidine", ["Arginine", "Lysine", "Histidine"], 0.5, 3),
          els.ing("1e", "0.1–4 wt% of a para-phenylenediamine-type oxidation base", ["Toluene-2,5-Diamine Sulfate", "p-Phenylenediamine", "2-Methoxymethyl-p-Phenylenediamine", "Hydroxyethyl-p-Phenylenediamine Sulfate"], 0.1, 4),
        ],
      },
      { num: 2, independent: false, text: "The composition of claim 1, wherein the basic amino acid is arginine.", elements: [] },
      { num: 3, independent: false, text: "The composition of claim 1, further comprising a fatty alcohol and a nonionic emulsifier.", elements: [] },
      { num: 4, independent: true, text: "A method of colouring hair comprising mixing the composition of claim 1 with a developer comprising 3–9% hydrogen peroxide.", elements: [] },
    ],
  },
  {
    id: "WO2026241877A1",
    number: "WO 2026/241877 A1",
    title: "Hair treatment agent comprising succinic acid, glycine and a cationic surfactant for repairing damaged hair",
    applicant: "Kao Corporation",
    office: "WO",
    kind: "A1",
    granted: false,
    pubDate: "2026-12-10",
    priorityDate: "2024-03-05",
    filingDate: "2025-03-04",
    week: 50,
    domain: "Bond care",
    alertProfile: "Bond-building technology",
    ipc: ["A61K 8/362", "A61K 8/44", "A61Q 5/12"],
    family: 4,
    hero: true,
    abstract:
      "A hair treatment agent comprising succinic acid, glycine and a cationic surfactant at an acidic pH of 2.5 to 4.5, which repairs internal damage of chemically treated hair and improves fibre strength.",
    claims: [
      {
        num: 1,
        independent: true,
        text: "",
        elements: [
          els.cat("1a", ["Bond care", "Conditioner & mask"], "A hair treatment agent"),
          els.ing("1b", "0.5–5 wt% of succinic acid", ["Succinic Acid"], 0.5, 5),
          els.ing("1c", "0.1–2 wt% of glycine", ["Glycine"], 0.1, 2),
          els.ing("1d", "0.5–5 wt% of a cationic surfactant", ["Behentrimonium Chloride", "Cetrimonium Chloride", "Stearamidopropyl Dimethylamine"], 0.5, 5),
          els.ph("1e", "a pH of 2.5 to 4.5", 2.5, 4.5),
        ],
      },
      { num: 2, independent: false, text: "The agent according to claim 1, wherein the mass ratio of succinic acid to glycine is 1:1 to 5:1.", elements: [] },
      { num: 3, independent: false, text: "The agent according to claim 1 or 2, further comprising a fatty alcohol.", elements: [] },
    ],
  },
  {
    id: "US20260389114A1",
    number: "US 2026/0389114 A1",
    title: "Near-neutral demi-permanent hair colour composition comprising nitro direct dyes and a low level of alkanolamine",
    applicant: "Coty Inc.",
    office: "US",
    kind: "A1",
    granted: false,
    pubDate: "2026-12-10",
    priorityDate: "2024-12-02",
    filingDate: "2025-11-28",
    week: 50,
    domain: "Demi-permanent colour",
    alertProfile: "Competitors · Hair colour",
    ipc: ["A61K 8/41", "A61Q 5/065"],
    family: 2,
    hero: true,
    abstract:
      "A demi-permanent hair colour composition with a pH of 6.0–6.9 comprising nitro and/or cationic direct dyes and 0.1–1.2 wt% of an alkanolamine, delivering glossy tone-refresh results with minimal cuticle swelling.",
    claims: [
      {
        num: 1,
        independent: true,
        text: "",
        elements: [
          els.cat("1a", ["Demi-permanent colour"], "A demi-permanent hair colouring composition"),
          els.ing("1b", "0.05–1 wt% of HC Blue No. 2", ["HC Blue No. 2"], 0.05, 1),
          els.ing("1b2", "0.01–0.3 wt% of a cationic azo dye selected from Basic Red 51 and Basic Yellow 87", ["Basic Red 51", "Basic Yellow 87"], 0.01, 0.3),
          els.ing("1c", "0.1–1.2 wt% of an alkanolamine", ["Ethanolamine", "Aminomethyl Propanol"], 0.1, 1.2),
          els.ph("1d", "a pH of 6.0 to 6.9", 6.0, 6.9),
        ],
      },
      { num: 2, independent: false, text: "The composition of claim 1, further comprising 1–5 wt% glycerin.", elements: [] },
      { num: 3, independent: false, text: "The composition of claim 1, free of oxidation dye precursors.", elements: [] },
    ],
  },
  {
    id: "EP4809260A1",
    number: "EP 4 809 260 A1",
    title: "Conditioning composition comprising bis-aminopropyl diglycol dimaleate and a cationic polymer",
    applicant: "Olaplex, Inc.",
    office: "EP",
    kind: "A1",
    granted: false,
    pubDate: "2026-12-09",
    priorityDate: "2023-09-27",
    filingDate: "2024-09-25",
    week: 50,
    domain: "Conditioner & mask",
    alertProfile: "Care & cleansing · key competitors",
    ipc: ["A61K 8/44", "A61K 8/737", "A61Q 5/12"],
    family: 6,
    hero: true,
    abstract:
      "A rinse-off conditioning composition comprising bis-aminopropyl diglycol dimaleate, a cationic polymer and a quaternary ammonium surfactant for maintaining bond integrity between salon treatments.",
    claims: [
      {
        num: 1,
        independent: true,
        text: "",
        elements: [
          els.cat("1a", ["Conditioner & mask", "Bond care"], "A hair conditioning composition"),
          els.ing("1b", "0.1–5 wt% of bis-aminopropyl diglycol dimaleate", ["Bis-Aminopropyl Diglycol Dimaleate"], 0.1, 5),
          els.ing("1c", "0.05–2 wt% of a cationic polymer", ["Polyquaternium-10", "Guar Hydroxypropyltrimonium Chloride"], 0.05, 2),
          els.ing("1d", "0.5–4 wt% of behentrimonium chloride", ["Behentrimonium Chloride"], 0.5, 4),
        ],
      },
      { num: 2, independent: false, text: "The composition of claim 1, further comprising a fatty alcohol.", elements: [] },
    ],
  },
  {
    id: "EP4811045A1",
    number: "EP 4 811 045 A1",
    title: "Low-odour permanent waving composition comprising cysteamine and a pyrazolone derivative",
    applicant: "Shiseido Company, Ltd.",
    office: "EP",
    kind: "A1",
    granted: false,
    pubDate: "2026-12-09",
    priorityDate: "2024-07-11",
    filingDate: "2025-07-09",
    week: 50,
    domain: "Perm & texture",
    alertProfile: "Styling & texture",
    ipc: ["A61K 8/46", "A61Q 5/04"],
    family: 3,
    hero: true,
    abstract: "A permanent waving composition comprising cysteamine hydrochloride and a pyrazolone-based odour masking agent of formula (I).",
    claims: [
      {
        num: 1,
        independent: true,
        text: "",
        elements: [
          els.cat("1a", ["Perm & texture"], "A composition for the permanent shaping of keratin fibres"),
          els.ing("1b", "3–8 wt% of cysteamine hydrochloride", ["Cysteamine HCl"], 3, 8),
          els.novel("1c", "0.01–1 wt% of a pyrazolone derivative of formula (I)"),
          els.novel("1d", "a hydrophobically modified polyurethane thickener"),
        ],
      },
    ],
  },
];

for (const p of HERO) {
  const c = p.claims[0];
  c.text = claimText(c.elements.find((e) => e.kind === "category")!.text, c.elements);
}

// ————————————————— generated monitoring results —————————————————

const WEEK_SIZE: Record<number, number> = { 43: 187, 44: 203, 45: 176, 46: 221, 47: 195, 48: 208, 49: 199, 50: 214 };

function numberFor(r: Rng, office: Patent["office"], granted: boolean, seq: number) {
  switch (office) {
    case "EP": {
      const n = 4790000 + seq * 7 + int(r, 0, 6);
      const s = String(n);
      return { num: `EP ${s[0]} ${s.slice(1, 4)} ${s.slice(4)} ${granted ? "B1" : "A1"}`, id: `EP${s}${granted ? "B1" : "A1"}` };
    }
    case "WO": {
      const n = 238000 + seq * 5 + int(r, 0, 4);
      return { num: `WO 2026/${n} A1`, id: `WO2026${n}A1` };
    }
    case "US": {
      if (granted) {
        const n = 12440000 + seq * 11 + int(r, 0, 9);
        const s = n.toLocaleString("en-US");
        return { num: `US ${s} B2`, id: `US${n}B2` };
      }
      const n = 360000 + seq * 9 + int(r, 0, 8);
      return { num: `US 2026/0${n} A1`, id: `US20260${n}A1` };
    }
    case "DE": {
      const n = 120000 + seq * 3;
      return { num: `DE 10 2025 ${String(n).slice(0, 3)} ${String(n).slice(3)} A1`, id: `DE102025${n}A1` };
    }
    case "CN": {
      const n = 121400000 + seq * 13;
      return { num: `CN ${n} A`, id: `CN${n}A` };
    }
    case "JP": {
      const n = 184000 + seq * 3;
      return { num: `JP 2026-${n} A`, id: `JP2026${n}A` };
    }
    case "KR": {
      const n = 150000 + seq * 4;
      return { num: `KR 10-2026-0${n} A`, id: `KR1020260${n}A` };
    }
  }
}

export const SKIP_IN_CLAIMS = new Set(["Aqua", "Parfum", "Phenoxyethanol", "Sodium Benzoate", "Glycerin", "Cetearyl Alcohol", "Sodium Chloride"]);

export function elementFromIngredient(r: Rng, id: string, inci: string, pct: number, shift: boolean): ClaimElement {
  const cls = CLASSES[inci];
  const useClass = cls && chance(r, 0.3);
  const anyOf = useClass ? cls.members : [inci];
  const label = useClass ? cls.label : inci.charAt(0).toLowerCase() + inci.slice(1);
  let min: number, max: number;
  if (shift) {
    min = round(pct * between(r, 1.25, 1.6), pct >= 1 ? 1 : 2);
    max = round(min * between(r, 2, 4), pct >= 1 ? 1 : 2);
  } else {
    min = round(pct * between(r, 0.6, 0.9), pct >= 1 ? 1 : 2);
    max = round(pct * between(r, 1.1, 1.6), pct >= 1 ? 1 : 2);
  }
  return els.ing(id, `${min}–${max} wt% of ${label}`, anyOf, min, max);
}

function generatePatent(r: Rng, week: number, seq: number): Patent {
  const category = weighted(r, CATEGORIES.map((c) => [c, TEMPLATES[c].weight + (c === "Permanent colour" || c === "Lightener" || c === "Bond care" ? 0.05 : 0)] as const));
  const t = TEMPLATES[category];
  const tier = weighted(r, [
    ["high", 0.012],
    ["watch", 0.04],
    ["low", 0.948],
  ] as const);
  const office = weighted(r, [
    ["EP", 0.3],
    ["WO", 0.25],
    ["US", 0.25],
    ["DE", 0.05],
    ["CN", 0.07],
    ["JP", 0.05],
    ["KR", 0.03],
  ] as const);
  const granted = office === "EP" ? chance(r, 0.25) : office === "US" ? chance(r, 0.3) : office === "WO" ? false : chance(r, 0.15);
  const { num, id } = numberFor(r, office, granted, seq + week * 300);
  const monday = weekMonday(week);
  const dow = office === "EP" ? 2 : office === "WO" ? 3 : office === "US" ? (granted ? 1 : 3) : int(r, 0, 4);
  const pubDate = addDays(monday, dow);
  const priorityDate = addDays(pubDate, -int(r, granted ? 900 : 540, granted ? 1700 : 1100));
  const filingDate = addDays(priorityDate, int(r, 300, 365));
  const applicant = weighted(r, APPLICANTS);

  const elements: ClaimElement[] = [els.cat("1a", [category], CLAIM_PREAMBLE[category])];
  if (tier === "low") {
    const pool = [...t.groups.flatMap((g) => g.items), ...t.optional].filter((o) => !SKIP_IN_CLAIMS.has(o[0]));
    for (const [i, o] of sample(r, pool, 2).entries()) elements.push(elementFromIngredient(r, `1${"bc"[i]}`, o[0], between(r, o[1], o[2]), false));
    const [n1, n2] = sample(r, NOVEL, 2);
    elements.push(els.novel("1d", n1), els.novel("1e", n2));
  } else {
    const candidates = getFormulations().filter((f) => f.category === category && f.status !== "Discontinued");
    const src = pick(r, candidates);
    const ings = sample(r, src.ingredients.filter((i) => !SKIP_IN_CLAIMS.has(i.inci)), 3);
    const shiftIdx = tier === "watch" ? int(r, 0, ings.length - 1) : -1;
    ings.forEach((ing, i) => elements.push(elementFromIngredient(r, `1${"bcd"[i]}`, ing.inci, ing.pct, i === shiftIdx)));
    {
      const lo = round(src.ph - between(r, 0.2, 0.6), 1);
      const hi = round(src.ph + between(r, 0.2, 0.6), 1);
      elements.push(els.ph("1e", `a pH of ${lo} to ${hi}`, lo, hi));
    }
  }
  const keyIngs = elements.filter((e) => e.kind === "ingredient").map((e) => e.text.replace(/^[\d.–]+ wt% of /, ""));
  const title = `${TITLE_NOUN[category]} comprising ${keyIngs.slice(0, 2).join(" and ")}`;
  const claim1: Claim = { num: 1, independent: true, text: claimText(CLAIM_PREAMBLE[category], elements), elements };
  return {
    id,
    number: num,
    title,
    applicant,
    office,
    kind: granted ? (office === "US" ? "B2" : "B1") : "A1",
    granted,
    pubDate,
    priorityDate,
    filingDate,
    week,
    domain: category,
    alertProfile: profileFor(category),
    ipc: ["A61K 8/" + int(r, 18, 49), "A61Q 5/" + pick(r, ["02", "04", "06", "08", "10", "12"])],
    family: int(r, 1, 12),
    abstract: `The present invention relates to ${CLAIM_PREAMBLE[category].replace(/^An? /, "a ").toLowerCase()} comprising ${keyIngs.join(", ")}. The composition provides ${BENEFIT[category]}.`,
    claims: [claim1, ...dependentClaims(r, category, 2)],
  };
}

const WEEK50_SEED = 6;
let cache: Patent[] | null = null;

export function getPatents(): Patent[] {
  if (cache) return cache;
  const out: Patent[] = [];
  const seen = new Set<string>();
  for (const w of WEEKS) {
    const r = mulberry32(9000 + w + (w === 50 ? WEEK50_SEED : 0));
    const heroes = w === 50 ? HERO : [];
    out.push(...heroes);
    heroes.forEach((h) => seen.add(h.id));
    let seq = 0;
    while (out.filter((p) => p.week === w).length < WEEK_SIZE[w]) {
      const p = generatePatent(r, w, seq++);
      if (seen.has(p.id)) continue;
      seen.add(p.id);
      out.push(p);
    }
  }
  cache = out;
  return out;
}

let byId: Map<string, Patent> | null = null;
export function getPatent(id: string) {
  if (!byId) byId = new Map(getPatents().map((p) => [p.id, p]));
  return byId.get(id);
}

export const getWeekPatents = (w: number) => getPatents().filter((p) => p.week === w);
