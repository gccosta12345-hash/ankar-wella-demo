export type Category =
  | "Permanent colour"
  | "Demi-permanent colour"
  | "Lightener"
  | "Developer"
  | "Bond care"
  | "Shampoo"
  | "Conditioner & mask"
  | "Styling"
  | "Perm & texture";

export interface Ingredient {
  inci: string;
  pct: number; // wt%
}

export type FormulationStatus = "Market" | "Development" | "Discontinued";

export interface Formulation {
  id: string;
  name: string;
  category: Category;
  status: FormulationStatus;
  created: string; // ISO date
  firstMarketed?: string; // ISO date, only for Market / Discontinued
  ph: number;
  ingredients: Ingredient[];
  owner: string; // domain owner
  patentFamily?: string; // Wella patent protecting it
  site: string;
}

export type ClaimElement =
  | { id: string; kind: "ingredient"; text: string; anyOf: string[]; min?: number; max?: number }
  | { id: string; kind: "ph"; text: string; min: number; max: number }
  | { id: string; kind: "category"; text: string; categories: Category[] }
  | { id: string; kind: "absent"; text: string; anyOf: string[] }
  | { id: string; kind: "novel"; text: string };

export interface Claim {
  num: number;
  independent: boolean;
  text: string;
  elements: ClaimElement[];
}

export type PubKind = "A1" | "A2" | "B1" | "B2";

export interface Patent {
  id: string; // stable id, e.g. "EP4812337A1"
  number: string; // display, e.g. "EP 4 812 337 A1"
  title: string;
  applicant: string;
  office: "EP" | "WO" | "US" | "DE" | "CN" | "JP" | "KR";
  kind: PubKind;
  granted: boolean;
  pubDate: string;
  priorityDate: string;
  filingDate: string;
  week: number; // ISO week of publication (2026)
  domain: Category;
  alertProfile: string;
  abstract: string;
  claims: Claim[];
  hero?: boolean;
  ipc: string[];
  family: number;
}

export type ElementStatus = "met" | "partial" | "not";

export interface ElementResult {
  elementId: string;
  status: ElementStatus;
  evidence: string;
}

export type Relation = "prior-art" | "fto" | "internal";

export interface FormulationMatch {
  formulationId: string;
  coverage: number; // 0..1
  results: ElementResult[];
  relation: Relation;
}

export type Risk = "High" | "Watch" | "Low";

export type Recommendation =
  | "File third-party observation"
  | "Consider opposition"
  | "Challenge validity"
  | "FTO review"
  | "Put on watch"
  | "No action";

export interface ScreeningResult {
  patentId: string;
  risk: Risk;
  recommendation: Recommendation;
  matches: FormulationMatch[]; // sorted by coverage desc, only >= 0.5
  highCount: number;
  watchCount: number;
  priorArtCount: number;
  ftoCount: number;
}

export interface WellaPatent {
  id: string;
  number: string;
  title: string;
  status: "Granted" | "Pending";
  priorityDate: string;
  expiry: string;
  claims: Claim[];
  countries: string[];
  protects: string; // product line
}

export interface MarketProduct {
  id: string;
  gnpdId: string;
  name: string;
  brand: string;
  company: string;
  category: Category;
  launch: string;
  country: string;
  launchType: "New product" | "New variety/range extension" | "Relaunch" | "New formulation";
  ingredients: Ingredient[];
  ph: number;
  source: string; // file it came from
}
