import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

// I pick the avatar colour from the name, so the same person always gets the same colour.
const AVATAR_COLOURS = ["#303f9f", "#c2185b", "#1976d2", "#2e7d32", "#e65100", "#6a1b9a", "#00838f"];

function hash(text: string) {
  let h = 0;
  for (const ch of text) h = (h * 31 + ch.charCodeAt(0)) | 0;
  return Math.abs(h);
}

export function initialsOf(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

export function Avatar({ name, size = "md" }: { name: string; size?: "sm" | "md" | "lg" }) {
  const box = { sm: "size-7 text-[10px]", md: "size-9 text-xs", lg: "size-12 text-sm" }[size];
  return (
    <span
      aria-hidden
      className={`grid shrink-0 place-items-center rounded-full font-bold text-white ${box}`}
      style={{ background: AVATAR_COLOURS[hash(name) % AVATAR_COLOURS.length] }}
    >
      {initialsOf(name)}
    </span>
  );
}

// A small number with its label, used inside the cards.
export function MiniStat({ label, value, tone = "text-brand-900" }: { label: string; value: ReactNode; tone?: string }) {
  return (
    <div className="min-w-0">
      <div className={`text-lg leading-tight font-extrabold tabular-nums ${tone}`}>{value}</div>
      <div className="truncate text-[11px] font-semibold tracking-wide text-muted uppercase">{label}</div>
    </div>
  );
}

// A thin progress bar, e.g. how far a loan is through its dates.
export function Progress({ value, color, label }: { value: number; color: string; label: string }) {
  const pct = Math.max(0, Math.min(1, value)) * 100;
  return (
    <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)} className="h-1.5 w-full rounded-full bg-canvas">
      <div className="h-1.5 rounded-full" style={{ width: `${pct}%`, background: color }} />
    </div>
  );
}

// The row of coloured totals above each admin list.
export function SummaryStrip({ items }: { items: { label: string; value: number; color: string; icon: LucideIcon }[] }) {
  return (
    <ul className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {items.map((s) => (
        <li key={s.label} className="flex items-center gap-3 rounded-md border border-line bg-paper px-4 py-3 shadow-[0_1px_2px_rgba(28,35,51,0.05)]">
          <span className="grid size-10 shrink-0 place-items-center rounded-md text-white" style={{ background: s.color }}>
            <s.icon aria-hidden className="size-5" />
          </span>
          <div>
            <div className="text-xl leading-tight font-extrabold text-brand-900 tabular-nums">{s.value}</div>
            <div className="text-xs text-muted">{s.label}</div>
          </div>
        </li>
      ))}
    </ul>
  );
}
