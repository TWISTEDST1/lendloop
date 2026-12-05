"use client";

import { useState } from "react";

// I drew these charts with plain SVG so the dashboard does not need a chart library,
// which keeps the page light. Each chart also has a hidden table with the same numbers,
// so a screen reader can read what the picture shows.

type Datum = { label: string; value: number; hint?: string };

function niceMax(n: number) {
  if (n <= 4) return 4;
  const pow = 10 ** Math.floor(Math.log10(n));
  return Math.ceil(n / pow) * pow;
}

// Bars over time, e.g. requests per week.
export function ColumnChart({ data, color, unit, caption }: { data: Datum[]; color: string; unit: string; caption: string }) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 560;
  const H = 200;
  const pad = { top: 12, right: 8, bottom: 26, left: 28 };
  const innerW = W - pad.left - pad.right;
  const innerH = H - pad.top - pad.bottom;
  const max = niceMax(Math.max(...data.map((d) => d.value), 1));
  const step = innerW / data.length;
  const barW = Math.min(34, step - 10);
  const ticks = [0, max / 2, max];
  const y = (v: number) => pad.top + innerH - (v / max) * innerH;

  return (
    <figure className="relative m-0">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={caption}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.left} x2={W - pad.right} y1={y(t)} y2={y(t)} stroke="#dde1ea" strokeDasharray={t === 0 ? undefined : "3 4"} />
            <text x={pad.left - 8} y={y(t) + 4} textAnchor="end" fontSize="11" fill="#5a6272">
              {t}
            </text>
          </g>
        ))}
        {data.map((d, i) => {
          const x = pad.left + i * step + (step - barW) / 2;
          const top = y(d.value);
          const h = pad.top + innerH - top;
          const r = Math.min(4, h);
          return (
            <g key={d.label} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
              {/* a wider invisible bar, so the tooltip is easy to hit with the mouse */}
              <rect x={pad.left + i * step} y={pad.top} width={step} height={innerH} fill="transparent" />
              {d.value > 0 && (
                <path
                  d={`M${x},${top + h} V${top + r} Q${x},${top} ${x + r},${top} H${x + barW - r} Q${x + barW},${top} ${x + barW},${top + r} V${top + h} Z`}
                  fill={color}
                  opacity={hover === null || hover === i ? 1 : 0.45}
                />
              )}
              <text x={x + barW / 2} y={H - 8} textAnchor="middle" fontSize="11" fill="#5a6272">
                {d.label}
              </text>
              {i === data.length - 1 && d.value > 0 && (
                <text x={x + barW / 2} y={top - 6} textAnchor="middle" fontSize="11" fontWeight="700" fill="#1c2333">
                  {d.value}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      {hover !== null && (
        <div
          className="pointer-events-none absolute top-0 -translate-x-1/2 rounded bg-[#1c2333] px-2.5 py-1.5 text-xs whitespace-nowrap text-white shadow-lg"
          style={{ left: `${((pad.left + hover * step + step / 2) / W) * 100}%` }}
        >
          <div className="font-semibold">
            {data[hover].value} {unit}
          </div>
          <div className="text-white/70">{data[hover].hint ?? data[hover].label}</div>
        </div>
      )}
      <table className="sr-only">
        <caption>{caption}</caption>
        <tbody>
          {data.map((d) => (
            <tr key={d.label}>
              <th scope="row">{d.hint ?? d.label}</th>
              <td>{d.value}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

// One bar split into parts that add up to the whole, with the legend under it.
export function SegmentBar({ segments, caption }: { segments: (Datum & { color: string })[]; caption: string }) {
  const [hover, setHover] = useState<number | null>(null);
  const total = segments.reduce((s, d) => s + d.value, 0);
  const shown = segments.filter((s) => s.value > 0);

  return (
    <figure className="m-0">
      <div className="text-3xl font-extrabold text-brand-900 tabular-nums">{total}</div>
      <div className="mb-4 text-xs text-muted">{caption}</div>
      <div className="flex h-4 w-full gap-[2px] overflow-hidden rounded" role="img" aria-label={caption}>
        {total === 0 ? (
          <div className="h-full w-full bg-line" />
        ) : (
          shown.map((s) => {
            const i = segments.indexOf(s);
            return (
              <div
                key={s.label}
                title={`${s.label}: ${s.value}`}
                onMouseEnter={() => setHover(i)}
                onMouseLeave={() => setHover(null)}
                className="h-full transition-opacity first:rounded-l last:rounded-r"
                style={{ width: `${(s.value / total) * 100}%`, background: s.color, opacity: hover === null || hover === i ? 1 : 0.45 }}
              />
            );
          })
        )}
      </div>
      <ul className="mt-4 space-y-2">
        {segments.map((s, i) => (
          <li
            key={s.label}
            onMouseEnter={() => setHover(i)}
            onMouseLeave={() => setHover(null)}
            className={`flex items-center justify-between gap-3 rounded px-1.5 py-1 text-sm ${hover === i ? "bg-brand-50" : ""}`}
          >
            <span className="flex items-center gap-2">
              <span aria-hidden className="size-2.5 rounded-sm" style={{ background: s.color }} />
              {s.label}
            </span>
            <span className="tabular-nums">
              <span className="font-bold">{s.value}</span>
              <span className="ml-2 inline-block w-10 text-right text-xs text-muted">{total ? Math.round((s.value / total) * 100) : 0}%</span>
            </span>
          </li>
        ))}
      </ul>
    </figure>
  );
}

// Side-to-side bars for ranking categories, with the number written on each.
export function BarList({ data, color, caption }: { data: Datum[]; color: string; caption: string }) {
  const max = Math.max(...data.map((d) => d.value), 1);
  return (
    <figure className="m-0">
      <figcaption className="sr-only">{caption}</figcaption>
      <ul className="space-y-3">
        {data.map((d) => (
          <li key={d.label} className="group" title={`${d.label}: ${d.value}`}>
            <div className="mb-1 flex items-center justify-between text-[13px]">
              <span>{d.label}</span>
              <span className="font-bold tabular-nums">{d.value}</span>
            </div>
            <div className="h-2 w-full rounded-full bg-canvas">
              <div
                className="h-2 rounded-full transition-opacity group-hover:opacity-80"
                style={{ width: `${Math.max(d.value ? 4 : 0, (d.value / max) * 100)}%`, background: color }}
              />
            </div>
          </li>
        ))}
      </ul>
    </figure>
  );
}
