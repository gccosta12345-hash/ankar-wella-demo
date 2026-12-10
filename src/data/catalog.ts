import type { Category } from "./types";

// [INCI, min wt%, max wt%, probability]
export type Opt = readonly [string, number, number, number];
// Pick exactly one entry from a group: [INCI, min, max, weight]
export type Group = { pick: [number, number]; items: readonly Opt[] };

export interface Template {
  code: string;
  weight: number;
  ph: [number, number];
  aqua: boolean;
  base: readonly Opt[]; // probability ignored, always present
  groups: readonly Group[];
  optional: readonly Opt[];
  names: readonly string[];
}

export const TEMPLATES: Record<Category, Template> = {
  "Permanent colour": {
    code: "PC",
    weight: 0.3,
    ph: [9.2, 10.6],
    aqua: true,
    base: [
      ["Cetearyl Alcohol", 8, 14, 1],
      ["Sodium Sulfite", 0.2, 0.5, 1],
      ["Ascorbic Acid", 0.1, 0.3, 1],
      ["Parfum", 0.3, 0.6, 1],
    ],
    groups: [
      {
        pick: [1, 2],
        items: [
          ["Ammonia", 1, 4, 0.6],
          ["Ethanolamine", 1.5, 6, 0.4],
        ],
      },
      {
        pick: [1, 1],
        items: [
          ["Toluene-2,5-Diamine Sulfate", 0.2, 3, 0.45],
          ["p-Phenylenediamine", 0.1, 2, 0.2],
          ["2-Methoxymethyl-p-Phenylenediamine", 0.1, 3, 0.25],
          ["Hydroxyethyl-p-Phenylenediamine Sulfate", 0.1, 2, 0.1],
        ],
      },
      {
        pick: [1, 3],
        items: [
          ["Resorcinol", 0.05, 1.5, 1],
          ["2-Methylresorcinol", 0.05, 1.2, 1],
          ["m-Aminophenol", 0.02, 0.8, 1],
          ["4-Amino-2-Hydroxytoluene", 0.02, 0.9, 0.8],
          ["2-Methyl-5-Hydroxyethylaminophenol", 0.02, 0.8, 0.8],
          ["2-Amino-4-Hydroxyethylaminoanisole Sulfate", 0.02, 0.6, 0.6],
          ["1-Naphthol", 0.02, 0.5, 0.4],
          ["4-Chlororesorcinol", 0.02, 0.6, 0.5],
        ],
      },
      {
        pick: [1, 1],
        items: [
          ["Ceteareth-25", 1, 4, 1],
          ["Sodium Laureth Sulfate", 1, 4, 1],
          ["Oleth-5", 1, 3, 0.6],
        ],
      },
    ],
    optional: [
      ["Oleic Acid", 0.2, 1.5, 0.5],
      ["Glycol Distearate", 0.2, 1, 0.3],
      ["Tetrasodium EDTA", 0.1, 0.5, 0.6],
      ["Hydroxyethylcellulose", 0.1, 0.5, 0.3],
      ["Maleic Acid", 0.2, 1.5, 0.04],
      ["Histidine", 0.1, 1, 0.06],
      ["Arginine", 0.2, 1.5, 0.05],
      ["Panthenol", 0.1, 0.5, 0.3],
      ["Hydrolyzed Keratin", 0.05, 0.3, 0.2],
      ["Argania Spinosa Kernel Oil", 0.05, 0.3, 0.15],
      ["Propylene Glycol", 0.5, 4, 0.4],
      ["Silica", 0.05, 0.3, 0.1],
    ],
    names: ["Permanent Crème Colour", "Permanent Colour Crème", "Oxidative Colour Gel", "Grey Coverage Colour", "Vibrant Reds Colour"],
  },
  "Demi-permanent colour": {
    code: "DP",
    weight: 0.07,
    ph: [6.0, 8.6],
    aqua: true,
    base: [
      ["Cocamidopropyl Betaine", 2, 6, 1],
      ["Glycerin", 1, 5, 1],
      ["Hydroxyethylcellulose", 0.3, 1.2, 1],
      ["Parfum", 0.2, 0.5, 1],
    ],
    groups: [
      {
        pick: [1, 3],
        items: [
          ["HC Blue No. 2", 0.05, 1, 1],
          ["HC Yellow No. 2", 0.05, 0.8, 1],
          ["HC Red No. 3", 0.05, 0.6, 0.8],
          ["Basic Red 51", 0.01, 0.3, 0.7],
          ["Basic Yellow 87", 0.01, 0.3, 0.6],
          ["2-Amino-6-Chloro-4-Nitrophenol", 0.05, 0.5, 0.5],
        ],
      },
    ],
    optional: [
      ["Ethanolamine", 0.3, 2.5, 0.6],
      ["Toluene-2,5-Diamine Sulfate", 0.1, 1, 0.4],
      ["Citric Acid", 0.1, 0.8, 0.4],
      ["Panthenol", 0.1, 0.5, 0.4],
      ["Polyquaternium-10", 0.1, 0.5, 0.3],
      ["Sodium Benzoate", 0.2, 0.5, 0.5],
    ],
    names: ["Demi-permanent Gloss", "Tone-on-Tone Colour", "Acidic Toner", "Colour Refresh Glaze"],
  },
  Lightener: {
    code: "LT",
    weight: 0.09,
    ph: [9.5, 11.0],
    aqua: false,
    base: [["Potassium Persulfate", 25, 45, 1]],
    groups: [
      {
        pick: [1, 1],
        items: [
          ["Sodium Silicate", 5, 20, 1],
          ["Sodium Metasilicate", 1.5, 10, 1],
          ["Magnesium Carbonate", 3, 12, 0.5],
        ],
      },
    ],
    optional: [
      ["Ammonium Persulfate", 5, 20, 0.7],
      ["Sodium Persulfate", 2, 10, 0.5],
      ["Paraffinum Liquidum", 15, 30, 0.45],
      ["Silica", 0.5, 3, 0.6],
      ["Guar Gum", 0.5, 2, 0.4],
      ["Hydroxyethylcellulose", 0.5, 2, 0.4],
      ["Bis-Aminopropyl Diglycol Dimaleate", 0.5, 4, 0.08],
      ["Maleic Acid", 0.2, 2, 0.08],
      ["Succinic Acid", 0.2, 2, 0.05],
      ["Disodium EDTA", 0.1, 0.5, 0.5],
    ],
    names: ["Lightening Powder", "Bleach Paste", "Clay Lightener", "Freehand Lightener", "Blonding Powder"],
  },
  Developer: {
    code: "DV",
    weight: 0.05,
    ph: [2.5, 4.0],
    aqua: true,
    base: [
      ["Hydrogen Peroxide", 1.9, 12, 1],
      ["Cetearyl Alcohol", 1, 4, 1],
      ["Etidronic Acid", 0.1, 0.5, 1],
    ],
    groups: [],
    optional: [
      ["Phosphoric Acid", 0.05, 0.2, 0.5],
      ["Disodium Pyrophosphate", 0.05, 0.2, 0.5],
      ["Sodium Stannate", 0.01, 0.05, 0.4],
      ["Paraffinum Liquidum", 1, 5, 0.3],
      ["Ceteareth-25", 0.5, 2, 0.6],
    ],
    names: ["Crème Developer", "Oxidant Emulsion", "Gentle Developer"],
  },
  "Bond care": {
    code: "BC",
    weight: 0.07,
    ph: [3.0, 5.5],
    aqua: true,
    base: [
      ["Citric Acid", 0.3, 2.5, 1],
      ["Glycerin", 1, 5, 1],
      ["Phenoxyethanol", 0.4, 0.9, 1],
    ],
    groups: [
      {
        pick: [1, 2],
        items: [
          ["Maleic Acid", 0.3, 4, 0.4],
          ["Succinic Acid", 0.3, 3, 0.3],
          ["Bis-Aminopropyl Diglycol Dimaleate", 0.5, 12, 0.2],
          ["Tartaric Acid", 0.3, 2, 0.1],
          ["Glyoxylic Acid", 0.2, 1.5, 0.08],
        ],
      },
    ],
    optional: [
      ["Glycine", 0.1, 1.5, 0.25],
      ["Arginine", 0.1, 1, 0.2],
      ["Serine", 0.05, 0.5, 0.15],
      ["Behentrimonium Chloride", 1, 3, 0.5],
      ["Cetearyl Alcohol", 2, 6, 0.6],
      ["Polyquaternium-10", 0.1, 0.6, 0.3],
      ["Hydrolyzed Keratin", 0.05, 0.5, 0.4],
      ["Panthenol", 0.1, 0.8, 0.5],
    ],
    names: ["Bond Repair Treatment", "Plex Additive", "Fibre Rebuild Serum", "Post-Colour Sealer", "Bond Mask"],
  },
  Shampoo: {
    code: "SH",
    weight: 0.18,
    ph: [4.5, 6.2],
    aqua: true,
    base: [
      ["Cocamidopropyl Betaine", 2, 6, 1],
      ["Sodium Chloride", 0.5, 2, 1],
      ["Sodium Benzoate", 0.3, 0.6, 1],
      ["Parfum", 0.3, 0.8, 1],
      ["Citric Acid", 0.1, 0.6, 1],
    ],
    groups: [
      {
        pick: [1, 1],
        items: [
          ["Sodium Laureth Sulfate", 8, 14, 0.55],
          ["Sodium Cocoyl Isethionate", 4, 10, 0.25],
          ["Sodium Lauroyl Methyl Isethionate", 4, 9, 0.2],
        ],
      },
    ],
    optional: [
      ["Coco-Glucoside", 1, 4, 0.3],
      ["Glycol Distearate", 0.5, 2, 0.3],
      ["Polyquaternium-10", 0.1, 0.5, 0.5],
      ["Guar Hydroxypropyltrimonium Chloride", 0.1, 0.4, 0.4],
      ["Panthenol", 0.1, 0.5, 0.5],
      ["Piroctone Olamine", 0.1, 0.5, 0.1],
      ["Hydrolyzed Keratin", 0.05, 0.3, 0.2],
      ["Dimethiconol", 0.5, 2, 0.2],
      ["Maleic Acid", 0.1, 0.8, 0.04],
      ["Bis-Aminopropyl Diglycol Dimaleate", 0.1, 1, 0.02],
    ],
    names: ["Colour Protect Shampoo", "Repair Shampoo", "Volume Shampoo", "Moisture Shampoo", "Purple Toning Shampoo", "Scalp Balance Shampoo"],
  },
  "Conditioner & mask": {
    code: "CM",
    weight: 0.14,
    ph: [3.5, 5.0],
    aqua: true,
    base: [
      ["Cetearyl Alcohol", 3, 8, 1],
      ["Glycerin", 1, 4, 1],
      ["Phenoxyethanol", 0.4, 0.9, 1],
      ["Parfum", 0.2, 0.6, 1],
    ],
    groups: [
      {
        pick: [1, 1],
        items: [
          ["Behentrimonium Chloride", 1, 3, 0.6],
          ["Cetrimonium Chloride", 0.5, 2, 0.3],
          ["Stearamidopropyl Dimethylamine", 0.5, 2, 0.2],
        ],
      },
    ],
    optional: [
      ["Amodimethicone", 0.2, 2, 0.4],
      ["Dimethicone", 0.5, 3, 0.5],
      ["Argania Spinosa Kernel Oil", 0.05, 0.5, 0.3],
      ["Panthenol", 0.1, 0.5, 0.5],
      ["Hydrolyzed Keratin", 0.05, 0.5, 0.3],
      ["Lactic Acid", 0.1, 0.8, 0.4],
      ["Citric Acid", 0.1, 0.5, 0.5],
      ["Maleic Acid", 0.1, 1, 0.05],
      ["Succinic Acid", 0.1, 1, 0.05],
      ["Glycine", 0.1, 0.8, 0.08],
      ["Bis-Aminopropyl Diglycol Dimaleate", 0.1, 2, 0.03],
      ["Polyquaternium-10", 0.05, 0.5, 0.2],
    ],
    names: ["Colour Protect Conditioner", "Repair Mask", "Moisture Conditioner", "Leave-in Conditioner", "Smoothing Mask"],
  },
  Styling: {
    code: "ST",
    weight: 0.12,
    ph: [5.0, 7.0],
    aqua: true,
    base: [
      ["Glycerin", 0.5, 3, 1],
      ["PEG-40 Hydrogenated Castor Oil", 0.2, 1, 1],
      ["Parfum", 0.1, 0.4, 1],
    ],
    groups: [
      {
        pick: [1, 2],
        items: [
          ["VP/VA Copolymer", 2, 6, 1],
          ["PVP", 1, 5, 0.6],
          ["Acrylates Copolymer", 1, 5, 0.6],
          ["Polyquaternium-11", 0.5, 3, 0.5],
          ["Cera Alba", 5, 15, 0.3],
        ],
      },
    ],
    optional: [
      ["Alcohol Denat.", 10, 40, 0.4],
      ["Butane", 10, 30, 0.25],
      ["Propane", 5, 15, 0.25],
      ["Panthenol", 0.1, 0.5, 0.4],
      ["Aminomethyl Propanol", 0.1, 0.8, 0.3],
      ["Silica Dimethyl Silylate", 0.5, 3, 0.15],
    ],
    names: ["Texture Spray", "Strong Hold Gel", "Volume Mousse", "Finishing Hairspray", "Sculpting Wax", "Heat Protect Spray"],
  },
  "Perm & texture": {
    code: "PT",
    weight: 0.04,
    ph: [7.5, 9.5],
    aqua: true,
    base: [
      ["Ammonium Bicarbonate", 1, 4, 1],
      ["Polyquaternium-6", 0.2, 1, 1],
    ],
    groups: [
      {
        pick: [1, 1],
        items: [
          ["Ammonium Thioglycolate", 5, 11, 0.6],
          ["Cysteamine HCl", 3, 8, 0.3],
          ["Glyceryl Thioglycolate", 5, 10, 0.1],
        ],
      },
    ],
    optional: [
      ["Ammonia", 0.5, 2, 0.4],
      ["Ethanolamine", 0.5, 3, 0.3],
      ["Hydrolyzed Keratin", 0.05, 0.3, 0.3],
      ["Panthenol", 0.1, 0.4, 0.3],
    ],
    names: ["Perm Lotion", "Curl Forming Lotion", "Texture Wave Lotion"],
  },
};

