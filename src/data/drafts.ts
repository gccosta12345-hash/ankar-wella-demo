import { oppositionDeadline } from "./engine";
import { getFormulation } from "./formulations";
import type { ClaimElement, FormulationMatch, Patent, ScreeningResult } from "./types";

const d = (iso?: string) =>
  iso ? new Date(iso + "T00:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }) : "—";

const yearsBetween = (a: string, b: string) => Math.round(((Date.parse(b) - Date.parse(a)) / (365.25 * 864e5)) * 10) / 10;

export function relationInsight(m: FormulationMatch, p: Patent) {
  const f = getFormulation(m.formulationId)!;
  if (m.relation === "prior-art")
    return {
      tone: "violet" as const,
      title: "Potential prior art",
      text: `${f.id} was first marketed on ${d(f.firstMarketed)}, ${yearsBetween(f.firstMarketed!, p.priorityDate)} years before the priority date (${d(p.priorityDate)}). If the composition was made available to the public, it anticipates claim 1 → basis for ${p.granted ? (p.office === "EP" ? "an opposition (Art. 100(a), 54 EPC)" : "a validity challenge") : "a third-party observation"}. Note: concentrations are not printed on pack — public availability of the claimed ranges should be evidenced (e.g. analysis of a purchased sample, SDS, technical data sheets).`,
    };
  if (m.relation === "internal")
    return {
      tone: "slate" as const,
      title: "Internal, not public",
      text: `${f.id} was created on ${d(f.created)} (before priority) but never launched, so it is not prior art. It may support a prior-use right in Germany (§ 12 PatG) if serious preparations for use were made before ${d(p.priorityDate)}.`,
    };
  return {
    tone: "red" as const,
    title: "Freedom-to-operate exposure",
    text: `${f.id} ${f.status === "Development" ? `is in development (created ${d(f.created)})` : `was launched on ${d(f.firstMarketed)}`}, after the priority date. It falls within claim 1 ${p.granted ? "as granted" : "as published"}; ${p.granted ? "an FTO opinion is needed (design-around, licence or invalidity)." : "monitor prosecution and prepare a design-around before grant."}`,
  };
}

export function whyItMatters(p: Patent, s: ScreeningResult) {
  const kind = p.granted ? "granted patent" : "published application";
  if (s.risk === "Low") return `${p.applicant}'s ${kind} does not read on any Wella formulation: at least one element of claim 1 is absent from all ${"10,412"} formulations screened. Auto-cleared; no action needed.`;
  const parts = [
    `${p.applicant}'s ${kind} claims ${p.title.charAt(0).toLowerCase() + p.title.slice(1)}.`,
    s.highCount
      ? `${s.highCount} Wella formulation${s.highCount > 1 ? "s meet" : " meets"} every element of claim 1 — ${s.priorArtCount} marketed before the ${d(p.priorityDate)} priority date and ${s.ftoCount} launched after it or still in development.`
      : `No formulation meets every element of claim 1, but ${s.watchCount} come within the claimed ranges on all but amounts or pH.`,
  ];
  if (s.recommendation === "File third-party observation")
    parts.push(`Because Wella products with the claimed composition were on the market before the priority date, the application appears to lack novelty: a third-party observation before examination concludes is the most efficient response.`);
  if (s.recommendation === "Consider opposition")
    parts.push(`The patent is granted and Wella products predate it: an opposition before ${d(oppositionDeadline(p) ?? undefined)} would remove the risk for all ${s.ftoCount} later products.`);
  if (s.recommendation === "Challenge validity") parts.push(`Wella products predate the priority date; consider a validity challenge (e.g. post-grant review / IPR) if the products are commercially relevant in this jurisdiction.`);
  if (s.recommendation === "FTO review") parts.push(`No Wella prior art was found for the overlapping formulations, so an FTO review is needed for the products that fall within the claim.`);
  if (s.recommendation === "Put on watch") parts.push(`Keep on watch: claims could be amended during prosecution to cover the near-miss formulations.`);
  return parts.join(" ");
}

export type DraftKind = "tpo" | "opposition" | "fto";

export function draftKindFor(s: ScreeningResult, p: Patent): DraftKind {
  if (s.recommendation === "File third-party observation") return "tpo";
  if (p.granted && s.priorArtCount > 0) return "opposition";
  return "fto";
}

function elementRows(elements: ClaimElement[], m: FormulationMatch, mode: "disclosure" | "presence" = "disclosure") {
  const label = (st: string) => (st === "partial" ? "Outside claimed range" : mode === "disclosure" ? (st === "met" ? "Disclosed" : "Not disclosed") : st === "met" ? "Present" : "Absent");
  return elements
    .map((e, i) => {
      const r = m.results.find((x) => x.elementId === e.id)!;
      return `<tr><td>1.${String.fromCharCode(97 + i)}</td><td>${e.text}</td><td>${r.evidence}</td><td>${label(r.status)}</td></tr>`;
    })
    .join("");
}

export function buildDraft(kind: DraftKind, p: Patent, s: ScreeningResult) {
  const claim = p.claims[0];
  const priorArt = s.matches.filter((m) => m.coverage === 1 && m.relation === "prior-art").slice(0, 3);
  const fto = s.matches.filter((m) => m.relation === "fto").slice(0, 6);
  const today = d("2026-12-10");

  if (kind === "tpo") {
    const forum =
      p.office === "EP" ? "Third-party observations under Article 115 EPC" : p.office === "US" ? "Preissuance submission under 35 U.S.C. § 122(e)" : p.office === "WO" ? "Third-party observations under the PCT (ePCT)" : "Third-party observations";
    const docs = priorArt
      .map((m, i) => {
        const f = getFormulation(m.formulationId)!;
        return `<li><b>D${i + 1}</b> — Wella product “${f.name}” (internal ref. ${f.id}), placed on the market on ${d(f.firstMarketed)}. Evidence: launch documentation, product packaging with INCI declaration, analysis of a commercial sample.</li>`;
      })
      .join("");
    const html = `
<h1>${forum}</h1>
<p><b>Re:</b> ${p.number} — ${p.title}<br/><b>Applicant:</b> ${p.applicant}<br/><b>Priority date:</b> ${d(p.priorityDate)}<br/><b>Filed by:</b> Wella (may be filed anonymously)<br/><b>Date:</b> ${today}</p>
<h2>1. Request</h2>
<p>The observer submits that the subject-matter of at least claim 1 lacks novelty (Art. 54 EPC) and, in the alternative, inventive step (Art. 56 EPC) in view of the documents listed below, which were made available to the public before the priority date.</p>
<h2>2. Evidence</h2><ul>${docs}</ul>
<h2>3. Feature analysis — claim 1 vs D1</h2>
<table><tr><th>Feature</th><th>Claim 1</th><th>D1</th><th>Assessment</th></tr>${priorArt[0] ? elementRows(claim.elements, priorArt[0]) : ""}</table>
<h2>4. Novelty</h2>
<p>D1 discloses every feature of claim 1 in combination, including the claimed concentration ranges, which fall entirely within the ranges claimed. As a commercial product, D1 was available to the public and could be analysed by the skilled person without undue burden (G 1/92). Claim 1 is therefore not new.</p>
<h2>5. Inventive step (auxiliary)</h2>
<p>Should the applicant restrict the claimed ranges, the remaining differences would represent arbitrary selections without a demonstrated technical effect over D1 and the common general knowledge of oxidative hair colour formulation.</p>
<h2>6. Dependent claims</h2>
<p>${p.claims
      .slice(1)
      .map((c) => `Claim ${c.num}: ${c.text}`)
      .join("<br/>")}<br/>The additional features of the dependent claims are either disclosed in D1–D${Math.max(1, priorArt.length)} or represent routine options.</p>
<p><i>Draft prepared by Ankar for review by Wella IP. Verify evidence and public availability before filing.</i></p>`;
    return { title: `Third-party observation — ${p.number}`, filename: `TPO_${p.id}.doc`, html };
  }

  if (kind === "opposition") {
    const html = `
<h1>Notice of opposition — outline</h1>
<p><b>Patent:</b> ${p.number} — ${p.title}<br/><b>Proprietor:</b> ${p.applicant}<br/><b>Mention of grant:</b> ${d(p.pubDate)}<br/><b>Opposition period ends:</b> ${d(oppositionDeadline(p) ?? undefined)}<br/><b>Opponent:</b> Wella (or straw man)</p>
<h2>1. Extent of opposition</h2><p>The patent is opposed in its entirety.</p>
<h2>2. Grounds</h2><p>Art. 100(a) EPC — lack of novelty (Art. 54) and lack of inventive step (Art. 56).</p>
<h2>3. Evidence</h2><ul>${priorArt
      .map((m, i) => {
        const f = getFormulation(m.formulationId)!;
        return `<li><b>D${i + 1}</b> — Prior public use: “${f.name}” (${f.id}), on the market since ${d(f.firstMarketed)}.</li>`;
      })
      .join("")}</ul>
<h2>4. Feature analysis — claim 1 vs D1</h2><table><tr><th>Feature</th><th>Claim 1</th><th>D1</th><th>Assessment</th></tr>${priorArt[0] ? elementRows(claim.elements, priorArt[0]) : ""}</table>
<h2>5. Products at risk if the patent is maintained</h2><ul>${fto.map((m) => `<li>${m.formulationId} — ${getFormulation(m.formulationId)!.name}</li>`).join("")}</ul>
<h2>6. Next steps</h2><ol><li>Secure evidence of public availability (launch records, invoices, retained samples).</li><li>Commission analysis of retained samples to evidence the concentrations.</li><li>Instruct outside counsel; budget decision at the monthly monitoring meeting.</li></ol>
<p><i>Draft outline prepared by Ankar for review by Wella IP.</i></p>`;
    return { title: `Opposition outline — ${p.number}`, filename: `Opposition_${p.id}.doc`, html };
  }

  const html = `
<h1>FTO review request</h1>
<p><b>Document:</b> ${p.number} — ${p.title}<br/><b>Applicant / proprietor:</b> ${p.applicant}<br/><b>Status:</b> ${p.granted ? "Granted" : "Pending application"}<br/><b>Priority date:</b> ${d(p.priorityDate)}</p>
<h2>1. Products within the scope of claim 1</h2>
<table><tr><th>Formulation</th><th>Status</th><th>Launch / created</th></tr>${fto
    .map((m) => {
      const f = getFormulation(m.formulationId)!;
      return `<tr><td>${f.id} — ${f.name}</td><td>${f.status}</td><td>${d(f.firstMarketed ?? f.created)}</td></tr>`;
    })
    .join("")}</table>
<h2>2. Claim chart (first product)</h2><table><tr><th>Feature</th><th>Claim 1</th><th>Formulation</th><th>Assessment</th></tr>${fto[0] ? elementRows(claim.elements, fto[0], "presence") : ""}</table>
<h2>3. Questions for counsel</h2><ol><li>Scope of claim 1 as granted/pending; likely amendments during prosecution.</li><li>Validity: search for prior art predating ${d(p.priorityDate)} (Ankar prior art search attached).</li><li>Design-around options within formulation constraints (see R&D pre-check).</li></ol>
<p><i>Prepared by Ankar for review by Wella IP.</i></p>`;
  return { title: `FTO review request — ${p.number}`, filename: `FTO_${p.id}.doc`, html };
}
