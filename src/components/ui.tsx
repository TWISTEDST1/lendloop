"use client";

import type { LucideIcon } from "lucide-react";
import { Inbox, LoaderCircle } from "lucide-react";
import type { ButtonHTMLAttributes, ReactNode } from "react";

type Variant = "primary" | "secondary" | "danger" | "ghost" | "accent" | "light";

const buttonStyles: Record<Variant, string> = {
  primary: "bg-brand text-white shadow-sm hover:bg-brand-700",
  secondary: "border border-line bg-paper text-ink hover:border-brand/30 hover:bg-brand-50",
  danger: "border border-danger/30 bg-paper text-danger hover:bg-danger-50",
  ghost: "text-muted hover:bg-brand-50 hover:text-ink",
  accent: "bg-accent text-white shadow-sm hover:bg-accent/90",
  light: "bg-white text-brand shadow-sm hover:bg-brand-50",
};

export function buttonClass(variant: Variant = "primary", size: "sm" | "md" | "lg" = "md") {
  const sizes = { sm: "px-2.5 py-1.5 text-xs", md: "px-4 py-2 text-sm", lg: "px-5 py-2.5 text-sm" };
  return `inline-flex items-center justify-center gap-1.5 rounded-lg font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${sizes[size]} ${buttonStyles[variant]}`;
}

export function Button({
  variant = "primary",
  size = "md",
  icon: Icon,
  className = "",
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: "sm" | "md" | "lg"; icon?: LucideIcon }) {
  return (
    <button className={`${buttonClass(variant, size)} ${className}`} {...props}>
      {Icon && <Icon aria-hidden className={size === "sm" ? "size-3.5" : "size-4"} />}
      {children}
    </button>
  );
}

