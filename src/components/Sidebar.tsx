import { IS_ARTIFACT } from "../lib/platform";
import {
  Bell,
  CalendarCheck,
  CircleHelp,
  FileSearch,
  FlaskConical,
  Network,
  PanelLeft,
  Radar,
  ScanSearch,
  Search,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Store,
  Table2,
} from "lucide-react";
import { useMemo, useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { CURRENT_WEEK } from "../data/patents";
import { getWeekScreening } from "../data/screening";
import { CURRENT_USER } from "../store";
import { Avatar, cx } from "./ui";

export function AnkarLogo() {
  return (
    <div className="flex items-center gap-1.5 select-none">
      <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden>
        <path d="M3 4h18v5h-6.5v11h-5V9H3z" fill="#111" />
        <path d="M3 4h5v5H3z" fill="#111" />
      </svg>
      <span className="text-[25px] leading-none font-extrabold tracking-[-0.04em] text-[#111]">ANKAR</span>
    </div>
  );
}

type Item = { to: string; label: string; icon: React.ElementType; badge?: number };

function NavItem({ item, collapsed }: { item: Item; collapsed: boolean }) {
  const Icon = item.icon;
  return (
    <NavLink
      to={item.to}
      title={collapsed ? item.label : undefined}
      className={({ isActive }) =>
        cx(
          "flex h-10 items-center gap-2.5 rounded-xl px-3 text-[15px] transition-colors",
          isActive ? "bg-white text-ink shadow-[0_1px_3px_rgba(0,0,0,0.06)]" : "text-[#4a4a54] hover:bg-[#e8e8ed]",
          collapsed && "justify-center px-0",
        )
      }
    >
      <Icon size={17} strokeWidth={1.8} className="shrink-0" />
      {!collapsed && <span className="flex-1 truncate">{item.label}</span>}
      {!collapsed && item.badge ? <span className="rounded-full bg-red-500 px-1.5 text-[11px] leading-[18px] font-semibold text-white tabular-nums">{item.badge}</span> : null}
    </NavLink>
  );
}

const NOTIFICATIONS = [
  { to: "/monitoring", title: "Weekly alert screened", body: "214 new documents screened against 10,412 formulations · 10 high risk", time: "Wed 06:12" },
  { to: "/monitoring/EP4812337A1", title: "Dr. Katrin Vogel commented", body: "EP 4 812 337 A1 — “Claim 1 reads directly on our ME+ Base A…”", time: "Wed 14:22" },
  { to: "/monitoring/EP4805912B1", title: "Granted patent with FTO overlap", body: "EP 4 805 912 B1 (Henkel) · opposition period ends 9 Sep 2027", time: "Wed 06:12" },
  { to: "/market", title: "Mintel exports parsed", body: "412 market products extracted · 21 infringement candidates", time: "2 Dec" },
  { to: "/meetings", title: "Monitoring meeting pack ready", body: "December meeting · Wed 16 Dec, 10:00 CET", time: "Today" },
];

export function Sidebar() {
  const [collapsed, setCollapsed] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const navigate = useNavigate();
  const highNew = useMemo(() => getWeekScreening(CURRENT_WEEK).filter((x) => x.screening.risk === "High").length, []);

  const main: Item[] = [
    { to: "/monitoring", label: "Patent Monitoring", icon: Radar, badge: highNew },
    { to: "/formulations", label: "Formulation Library", icon: FlaskConical },
    { to: "/meetings", label: "Monitoring Meetings", icon: CalendarCheck },
    { to: "/market", label: "Market Watch", icon: Store },
    { to: "/precheck", label: "R&D Pre-check", icon: ShieldCheck },
  ];
  const search: Item[] = [
    { to: "/prior-art", label: "Prior Art Search", icon: FileSearch },
    { to: "/landscape", label: "Landscape Search", icon: ScanSearch },
    { to: "/compounds", label: "Compounds", icon: Network },
    { to: "/tables", label: "Data Tables", icon: Table2 },
    { to: "/find", label: "Find", icon: Search },
  ];

  return (
    <aside className={cx("flex h-full shrink-0 flex-col px-3 pt-5 pb-3 transition-[width]", collapsed ? "w-[72px]" : "w-[244px]")}>
      <div className={cx("flex items-center pb-4", collapsed ? "justify-center" : "justify-between pl-2")}>
        {!collapsed && <AnkarLogo />}
        <button onClick={() => setCollapsed((c) => !c)} className="grid h-8 w-8 place-items-center rounded-lg text-muted hover:bg-[#e6e6ec]" title="Toggle sidebar">
          <PanelLeft size={17} strokeWidth={1.8} />
        </button>
      </div>
      <div className="mx-2 mb-3 border-t border-line-strong" />
      <nav className="scroll-thin flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto">
        <NavItem item={{ to: "/configure", label: "Configure", icon: SlidersHorizontal }} collapsed={collapsed} />
        {main.map((i) => (
          <NavItem key={i.to} item={i} collapsed={collapsed} />
        ))}
        {!collapsed && <div className="mt-3 mb-1 px-3 text-[11px] font-semibold tracking-wider text-faint uppercase">Search</div>}
        {search.map((i) => (
          <NavItem key={i.to} item={i} collapsed={collapsed} />
        ))}
      </nav>
      <div className="relative flex flex-col gap-1 pt-2">
        <button
          onClick={() => setNotifOpen((o) => !o)}
          className={cx("flex h-10 items-center gap-2.5 rounded-xl px-3 text-[15px] text-[#4a4a54] hover:bg-[#e8e8ed]", collapsed && "justify-center px-0")}
        >
          <span className="relative">
            <Bell size={17} strokeWidth={1.8} />
            <span className="absolute -top-0.5 -right-0.5 h-2 w-2 rounded-full bg-red-500 ring-2 ring-canvas" />
          </span>
          {!collapsed && "Notifications"}
        </button>
        {notifOpen && (
          <div className="fadein absolute bottom-[150px] left-full z-50 ml-2 w-[360px] overflow-hidden rounded-xl border border-line bg-white shadow-xl">
            <div className="border-b border-line px-4 py-2.5 text-[13.5px] font-semibold">Notifications</div>
            {NOTIFICATIONS.map((n) => (
              <button
                key={n.title}
                onClick={() => {
                  setNotifOpen(false);
                  navigate(n.to);
                }}
                className="block w-full border-b border-line px-4 py-2.5 text-left last:border-0 hover:bg-panel"
              >
                <div className="flex justify-between text-[13px] font-medium">
                  {n.title}
                  <span className="text-[11.5px] font-normal text-faint">{n.time}</span>
                </div>
                <div className="mt-0.5 text-[12.5px] text-muted">{n.body}</div>
              </button>
            ))}
          </div>
        )}
        <NavItem item={{ to: "/help", label: "Help", icon: CircleHelp }} collapsed={collapsed} />
        <NavItem item={{ to: "/settings", label: "Settings", icon: Settings }} collapsed={collapsed} />
        <div className={cx("flex h-10 items-center gap-2.5 px-2.5 text-[15px] text-[#4a4a54]", collapsed && "justify-center px-0")}>
          <Avatar name={CURRENT_USER.name} size={26} />
          {!collapsed && CURRENT_USER.name}
        </div>
        {IS_ARTIFACT && !collapsed && <div className="px-3 pt-1 text-[11.5px] text-faint">Demo · patents, products and formulations are fictional</div>}
      </div>
    </aside>
  );
}
