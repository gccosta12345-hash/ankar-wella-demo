import { ChevronDown, Database, FileText, FolderPlus, Image, Info, Plus, Radar, Share2, Store, PanelLeft, FileSpreadsheet } from "lucide-react";
import { useState } from "react";
import { Avatar, Badge, IconButton, Panel } from "../components/ui";
import { DOMAINS } from "../data/catalog";
import { FORMULATION_COUNT } from "../data/formulations";
import { ALERT_PROFILES } from "../data/patents";
import { useAssistantContext, useStore } from "../store";

const EDITORS = [
  { name: "Isilay Keser", role: "Owner · IP Manager" },
  ...DOMAINS.map((d) => ({ name: d.owner, role: `Domain owner · ${d.name}` })),
  { name: "Gustavo Costa", role: "Ankar" },
  { name: "Pierre Steiger", role: "Ankar · Deployment" },
];

const FILES = [
  { name: "GNPD_Export_HairColour_Lightening_Jun-Nov2026.rtf", icon: FileText },
  { name: "GNPD_Export_HairCare_Styling_Jun-Nov2026.rtf", icon: FileText },
  { name: "Wella_TPO_filing_guidelines.pdf", icon: FileText },
  { name: "Domain_owner_matrix.xlsx", icon: FileSpreadsheet },
];

function AddButton({ onClick }: { onClick?: () => void }) {
  return (
    <button onClick={onClick} className="mx-2 flex h-9 w-[calc(100%-16px)] items-center justify-center gap-1.5 rounded-lg bg-brand-soft text-[14.5px] text-brand hover:bg-[#d3e0fc]">
      <Plus size={16} /> Add
    </button>
  );
}

export default function Configure() {
  const { toast } = useStore();
  const [name, setName] = useState("Wella");
  const [desc, setDesc] = useState(
    "IP monitoring workspace for Wella. Newly published and granted patents from our alerts are screened weekly against our 10,000+ formulations to flag risks, third-party observation and opposition opportunities ahead of the monthly patent monitoring meeting.",
  );
  const [filesOpen, setFilesOpen] = useState(true);
  useAssistantContext("Wella workspace", "User is on the workspace configuration page.", [
    "Summarise my uploaded documents",
    "Draft a paragraph about this topic",
    "What did this week's screening find?",
    "Explain how the formulation screening works",
  ]);

  return (
    <Panel className="flex h-full flex-col overflow-hidden">
      <div className="flex h-[60px] shrink-0 items-center justify-between px-4">
        <h1 className="text-[17px] font-semibold">Configure</h1>
        <div className="flex items-center gap-1">
          <IconButton title="Share" onClick={() => toast("Share link copied")}>
            <Share2 size={17} strokeWidth={1.8} />
          </IconButton>
          <IconButton title="Collapse">
            <PanelLeft size={17} strokeWidth={1.8} />
          </IconButton>
        </div>
      </div>
      <div className="scroll-thin min-h-0 flex-1 overflow-y-auto px-4 pb-5">
        <label className="mb-1.5 block text-[15px] font-medium">
          Name<span className="text-red-500">*</span>
        </label>
        <input value={name} onChange={(e) => setName(e.target.value)} className="mb-5 h-11 w-full rounded-xl border border-line bg-white px-3.5 text-[15px] outline-none focus:border-brand" />
        <label className="mb-1.5 block text-[15px] font-medium">Description</label>
        <textarea value={desc} onChange={(e) => setDesc(e.target.value)} rows={5} className="mb-5 w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-[14px] leading-relaxed outline-none focus:border-brand" />
        <label className="mb-1.5 block text-[15px] font-medium">Language</label>
        <div className="relative mb-6">
          <select className="h-11 w-full appearance-none rounded-xl border border-line bg-white px-3.5 text-[15px] outline-none">
            <option>English</option>
            <option>Deutsch</option>
            <option>Français</option>
          </select>
          <ChevronDown size={18} className="pointer-events-none absolute top-3 right-3 text-muted" />
        </div>

        <Section icon={<FileText size={16} strokeWidth={1.8} />} title="Editors">
          <div className="mb-2 flex flex-col gap-1.5 px-2">
            {EDITORS.map((e) => (
              <div key={e.name} className="flex items-center gap-2 text-[13.5px]">
                <Avatar name={e.name} size={24} />
                <span className="font-medium">{e.name}</span>
                <span className="truncate text-[12.5px] text-muted">{e.role}</span>
              </div>
            ))}
          </div>
          <AddButton onClick={() => toast("Invite sent")} />
        </Section>

        <Section icon={<Image size={16} strokeWidth={1.8} />} title={<span className="flex items-center gap-1.5">Figures <Info size={14} className="text-muted" /></span>}>
          <AddButton />
        </Section>

        <Section
          icon={<ChevronDown size={16} className={filesOpen ? "" : "-rotate-90"} />}
          title="Files"
          onTitle={() => setFilesOpen((o) => !o)}
        >
          {filesOpen && (
            <div className="mb-2 flex flex-col gap-1 px-2">
              {FILES.map((f) => (
                <div key={f.name} className="flex items-center gap-2 rounded-lg px-1 py-1 text-[13px] hover:bg-white">
                  <f.icon size={15} className="shrink-0 text-muted" />
                  <span className="truncate">{f.name}</span>
                </div>
              ))}
            </div>
          )}
          <AddButton />
        </Section>

        <button onClick={() => toast("Folder created")} className="mt-1 mb-6 flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-brand text-[15px] font-medium text-white hover:bg-brand-hover">
          <FolderPlus size={17} /> Add folder
        </button>

        <div className="mb-2 text-[15px] font-medium">Data sources</div>
        <div className="flex flex-col gap-2">
          <Source icon={<Database size={16} />} name="R&D Formulation System" detail={`${FORMULATION_COUNT.toLocaleString("en-GB")} formulations · API sync twice daily`} badge={<Badge tone="green">Connected</Badge>} />
          <Source icon={<Radar size={16} />} name="Ankar patent monitoring" detail={`${ALERT_PROFILES.length} alert profiles · EP, WO, US, DE, CN, JP, KR`} badge={<Badge tone="green">Active</Badge>} />
          <Source icon={<Store size={16} />} name="Mintel GNPD" detail="Manual export upload · API integration in discussion" badge={<Badge tone="amber">Manual</Badge>} />
          <Source icon={<FileText size={16} />} name="Questel Orbit alerts (optional)" detail="Import existing alert results during transition" badge={<Badge tone="gray">Available</Badge>} />
        </div>
      </div>
    </Panel>
  );
}

function Section({ icon, title, children, onTitle }: { icon: React.ReactNode; title: React.ReactNode; children: React.ReactNode; onTitle?: () => void }) {
  return (
    <div className="mb-5">
      <button onClick={onTitle} className="mb-2 flex items-center gap-2.5 px-2 text-[15px] font-medium">
        <span className="text-muted">{icon}</span>
        {title}
      </button>
      {children}
    </div>
  );
}

function Source({ icon, name, detail, badge }: { icon: React.ReactNode; name: string; detail: string; badge: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-line bg-white px-3 py-2.5">
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-brand-softer text-brand">{icon}</span>
      <div className="min-w-0 flex-1">
        <div className="text-[13.5px] font-medium">{name}</div>
        <div className="truncate text-[12px] text-muted">{detail}</div>
      </div>
      {badge}
    </div>
  );
}
