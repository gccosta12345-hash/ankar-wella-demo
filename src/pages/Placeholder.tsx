import { RotateCcw, Search } from "lucide-react";
import { useLocation } from "react-router-dom";
import { Button, Card, Panel, PanelHeader } from "../components/ui";
import { useAssistantContext, useStore } from "../store";

const PAGES: Record<string, { title: string; text: string; placeholder: string }> = {
  "/prior-art": { title: "Prior Art Search", text: "Search 200M+ patents and scientific literature with natural language or Boolean queries.", placeholder: "Describe the invention or paste a claim…" },
  "/landscape": { title: "Landscape Search", text: "Map a technology area: players, trends and white space.", placeholder: "e.g. bond-building technology in hair lighteners, 2015–2026" },
  "/compounds": { title: "Compounds", text: "Search by structure, name or CAS and find patents disclosing a compound.", placeholder: "Name, SMILES or CAS number…" },
  "/tables": { title: "Data Tables", text: "Extract structured data from patents into tables.", placeholder: "Search data tables…" },
  "/find": { title: "Find", text: "Find anything across this workspace.", placeholder: "Search projects, documents, formulations…" },
  "/help": { title: "Help", text: "Guides, release notes and support.", placeholder: "Search help articles…" },
};

export function Placeholder() {
  const { pathname } = useLocation();
  const page = PAGES[pathname] ?? { title: "Not found", text: "This page does not exist.", placeholder: "Search…" };
  useAssistantContext(page.title, `User is on the ${page.title} page.`, []);
  return (
    <Panel className="flex h-full flex-col">
      <PanelHeader title={page.title} sub={page.text} />
      <div className="grid flex-1 place-items-center px-6">
        <div className="w-full max-w-[640px] text-center">
          <div className="relative">
            <Search size={18} className="absolute top-3.5 left-4 text-faint" />
            <input placeholder={page.placeholder} className="h-12 w-full rounded-2xl border border-line bg-white pr-4 pl-11 text-[15px] outline-none focus:border-brand" />
          </div>
          <p className="mt-3 text-[12.5px] text-muted">Standard Ankar module — not part of this demo walkthrough.</p>
        </div>
      </div>
    </Panel>
  );
}

export function SettingsPage() {
  const { reset, toast } = useStore();
  useAssistantContext("Settings", "User is on settings.", []);
  return (
    <Panel className="flex h-full flex-col">
      <PanelHeader title="Settings" />
      <div className="px-5">
        <Card className="max-w-[640px] px-5 py-4">
          <div className="text-[14px] font-semibold">Demo data</div>
          <p className="mt-1 text-[13px] text-muted">Resets statuses, flags, comments, decisions and meeting agenda changes made during a demo. The generated patents and formulations are deterministic and never change.</p>
          <Button
            className="mt-3"
            variant="danger"
            onClick={() => {
              reset();
              toast("Demo state reset");
            }}
          >
            <RotateCcw size={15} /> Reset demo state
          </Button>
        </Card>
      </div>
    </Panel>
  );
}
