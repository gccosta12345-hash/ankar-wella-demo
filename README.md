# Ankar × Wella — patent monitoring demo

A clickable mock of the Ankar platform built around Wella's needs from the 9 Dec 2026 intro call (Isilay Keser, IP Manager). The look follows the real Ankar UI (left nav, working panel, Assistant panel). New Wella-specific modules sit under **Wella IP workflows** in the nav.

> **All data is fictional.** Patent numbers, claims, formulations, Mintel products and Wella patents are generated for the demo. Real company names are used for realism, but no document or product here is real. Don't share outside the demo context.

![Patent Monitoring](docs/screenshots/monitoring.png)

## What it shows

| Wella pain point (from the call) | Where in the demo |
|---|---|
| ~200 new published/granted patents a week; screening them against 10,000+ formulations depends on scientists remembering formulas | **Patent Monitoring**: weekly alert inbox, auto-screened against 10,412 formulations. Each document gets a risk level (High / Watch / Low), a recommendation and a domain owner |
| Detect overlap and decide between a third-party observation, an opposition or a watch | **Patent detail**: claim 1 split into elements, claim chart against each matched formulation, and a **prior art vs FTO** split (launched before or after the priority date). Also drafts a TPO, an opposition outline or an FTO request (export to .doc) |
| Monthly patent monitoring meeting | **Monitoring Meetings**: auto-built December meeting pack, decisions to take, domain-owner review progress, export, decision log |
| Formulas live in an internal R&D tool, and exporting to Excel "would take ages" | **Formulation Library**: shown as connected to the "R&D Formulation System" by API (also accepts SDF/CSV/JSON). Search by INCI, plus per-formulation patent exposure |
| Mintel: competitor products vs Wella patents (infringement), and as prior-art evidence | **Market Watch**: parsed GNPD exports, infringement candidates with claim charts, upload flow. Native API shown as "in discussion" |
| Pierre's R&D angle | **R&D Pre-check**: edit a draft formulation, run an FTO pre-check, get design-around suggestions, and draft an invention disclosure |
| "How is this different from Copilot?" | **Assistant** (right panel): live Claude with tools over the workspace data. It knows the page you're on |

## Run it

Requires Node 22+.

```bash
npm install
```

```bash
cp .env.example .env   # then put your Anthropic API key in ANTHROPIC_API_KEY
```

```bash
npm run dev            # opens http://localhost:5173
```

**Assistant credentials.** The Assistant runs server-side inside the Vite dev server (`server/assistant.ts`), so the key never reaches the browser. It uses the Anthropic SDK's default credential lookup: either sign in once with `ant auth login`, or set `ANTHROPIC_API_KEY` in `.env`. With no credentials it switches to **Offline mode**: scripted answers built from the same data, with an "Offline mode" badge in the Assistant header. The demo never breaks.

- Model: `claude-opus-5-5`. Server-side refusal fallback is enabled (`fallbacks: "default"`). Override with `ASSISTANT_MODEL` / `ASSISTANT_EFFORT` in `.env` (default effort `medium`; `low` answers faster).
- Tools: `list_monitoring_results`, `get_patent_analysis`, `search_formulations`, `get_formulation`, `precheck_formulation`, `market_watch` (see `server/tools.ts`).

## Put it online (Vercel)

