import { saveFile } from "../lib/platform";
import { X } from "lucide-react";
import { useEffect, type ButtonHTMLAttributes, type ReactNode } from "react";
import type { ElementStatus, Recommendation, Relation, Risk } from "../data/types";
import type { PatentStatus } from "../store";

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

export function Panel({ children, className }: { children: ReactNode; className?: string }) {
  return <section className={cx("rounded-2xl border border-line bg-panel", className)}>{children}</section>;
}

export function PanelHeader({ title, right, sub }: { title: ReactNode; right?: ReactNode; sub?: ReactNode }) {
  return (
    <div className="flex min-h-[60px] items-center justify-between gap-4 px-5 py-3">
      <div className="min-w-0">
        <h1 className="truncate text-[17px] font-semibold tracking-[-0.01em]">{title}</h1>
        {sub && <div className="mt-0.5 truncate text-[13px] text-muted">{sub}</div>}
      </div>
      {right && <div className="flex shrink-0 items-center gap-2">{right}</div>}
    </div>
  );
}

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx("rounded-xl border border-line bg-white", className)}>{children}</div>;
}

export function CardTitle({ children, right, icon }: { children: ReactNode; right?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-2.5">
      <div className="flex items-center gap-2 text-[13.5px] font-semibold">
        {icon}
        {children}
      </div>
      {right}
    </div>
  );
}

