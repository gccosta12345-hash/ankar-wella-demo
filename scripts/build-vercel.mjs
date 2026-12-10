// Builds the demo in Vercel's Build Output API (v3) layout:
//   .vercel/output/static/                      the React app (from `vite build`)
//   .vercel/output/functions/api/assistant.func the Assistant API, bundled into one file
//   .vercel/output/config.json                  routing: files first, then the SPA fallback
// Vercel runs this via vercel.json's buildCommand and deploys .vercel/output as-is.
import { cpSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { build } from "vite";

const OUT = ".vercel/output";
const FUNC = `${OUT}/functions/api/assistant.func`;

rmSync(OUT, { recursive: true, force: true });

// 1. The app itself, built with vite.config.ts as usual.
await build();
cpSync("dist", `${OUT}/static`, { recursive: true });

// 2. The Assistant API, bundled with its dependencies so the function needs no node_modules.
await build({
  configFile: false,
  logLevel: "warn",
  ssr: { noExternal: true, target: "node" },
  build: {
    ssr: "server/vercel.ts",
    outDir: FUNC,
    emptyOutDir: true,
    target: "node22",
    minify: false,
    copyPublicDir: false,
    rollupOptions: { output: { format: "es", entryFileNames: "index.mjs" } },
  },
});
writeFileSync(`${FUNC}/package.json`, JSON.stringify({ type: "module" }));
writeFileSync(
  `${FUNC}/.vc-config.json`,
  JSON.stringify(
    {
      runtime: "nodejs22.x",
      handler: "index.mjs",
      launcherType: "Nodejs",
      shouldAddHelpers: false,
      supportsResponseStreaming: true,
      maxDuration: 60,
    },
    null,
    2,
  ),
);

// 3. Routing: serve real files, otherwise fall back to index.html so deep links work.
mkdirSync(OUT, { recursive: true });
writeFileSync(
  `${OUT}/config.json`,
  JSON.stringify(
    {
      version: 3,
      routes: [
        { src: "/assets/(.*)", headers: { "Cache-Control": "public, max-age=31536000, immutable" }, continue: true },
        { handle: "filesystem" },
        { src: "/api/(.*)", status: 404, dest: "/404" },
        { src: "/(.*)", dest: "/index.html" },
      ],
    },
    null,
    2,
  ),
);
console.log(`Vercel output written to ${OUT}`);
