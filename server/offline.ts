import { getFormulation } from "../src/data/formulations";
import { CURRENT_WEEK } from "../src/data/patents";
import { byRisk, getScreening, getWeekScreening } from "../src/data/screening";
import { cycleSummary, findPatent } from "./tools";

// Scripted answers built from the demo data, used when live Claude answers are unavailable.
export const OFFLINE_NOTE = "connect an API key for full analysis";

export function scripted(prompt: string, ctx: { label?: string; detail?: string }) {
  const q = prompt.toLowerCase();
  const ref = prompt.match(/\b(EP|WO|US|DE|CN|JP|KR)[\s\d/,.-]{6,}\w*/i)?.[0] ?? ctx.label?.match(/\b(EP|WO|US|DE|CN|JP|KR)[\s\d/,.-]{6,}\w*/i)?.[0];
  const p = ref ? findPatent(ref) : undefined;

  if (p && !/meeting|briefing|this week/.test(q)) {
    const s = getScreening(p.id);
    const rows = s.matches
      .slice(0, 4)
      .map((m) => {
        const f = getFormulation(m.formulationId)!;
        return `| ${f.id} | ${f.name} | ${f.firstMarketed ?? "in development"} | ${m.relation === "prior-art" ? "Prior art" : m.relation === "internal" ? "Internal (not public)" : "FTO risk"} |`;
      })
      .join("\n");
    return `**${p.number}** (${p.applicant}, ${p.granted ? "granted" : "published application"}, priority ${p.priorityDate}) — **${s.risk} risk**.

${s.highCount ? `${s.highCount} Wella formulations meet every element of claim 1: ${s.priorArtCount} were on the market before the priority date, ${s.ftoCount} came later or are in development.` : `No formulation meets every element; ${s.watchCount} are near-misses on amounts or pH.`}

| Formulation | Name | First marketed | Position |
|---|---|---|---|
${rows}

**Recommendation: ${s.recommendation}.** ${s.recommendation === "File third-party observation" ? "Our pre-priority products appear to anticipate claim 1 — file observations with evidence of the composition (sample analysis, SDS) before examination concludes." : s.recommendation === "Consider opposition" ? "Pre-priority Wella products support an opposition within the 9-month window; this also clears the later products." : s.recommendation === "FTO review" ? "Request an FTO opinion and prepare a design-around for the affected products." : "Keep on watch for claim amendments during prosecution."}

_Offline mode — ${OFFLINE_NOTE}._`;
  }
  if (/meeting|briefing|talking points|decision/.test(q)) {
    const items = cycleSummary().filter((r) => r.screening.risk === "High");
    return `**December monitoring meeting — decisions needed (${items.length})**

| Document | Applicant | Overlap | Recommendation |
|---|---|---|---|
${items.map((r) => `| ${r.patent.number} | ${r.patent.applicant} | ${r.screening.highCount} formulations (${r.screening.priorArtCount} prior art) | ${r.screening.recommendation} |`).join("\n")}

Suggested order: start with granted documents (opposition deadlines and FTO), then the third-party observation candidates, then the watch list.

_Offline mode — ${OFFLINE_NOTE}._`;
  }
  const rows = getWeekScreening(CURRENT_WEEK).sort(byRisk).filter((r) => r.screening.risk === "High");
  return `**Week ${CURRENT_WEEK}: ${getWeekScreening(CURRENT_WEEK).length} new documents screened, ${rows.length} high risk.**

| Document | Hits (prior art) | Action |
|---|---|---|
${rows.map((r) => `| ${r.patent.number} · ${r.patent.applicant.split(/[ ,]/)[0]} | ${r.screening.highCount} (${r.screening.priorArtCount}) | ${r.screening.recommendation} |`).join("\n")}

The two most urgent: **EP 4 805 912 B1** (Henkel, granted — our Lightening Paste 9+ launched after their priority; opposition window to 9 Sep 2027) and **EP 4 812 337 A1** (L'Oréal — our ME+ Base A has been on the market since 2018, a strong third-party observation case).

_Offline mode — ${OFFLINE_NOTE}._`;
}
