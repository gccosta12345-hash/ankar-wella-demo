import { screenPatent } from "./engine";
import { getFormulations } from "./formulations";
import { getPatent, getWeekPatents } from "./patents";
import type { ScreeningResult } from "./types";

const results = new Map<string, ScreeningResult>();

export function getScreening(patentId: string): ScreeningResult {
  let r = results.get(patentId);
  if (!r) {
    const p = getPatent(patentId);
    if (!p) throw new Error(`Unknown patent ${patentId}`);
    r = screenPatent(p, getFormulations());
    results.set(patentId, r);
  }
  return r;
}

export function getWeekScreening(week: number) {
  return getWeekPatents(week).map((p) => ({ patent: p, screening: getScreening(p.id) }));
}

const riskOrder = { High: 0, Watch: 1, Low: 2 } as const;
const heroRank = (p: { hero?: boolean; id: string }) => (p.hero ? HERO_ORDER.indexOf(p.id) : 99);
const HERO_ORDER = ["EP4812337A1", "EP4805912B1", "US12487220B2", "WO2026241877A1", "US20260389114A1", "EP4809260A1", "EP4811045A1"];
export const byRisk = <T extends { screening: ScreeningResult; patent: { hero?: boolean; id: string } }>(a: T, b: T) =>
  riskOrder[a.screening.risk] - riskOrder[b.screening.risk] ||
  heroRank(a.patent) - heroRank(b.patent) ||
  b.screening.highCount - a.screening.highCount ||
  b.screening.watchCount - a.screening.watchCount;

export const CYCLE_WEEKS = [49, 50]; // December 2026 monitoring cycle

export interface Exposure {
  patentId: string;
  coverage: number;
  relation: import("./types").Relation;
}
let exposure: Map<string, Exposure[]> | null = null;
/** formulationId → patents in the current monthly cycle that read on it */
export function getExposureIndex() {
  if (exposure) return exposure;
  exposure = new Map();
  for (const w of CYCLE_WEEKS)
    for (const { patent, screening } of getWeekScreening(w))
      for (const m of screening.matches) {
        const list = exposure.get(m.formulationId) ?? [];
        list.push({ patentId: patent.id, coverage: m.coverage, relation: m.relation });
        exposure.set(m.formulationId, list);
      }
  return exposure;
}
