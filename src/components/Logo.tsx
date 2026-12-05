import { useId } from "react";

// The LendLoop logo: a loop, because things go out and come back, with a spanner head
// on the right and a small sprout in the middle. I redrew it as SVG from my original
// artwork so it stays sharp at every size.
const PALETTES = {
  color: { left: "#23257a", right: "#3d5afe", leaf: "#7986cb", leafDark: "#23257a" },
  onDark: { left: "#ffffff", right: "#c5cae9", leaf: "#f48fb1", leafDark: "#f06292" },
  // colours for the dark homepage hero
  glow: { left: "#4f8bff", right: "#9d7bff", leaf: "#6ee7a8", leafDark: "#34d399" },
} as const;

export function LogoMark({ variant = "color", className = "h-8 w-auto" }: { variant?: keyof typeof PALETTES; className?: string }) {
  const p = PALETTES[variant];
  const jaw = useId();
  return (
    <svg viewBox="5 3 68 39" className={className} role="img" aria-label="LendLoop logo" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <mask id={jaw}>
          <rect x="0" y="0" width="80" height="48" fill="white" />
          <rect x="63" y="22.6" width="12" height="6.8" rx="1" fill="black" />
        </mask>
      </defs>
      {/* right loop and wrench head */}
      <g mask={`url(#${jaw})`} fill={p.right}>
        <path d="M36 26 C43 15 61 14 61 26 C61 38 43 37 36 26" fill="none" stroke={p.right} strokeWidth="6.2" strokeLinecap="round" />
        <circle cx="64" cy="26" r="7.6" />
      </g>
      {/* left loop, drawn last so it passes over the crossing */}
      <path d="M36 26 C29 37 11 38 11 26 C11 14 29 15 36 26" fill="none" stroke={p.left} strokeWidth="6.2" strokeLinecap="round" />
      {/* sprout */}
      <path d="M36 22 V13.5" stroke={p.left} strokeWidth="2.2" strokeLinecap="round" />
      <path d="M36 16.5 C30.5 16.8 27.2 13 27 8 C32 8 35.8 11 36 16.5 Z" fill={p.leaf} />
      <path d="M36 13.5 C36.3 8.4 40 5 45.5 5 C45.3 10.2 41.6 13.4 36 13.5 Z" fill={p.leafDark} />
    </svg>
  );
}

export function Logo({ variant = "color", subtitle }: { variant?: keyof typeof PALETTES; subtitle?: string }) {
  const dark = variant !== "color";
  return (
    <span className="flex items-center gap-2.5">
      <LogoMark variant={variant} className="h-8 w-auto shrink-0" />
      <span className="leading-tight">
        <span className={`block text-[17px] font-extrabold tracking-tight ${dark ? "text-white" : "text-brand"}`}>LendLoop</span>
        {subtitle && <span className={`block text-[10.5px] ${dark ? "text-white/70" : "text-muted"}`}>{subtitle}</span>}
      </span>
    </span>
  );
}
