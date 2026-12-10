import "./index.css";
import { StrictMode, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, MemoryRouter } from "react-router-dom";
import App from "./App";
import { IS_ARTIFACT } from "./lib/platform";
import { StoreProvider } from "./store";

// The artifact build loads Inter from Google Fonts (allowed there); the app bundles it.
if (import.meta.env.VITE_TARGET === "artifact") {
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = "https://fonts.googleapis.com/css2?family=Inter:wght@300..700&display=swap";
  document.head.appendChild(link);
} else {
  import("@fontsource-variable/inter");
}

// An artifact page has no URL paths of its own, so it keeps the route in memory.
function Router({ children }: { children: ReactNode }) {
  return IS_ARTIFACT ? <MemoryRouter initialEntries={["/monitoring"]}>{children}</MemoryRouter> : <BrowserRouter>{children}</BrowserRouter>;
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Router>
      <StoreProvider>
        <App />
      </StoreProvider>
    </Router>
  </StrictMode>,
);
