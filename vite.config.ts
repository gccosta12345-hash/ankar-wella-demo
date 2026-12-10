import { defineConfig, loadEnv, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// Serves POST /api/assistant from the dev server, so the Anthropic API key
// stays in .env on this machine and never reaches the browser.
function assistantApi(): Plugin {
  return {
    name: "assistant-api",
    configureServer(server) {
      server.middlewares.use("/api/assistant", async (req, res) => {
        const mod = await server.ssrLoadModule("/server/assistant.ts");
        await mod.handleAssistant(req, res);
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  for (const k of ["ANTHROPIC_API_KEY", "ASSISTANT_MODEL", "ASSISTANT_EFFORT"]) {
    if (env[k] && !process.env[k]) process.env[k] = env[k];
  }
  return {
    plugins: [react(), tailwindcss(), assistantApi()],
    server: { port: 5173, open: !process.env.CI && !process.env.NO_OPEN },
  };
});