type BtnVariant = "primary" | "soft" | "outline" | "ghost" | "danger";
export function Button({
  variant = "outline",
  size = "md",
  className,
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: BtnVariant; size?: "sm" | "md" }) {
  const v: Record<BtnVariant, string> = {
    primary: "bg-brand text-white hover:bg-brand-hover border border-brand",
    soft: "bg-brand-soft text-brand hover:bg-[#d3e0fc] border border-transparent",
    outline: "bg-white text-ink border border-line-strong hover:bg-[#f4f4f7]",
    ghost: "text-muted hover:bg-[#ececf1] hover:text-ink border border-transparent",
    danger: "bg-white text-red-600 border border-red-200 hover:bg-red-50",
  };
  return (
    <button
      className={cx(
        "inline-flex items-center justify-center gap-1.5 rounded-lg font-medium whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-50",
        size === "sm" ? "h-7 px-2.5 text-[12.5px]" : "h-9 px-3.5 text-[13.5px]",
        v[variant],
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
}

export function IconButton({ children, title, onClick, className }: { children: ReactNode; title: string; onClick?: () => void; className?: string }) {
  return (
    <button title={title} aria-label={title} onClick={onClick} className={cx("grid h-8 w-8 place-items-center rounded-lg text-muted hover:bg-[#e9e9ee] hover:text-ink", className)}>
      {children}
    </button>
  );
}

export function Badge({ children, tone = "gray", className }: { children: ReactNode; tone?: Tone; className?: string }) {
  return <span className={cx("inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11.5px] font-medium whitespace-nowrap", TONES[tone], className)}>{children}</span>;
}

export type Tone = "gray" | "red" | "amber" | "green" | "blue" | "violet" | "slate";
const TONES: Record<Tone, string> = {
  gray: "bg-[#efeff3] text-[#55555f]",
  red: "bg-red-50 text-red-700 ring-1 ring-inset ring-red-200",
  amber: "bg-amber-50 text-amber-800 ring-1 ring-inset ring-amber-200",
  green: "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200",
  blue: "bg-brand-softer text-brand ring-1 ring-inset ring-[#cddcfb]",
  violet: "bg-violet-50 text-violet-700 ring-1 ring-inset ring-violet-200",
  slate: "bg-slate-100 text-slate-700 ring-1 ring-inset ring-slate-200",
};

export function RiskBadge({ risk }: { risk: Risk }) {
  const tone: Tone = risk === "High" ? "red" : risk === "Watch" ? "amber" : "gray";
  return (
    <Badge tone={tone}>
      <span className={cx("h-1.5 w-1.5 rounded-full", risk === "High" ? "bg-red-500" : risk === "Watch" ? "bg-amber-500" : "bg-[#a3a3ad]")} />
      {risk}
    </Badge>
  );
}

export function RelationBadge({ relation }: { relation: Relation }) {
  if (relation === "prior-art") return <Badge tone="violet">Prior art · marketed before priority</Badge>;
  if (relation === "internal") return <Badge tone="slate">Internal · not public</Badge>;
  return <Badge tone="red">FTO risk</Badge>;
}

export function RecBadge({ rec, className }: { rec: Recommendation; className?: string }) {
  const tone: Tone =
    rec === "File third-party observation" || rec === "Consider opposition" || rec === "Challenge validity" ? "violet" : rec === "FTO review" ? "red" : rec === "Put on watch" ? "amber" : "gray";
  return (
    <Badge tone={tone} className={className}>
      {rec}
    </Badge>
  );
}

export function StatusBadge({ status }: { status: PatentStatus }) {
  const tone: Tone =
    status === "New" ? "blue" : status === "In review" ? "amber" : status === "Dismissed" ? "gray" : status === "On watch" ? "amber" : status === "Actioned" ? "green" : "violet";
  return <Badge tone={tone}>{status}</Badge>;
}

// Claim-chart wording: "disclosure" for prior-art charts (does the earlier product disclose the
// element?), "presence" for infringement/FTO charts (is the element literally present?).
export function ElementIcon({ status, mode = "presence" }: { status: ElementStatus; mode?: "disclosure" | "presence" }) {
  const c = status === "met" ? "bg-emerald-500" : status === "partial" ? "bg-amber-400" : "bg-[#d4d4dc]";
  const label =
    status === "partial" ? "Outside claimed range" : mode === "disclosure" ? (status === "met" ? "Disclosed" : "Not disclosed") : status === "met" ? "Present" : "Absent";
  return (
    <span className="inline-flex items-start gap-1.5 text-[12px] leading-snug font-medium text-muted">
      <span className={cx("mt-[3px] h-2.5 w-2.5 shrink-0 rounded-full", c)} />
      {label}
    </span>
  );
}

export function CoverageBar({ value }: { value: number }) {
  const pct = Math.round(value * 100);
  return (
    <div className="flex items-center gap-2">
      <div className="h-1.5 w-16 overflow-hidden rounded-full bg-[#e8e8ee]">
        <div className={cx("h-full rounded-full", pct === 100 ? "bg-red-500" : "bg-amber-400")} style={{ width: `${pct}%` }} />
      </div>
      <span className="text-[12px] tabular-nums text-muted">{pct}%</span>
    </div>
  );
}

export function Stat({ label, value, sub, tone, icon }: { label: string; value: ReactNode; sub?: ReactNode; tone?: "red" | "amber" | "violet" | "green"; icon?: ReactNode }) {
  const color = tone === "red" ? "text-red-600" : tone === "amber" ? "text-amber-600" : tone === "violet" ? "text-violet-700" : tone === "green" ? "text-emerald-600" : "text-ink";
  return (
    <Card className="px-4 py-3">
      <div className="flex items-center gap-1.5 text-[12.5px] text-muted">
        {icon}
        {label}
      </div>
      <div className={cx("mt-1 text-[24px] font-semibold tracking-tight tabular-nums", color)}>{value}</div>
      {sub && <div className="mt-0.5 text-[12px] text-muted">{sub}</div>}
    </Card>
  );
}

export function Tabs<T extends string>({ value, onChange, items }: { value: T; onChange: (v: T) => void; items: { value: T; label: ReactNode }[] }) {
  return (
    <div className="inline-flex rounded-lg bg-[#ececf1] p-0.5">
      {items.map((it) => (
        <button
          key={it.value}
          onClick={() => onChange(it.value)}
          className={cx("rounded-md px-3 py-1 text-[13px] font-medium transition-colors", value === it.value ? "bg-white text-ink shadow-sm" : "text-muted hover:text-ink")}
        >
          {it.label}
        </button>
      ))}
    </div>
  );
}

export function Select({ value, onChange, options, className }: { value: string; onChange: (v: string) => void; options: (string | { value: string; label: string })[]; className?: string }) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={cx("h-9 rounded-lg border border-line-strong bg-white px-2.5 text-[13px] outline-none focus:border-brand", className)}
    >
      {options.map((o) => (typeof o === "string" ? <option key={o}>{o}</option> : <option key={o.value} value={o.value}>{o.label}</option>))}
    </select>
  );
}

export function Input(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={cx("h-9 rounded-lg border border-line-strong bg-white px-3 text-[13.5px] outline-none placeholder:text-faint focus:border-brand", props.className)} />;
}

export function Modal({ open, onClose, title, children, width = 760, footer }: { open: boolean; onClose: () => void; title: ReactNode; children: ReactNode; width?: number; footer?: ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/25 p-6" onMouseDown={onClose}>
      <div className="fadein flex max-h-[88vh] w-full flex-col overflow-hidden rounded-2xl bg-white shadow-2xl" style={{ maxWidth: width }} onMouseDown={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
          <div className="text-[15px] font-semibold">{title}</div>
          <IconButton title="Close" onClick={onClose}>
            <X size={17} />
          </IconButton>
        </div>
        <div className="scroll-thin min-h-0 flex-1 overflow-y-auto">{children}</div>
        {footer && <div className="flex items-center justify-end gap-2 border-t border-line bg-panel px-5 py-3">{footer}</div>}
      </div>
    </div>
  );
}

export function Drawer({ open, onClose, title, children, width = 620 }: { open: boolean; onClose: () => void; title: ReactNode; children: ReactNode; width?: number }) {
  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-40 bg-black/15" onMouseDown={onClose}>
      <div className="fadein absolute top-0 right-0 flex h-full flex-col bg-white shadow-2xl" style={{ width }} onMouseDown={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
          <div className="min-w-0 text-[15px] font-semibold">{title}</div>
          <IconButton title="Close" onClick={onClose}>
            <X size={17} />
          </IconButton>
        </div>
        <div className="scroll-thin min-h-0 flex-1 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

export function Avatar({ name, size = 24 }: { name: string; size?: number }) {
  const initials = name
    .replace(/^Dr\. /, "")
    .split(" ")
    .map((s) => s[0])
    .slice(0, 2)
    .join("");
  const hues = [220, 260, 160, 20, 330, 190];
  const h = hues[name.length % hues.length];
  return (
    <span
      className="inline-grid shrink-0 place-items-center rounded-full font-semibold"
      style={{ width: size, height: size, fontSize: size * 0.42, background: `hsl(${h} 70% 93%)`, color: `hsl(${h} 45% 35%)` }}
      title={name}
    >
      {initials}
    </span>
  );
}

export function Th({ children, className }: { children?: ReactNode; className?: string }) {
  return <th className={cx("sticky top-0 z-10 border-b border-line bg-[#f6f6f9] px-3 py-2 text-left text-[11.5px] font-semibold tracking-wide text-muted uppercase", className)}>{children}</th>;
}
export function Td({ children, className, ...rest }: React.TdHTMLAttributes<HTMLTableCellElement>) {
  return (
    <td className={cx("border-b border-line px-3 py-2.5 align-top text-[13px]", className)} {...rest}>
      {children}
    </td>
  );
}

export function Pager({ page, pages, onPage, total, label }: { page: number; pages: number; onPage: (p: number) => void; total: number; label: string }) {
  return (
    <div className="flex items-center justify-between px-4 py-2.5 text-[12.5px] text-muted">
      <span>
        {total.toLocaleString("en-GB")} {label}
      </span>
      <div className="flex items-center gap-2">
        <Button size="sm" disabled={page === 0} onClick={() => onPage(page - 1)}>
          Previous
        </Button>
        <span className="tabular-nums">
          Page {page + 1} of {Math.max(1, pages)}
        </span>
        <Button size="sm" disabled={page >= pages - 1} onClick={() => onPage(page + 1)}>
          Next
        </Button>
      </div>
    </div>
  );
}

export const fmtDate = (iso?: string) =>
  iso ? new Date(iso + (iso.length === 10 ? "T00:00:00Z" : "")).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }) : "—";

export function downloadDoc(filename: string, title: string, bodyHtml: string) {
  const html = `<html><head><meta charset="utf-8"><title>${title}</title><style>body{font-family:Calibri,Arial,sans-serif;font-size:11pt;line-height:1.45}h1{font-size:16pt}h2{font-size:13pt;margin-top:16pt}table{border-collapse:collapse}td,th{border:1px solid #999;padding:4pt 6pt;vertical-align:top;font-size:10pt}th{background:#eee}</style></head><body>${bodyHtml}</body></html>`;
  return saveFile(filename, html, "application/msword");
}
