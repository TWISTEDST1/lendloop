"use client";

import { CalendarCheck, CalendarX, ChevronLeft, ChevronRight, Clock } from "lucide-react";
import { useState } from "react";
import { LIMITS } from "@convex/lib/validators";
import { formatDay, todayLocal } from "@/lib/format";

export type DayRange = { start: string; end: string };

const DAY_MS = 86_400_000;
const WEEKDAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

export function addDay(day: string, n: number) {
  return new Date(Date.parse(`${day}T00:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10);
}

function daysFrom(a: string, b: string) {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / DAY_MS);
}

export function isBooked(day: string, booked: DayRange[]) {
  return booked.some((r) => day >= r.start && day <= r.end);
}

// The first day from `from` onwards that no approved loan covers.
export function nextFreeDay(from: string, booked: DayRange[]) {
  let day = from;
  for (let guard = 0; guard < 400; guard++) {
    const hit = booked.find((r) => day >= r.start && day <= r.end);
    if (!hit) return day;
    day = addDay(hit.end, 1);
  }
  return day;
}

// The next booked day after `start`. A new loan has to end before it.
function nextBookedAfter(start: string, booked: DayRange[]) {
  return booked.map((r) => r.start).filter((d) => d > start).sort()[0] ?? null;
}

export function rangeIsFree(start: string, end: string, booked: DayRange[]) {
  return !booked.some((r) => start <= r.end && r.start <= end);
}

function shortRange(r: DayRange) {
  return r.start === r.end ? formatDay(r.start) : `${formatDay(r.start)} – ${formatDay(r.end)}`;
}

// The one-line answer on each card: free now, or on loan until X and free from Y.
export function AvailabilityLine({ booked, outOverdue }: { booked: DayRange[]; outOverdue: boolean }) {
  const today = todayLocal();
  if (outOverdue) {
    return (
      <p className="flex items-center gap-1.5 text-xs font-semibold text-warn-800">
        <Clock aria-hidden className="size-3.5" /> Still out with a borrower (late). Free once it&apos;s back.
      </p>
    );
  }
  const current = booked.find((r) => today >= r.start && today <= r.end);
  if (current) {
    return (
      <p className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-warn-800">
        <CalendarX aria-hidden className="size-3.5" /> On loan until {formatDay(current.end)}
        <span className="font-normal text-muted">· free from {formatDay(nextFreeDay(today, booked))}</span>
      </p>
    );
  }
  const upcoming = booked.filter((r) => r.start > today);
  return (
    <p className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-ok">
      <CalendarCheck aria-hidden className="size-3.5" /> Free now
      {upcoming.length > 0 && <span className="font-normal text-muted">· booked {upcoming.slice(0, 2).map(shortRange).join(", ")}</span>}
    </p>
  );
}

// The calendar for choosing loan dates. Booked days are crossed out and cannot be
// tapped. After the first day is chosen I also switch off the days past the next booking
// and past the 30-day limit, so the user cannot pick dates the server would refuse.
// The server still checks everything again (convex/loans.ts).
export function AvailabilityCalendar({
  booked,
  start,
  end,
  onChange,
}: {
  booked: DayRange[];
  start: string;
  end: string;
  onChange: (start: string, end: string) => void;
}) {
  const today = todayLocal();
  const lastBookable = addDay(today, LIMITS.maxAdvanceDays);
  const [month, setMonth] = useState(start.slice(0, 7));
  const [picking, setPicking] = useState<"start" | "end">("end");

  const first = `${month}-01`;
  const firstDate = new Date(`${first}T00:00:00Z`);
  const lead = (firstDate.getUTCDay() + 6) % 7; // Monday first
  const daysInMonth = new Date(Date.UTC(firstDate.getUTCFullYear(), firstDate.getUTCMonth() + 1, 0)).getUTCDate();
  const cells: (string | null)[] = [...Array(lead).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => addDay(first, i))];
  while (cells.length % 7) cells.push(null);

  const stopAt = picking === "end" ? nextBookedAfter(start, booked) : null;
  const maxEnd = addDay(start, LIMITS.maxLoanDays - 1);

  function disabledReason(day: string) {
    if (day < today) return "In the past";
    if (day > lastBookable) return `More than ${LIMITS.maxAdvanceDays} days ahead`;
    if (isBooked(day, booked)) return "Booked";
    if (picking === "end" && day > start) {
      if (stopAt && day >= stopAt) return "Runs into a booking";
      if (day > maxEnd) return `Loans are at most ${LIMITS.maxLoanDays} days`;
    }
    return null;
  }

  function pick(day: string) {
    if (picking === "start" || day < start) {
      onChange(day, day);
      setPicking("end");
    } else {
      onChange(start, day);
      setPicking("start");
    }
  }

  const monthStart = (offset: number) => {
    const d = new Date(Date.UTC(firstDate.getUTCFullYear(), firstDate.getUTCMonth() + offset, 1));
    return d.toISOString().slice(0, 7);
  };
  const canPrev = month > today.slice(0, 7);
  const canNext = monthStart(1) <= lastBookable.slice(0, 7);
  const upcoming = booked.filter((r) => r.end >= today);

  return (
    <div className="rounded-xl border border-line bg-paper p-3">
      <div className="mb-2 flex items-center justify-between">
        <button
          type="button"
          onClick={() => setMonth(monthStart(-1))}
          disabled={!canPrev}
          className="grid size-7 place-items-center rounded-md text-muted hover:bg-canvas hover:text-ink disabled:opacity-30"
          aria-label="Previous month"
        >
          <ChevronLeft className="size-4" />
        </button>
        <p className="text-sm font-bold text-ink" aria-live="polite">
          {firstDate.toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" })}
        </p>
        <button
          type="button"
          onClick={() => setMonth(monthStart(1))}
          disabled={!canNext}
          className="grid size-7 place-items-center rounded-md text-muted hover:bg-canvas hover:text-ink disabled:opacity-30"
          aria-label="Next month"
        >
          <ChevronRight className="size-4" />
        </button>
      </div>

      <div role="grid" aria-label="Pick your dates" className="grid grid-cols-7 gap-y-1 text-center">
        {WEEKDAYS.map((d) => (
          <span key={d} role="columnheader" className="pb-1 text-[10px] font-semibold tracking-wide text-muted uppercase">
            {d}
          </span>
        ))}
        {cells.map((day, i) => {
          if (!day) return <span key={`blank-${i}`} />;
          const reason = disabledReason(day);
          const booked_ = reason === "Booked";
          const inRange = day >= start && day <= end;
          const edge = day === start || day === end;
          return (
            <button
              key={day}
              type="button"
              disabled={reason !== null}
              onClick={() => pick(day)}
              title={reason ?? (edge ? "Selected" : "Free")}
              aria-label={`${formatDay(day)}: ${reason ?? (inRange ? "selected" : "free")}`}
              aria-pressed={inRange}
              className={`relative mx-auto grid h-8 w-full place-items-center text-[13px] tabular-nums transition-colors ${
                inRange
                  ? `bg-brand-100 font-semibold text-brand ${day === start ? "rounded-l-lg" : ""} ${day === end ? "rounded-r-lg" : ""}`
                  : ""
              } ${
                booked_
                  ? "cursor-not-allowed rounded-lg bg-danger-50 text-danger/70 line-through"
                  : reason
                    ? "cursor-not-allowed text-muted/35"
                    : inRange
                      ? ""
                      : "rounded-lg text-ink hover:bg-brand-50"
              }`}
            >
              <span
                className={`grid size-8 place-items-center rounded-lg ${edge ? "bg-brand font-bold text-white" : ""} ${
                  day === today && !edge ? "ring-1 ring-brand/40" : ""
                }`}
              >
                {Number(day.slice(8))}
              </span>
            </button>
          );
        })}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted">
        <span className="flex items-center gap-1">
          <span className="size-2.5 rounded-sm bg-brand" /> Your dates
        </span>
        <span className="flex items-center gap-1">
          <span className="size-2.5 rounded-sm border border-line bg-paper" /> Free
        </span>
        <span className="flex items-center gap-1">
          <span className="size-2.5 rounded-sm bg-danger-50 ring-1 ring-danger/30" /> Booked
        </span>
      </div>
      <p className="mt-2 text-xs text-muted">
        {picking === "end" ? "Now tap the last day you need it (or keep one day)." : "Tap a free day to start a new selection."}
      </p>
      {upcoming.length > 0 && (
        <p className="mt-1 text-xs text-muted">
          <span className="font-semibold text-ink">Booked:</span> {upcoming.map(shortRange).join(", ")}
        </p>
      )}
    </div>
  );
}

export { daysFrom };