export function PageHead({ title, subtitle, children }: { title: string; subtitle?: string; children?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-brand-900">{title}</h1>
        {subtitle && <p className="mt-1 max-w-2xl text-sm text-muted">{subtitle}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}

export function SectionLabel({ children }: { children: ReactNode }) {
  return <h2 className="mt-8 mb-3 text-xs font-bold tracking-[0.08em] text-brand-900 uppercase">{children}</h2>;
}

export type Tone = "brand" | "accent" | "info" | "warn" | "danger" | "ok" | "soft";

const accents: Record<Tone | "none", string> = {
  brand: "border-t-[3px] border-t-brand",
  accent: "border-t-[3px] border-t-accent",
  info: "border-t-[3px] border-t-info",
  warn: "border-t-[3px] border-t-warn",
  danger: "border-t-[3px] border-t-danger",
  ok: "border-t-[3px] border-t-ok",
  soft: "border-t-[3px] border-t-brand-100",
  none: "",
};

export function Panel({
  title,
  icon: Icon,
  accent = "none",
  actions,
  children,
  flush = false,
  className = "",
}: {
  title?: ReactNode;
  icon?: LucideIcon;
  accent?: Tone | "none";
  actions?: ReactNode;
  children: ReactNode;
  flush?: boolean;
  className?: string;
}) {
  return (
    <section className={`overflow-hidden rounded-xl border border-line bg-paper shadow-[0_1px_2px_rgba(28,35,51,0.05)] ${accents[accent]} ${className}`}>
      {title && (
        <header className="flex items-center justify-between gap-3 border-b border-line px-5 py-3.5">
          <h3 className="flex items-center gap-2 text-sm font-bold text-brand-900">
            {Icon && <Icon aria-hidden className="size-4 text-brand" />}
            {title}
          </h3>
          {actions}
        </header>
      )}
      <div className={flush ? "" : "p-5"}>{children}</div>
    </section>
  );
}

const kpiTones: Record<Tone, string> = {
  brand: "bg-brand text-white",
  accent: "bg-accent text-white",
  info: "bg-info text-white",
  warn: "bg-warn text-white",
  danger: "bg-danger text-white",
  ok: "bg-ok text-white",
  soft: "bg-brand-100 text-brand",
};

export function Kpi({
  icon: Icon,
  label,
  value,
  foot,
  tone = "brand",
}: {
  icon: LucideIcon;
  label: string;
  value: ReactNode;
  foot?: ReactNode;
  tone?: Tone;
}) {
  return (
    <div className="h-full rounded-xl border border-line bg-paper p-4 shadow-[0_1px_2px_rgba(28,35,51,0.05)]">
      <div className="mb-3 flex items-center gap-3">
        <span className={`grid size-10 shrink-0 place-items-center rounded-lg ${kpiTones[tone]}`}>
          <Icon aria-hidden className="size-5" />
        </span>
        <span className="text-[11px] font-bold tracking-[0.07em] text-muted uppercase">{label}</span>
      </div>
      <div className="text-[26px] leading-tight font-extrabold text-brand-900 tabular-nums">{value}</div>
      {foot && <div className="mt-1 text-xs text-muted">{foot}</div>}
    </div>
  );
}

const badgeTones = {
  neutral: "bg-canvas text-muted ring-line",
  brand: "bg-brand-50 text-brand ring-brand-100",
  accent: "bg-accent-50 text-accent ring-accent/25",
  info: "bg-info-50 text-info ring-info/25",
  warn: "bg-warn-50 text-warn-800 ring-warn/30",
  danger: "bg-danger-50 text-danger ring-danger/25",
  ok: "bg-ok-50 text-ok ring-ok/25",
  solid: "bg-brand text-white ring-brand",
} as const;
export type BadgeTone = keyof typeof badgeTones;

export function Badge({ children, tone = "neutral", icon: Icon }: { children: ReactNode; tone?: BadgeTone; icon?: LucideIcon }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-semibold whitespace-nowrap ring-1 ring-inset ${badgeTones[tone]}`}>
      {Icon && <Icon aria-hidden className="size-3" />}
      {children}
    </span>
  );
}

export const statusTone: Record<string, BadgeTone> = {
  pending: "warn",
  approved: "brand",
  declined: "neutral",
  cancelled: "neutral",
  returned: "ok",
  delivered: "ok",
  sent: "ok",
  failed: "danger",
  skipped: "neutral",
};

export function StatusBadge({ status }: { status: string }) {
  const label = status === "approved" ? "on loan" : status;
  return <Badge tone={statusTone[status] ?? "neutral"}>{label}</Badge>;
}

export function Empty({ children, icon: Icon = Inbox }: { children: ReactNode; icon?: LucideIcon }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-line bg-paper px-6 py-10 text-center text-sm text-muted">
      <span className="grid size-11 place-items-center rounded-full bg-paper text-brand shadow-sm ring-1 ring-line">
        <Icon aria-hidden className="size-5" strokeWidth={1.75} />
      </span>
      {children}
    </div>
  );
}

export function Loading({ label = "Loading…" }: { label?: string }) {
  return (
    <p className="flex items-center gap-2 py-6 text-sm text-muted" role="status">
      <LoaderCircle aria-hidden className="size-4 animate-spin" />
      {label}
    </p>
  );
}

export function ErrorText({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-lg bg-danger-50 px-3 py-2 text-sm text-danger">
      {message}
    </p>
  );
}

// The pill-shaped filters above the lists.
export function Chips<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: { id: T; label: string; count?: number; icon?: LucideIcon }[];
  value: T;
  onChange: (id: T) => void;
  label: string;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1.5">
      {options.map(({ id, label, count, icon: Icon }) => {
        const active = id === value;
        return (
          <button
            key={id}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(id)}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
              active ? "border-brand bg-brand text-white" : "border-line bg-paper text-muted hover:border-brand/40 hover:text-ink"
            }`}
          >
            {Icon && <Icon aria-hidden className="size-3.5" />}
            {label}
            {count !== undefined && <span className={`rounded-full px-1.5 text-[10px] ${active ? "bg-white/20" : "bg-canvas"}`}>{count}</span>}
          </button>
        );
      })}
    </div>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-semibold text-ink">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}
    </label>
  );
}

export const inputClass =
  "w-full rounded-lg border border-line bg-paper px-3 py-2 text-sm text-ink placeholder:text-muted/60 focus:border-brand focus:ring-2 focus:ring-brand-100 focus:outline-none";