The repo is set up to deploy as-is on [Vercel](https://vercel.com) (the free Hobby plan is enough):

1. In Vercel, choose **Add New… → Project**, import `ankar-wella-demo` from GitHub, and keep the default settings. `vercel.json` already sets the build command.
2. Before clicking **Deploy**, open **Environment Variables** and add:
   - `ANTHROPIC_API_KEY`: your key, for live Assistant answers.
   - `DEMO_ACCESS_CODE`: a code of your choice. Anyone can open the link, but only people who enter this code (Assistant → settings ⚙ → *Access code*) get live Claude answers, which spend your API credit. Everyone else gets the scripted offline answers. Leave it unset to make live answers open to anyone with the link.
   - Optional: `ASSISTANT_MODEL`, `ASSISTANT_EFFORT`.
3. Deploy. You get a `*.vercel.app` link, and every push to `main` redeploys it. If you change an environment variable later, redeploy so it takes effect.

How it works: `npm run build:vercel` (`scripts/build-vercel.mjs`) writes Vercel's Build Output API layout to `.vercel/output`. That holds the static app, the Assistant as one bundled Node function at `/api/assistant` (`server/vercel.ts`, streaming, 60 s limit), and an SPA fallback so deep links work. The data is generated in the browser and in the function, so no database is needed.

To check that it's working, open the link, then **Patent Monitoring**, and ask the Assistant a question. The header badge disappears when live answers are on. *Offline mode* means the key or the access code is missing.

## Share as a claude.ai artifact

`npm run build:artifact` builds a version of the demo that runs as a claude.ai artifact (in `dist-artifact/`). It keeps navigation in memory, and the Assistant answers on the viewer's own Claude account with the same workspace tools, running in the page. If the viewer doesn't allow that, it falls back to the scripted answers. Exports are saved as `.html`, which Word opens. Reviewers comment with claude.ai's built-in artifact comments.

## Suggested 10-minute walkthrough

1. **Configure**: the Wella workspace, editors (Isilay + four domain owners), connected data sources.
2. **Patent Monitoring**: "This morning's alert: 214 documents, already screened against all 10,412 formulations. 10 high risk, 195 auto-cleared." Click **Re-run screening** to show the agent steps.
3. Open **EP 4 812 337 A1 (L'Oréal)**: claim chart vs *ME+ Base A*, on the market since 2018, five years before L'Oréal's priority date → prior art → **Draft third-party observation** → Export .doc. Point out that 15 formulations match, where a scientist might have remembered one.
4. Open **EP 4 805 912 B1 (Henkel, granted)**: *Lightening Paste 9+* launched **after** the priority date → FTO risk. The 2019 feasibility work is internal and not prior art (but a possible prior-use right). Show the opposition deadline and Dr. Bianchi's comment.
5. **Monitoring Meetings**: the December pack builds itself. Record a decision, then Export pack.
6. **Formulation Library**: "No Excel export: connected to your R&D system." Filter *Patent exposure this cycle*. Search "Maleic Acid".
7. **Market Watch**: Mintel exports → *Lightening Powder Ultra 9-Lift* (Henkel) reads on Wella's EP 3 761 204 B1.
8. **R&D Pre-check**: load *Project AURA – lab batch 15* → Run → it hits this week's L'Oréal filing. Design-around: shift the pH to 10.7. Then Draft invention disclosure.
9. **Assistant**: ask "Which granted patents create FTO risk for products on the market?" or "Prepare talking points for the December monitoring meeting".

Use **Settings → Reset demo state** between sessions. Statuses, flags, comments and decisions are stored in the browser's localStorage.

More screenshots: [patent detail](docs/screenshots/patent-detail.png) · [meetings](docs/screenshots/meetings.png) · [market watch](docs/screenshots/market-watch.png) · [pre-check](docs/screenshots/precheck.png)

## Customise

- Signed-in user: `CURRENT_USER` in `src/store.tsx` (currently Isilay Keser).
- Headline patents and formulations: `HERO` in `src/data/patents.ts`, `HERO_FORMULATIONS` in `src/data/formulations.ts`.
- Alert queries (swap in Isilay's real keywords after the 17 Dec call): `ALERT_PROFILES` in `src/data/patents.ts`.
- Domain owners: `src/data/catalog.ts`.
- Mintel products and Wella portfolio: `src/data/market.ts`.
- The generators are seeded, so every load produces identical data.

## Structure

```
server/            Assistant API (Claude + tools), served by the Vite dev server locally and as a Vercel function online
scripts/           build-vercel.mjs: Vercel Build Output API build
src/data/          Demo data generators + the claim-matching engine (engine.ts)
src/pages/         Monitoring, PatentDetail, Formulations, Meetings, MarketWatch, PreCheck, Configure
src/components/    Sidebar, AssistantPanel, UI primitives
```