export const CATEGORIES = Object.keys(TEMPLATES) as Category[];

export const DOMAIN_OWNERS: Record<Category, string> = {
  "Permanent colour": "Dr. Katrin Vogel",
  "Demi-permanent colour": "Dr. Katrin Vogel",
  Lightener: "Dr. Marco Bianchi",
  Developer: "Dr. Marco Bianchi",
  "Bond care": "Dr. Sophie Laurent",
  Shampoo: "Dr. Sophie Laurent",
  "Conditioner & mask": "Dr. Sophie Laurent",
  Styling: "Dr. Jonas Weber",
  "Perm & texture": "Dr. Jonas Weber",
};

export const DOMAINS = [
  { name: "Hair colour", owner: "Dr. Katrin Vogel", categories: ["Permanent colour", "Demi-permanent colour"] as Category[] },
  { name: "Lighteners & developers", owner: "Dr. Marco Bianchi", categories: ["Lightener", "Developer"] as Category[] },
  { name: "Care & bond", owner: "Dr. Sophie Laurent", categories: ["Bond care", "Shampoo", "Conditioner & mask"] as Category[] },
  { name: "Styling & texture", owner: "Dr. Jonas Weber", categories: ["Styling", "Perm & texture"] as Category[] },
];

export const SITES = ["Darmstadt", "Darmstadt", "Hünfeld", "Rothenkirchen", "Calais", "Cincinnati"];
