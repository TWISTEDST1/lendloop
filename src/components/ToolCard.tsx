"use client";

import { useMutation } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { BadgeCheck, CalendarDays, CircleCheck, Hourglass, Images, Send, Sparkles } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import { errorMessage, formatDay, loanDays, todayLocal } from "@/lib/format";
import { AvailabilityCalendar, AvailabilityLine, nextFreeDay, rangeIsFree } from "./Availability";
import { CategoryIcon } from "./CategoryIcon";
import { PhotoViewer } from "./PhotoViewer";
import { Badge, Button, ErrorText, Field, inputClass } from "./ui";

export type BrowseTool = FunctionReturnType<typeof api.tools.browse>[number];

// A listing as other neighbours see it: the photos, the details, and the request button
// at the bottom.
export function ToolCard({ tool }: { tool: BrowseTool }) {
  const [viewing, setViewing] = useState<number | null>(null);
  const photos = tool.images;

  return (
    <article className="flex w-full flex-col overflow-hidden rounded-2xl border border-line bg-paper shadow-[0_1px_2px_rgba(16,18,63,0.06)] transition-shadow hover:shadow-md">
      {photos.length > 0 ? (
        <div className={`grid gap-0.5 bg-line ${photos.length > 1 ? "grid-cols-[2fr_1fr]" : ""}`}>
          {photos.slice(0, 2).map((src, i) => (
            <button
              key={src}
              type="button"
              onClick={() => setViewing(i)}
              className="group relative aspect-[4/3] overflow-hidden bg-canvas first:aspect-auto first:h-44 [&:not(:first-child)]:h-44"
              aria-label={`View photo ${i + 1} of ${tool.name}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- photos come from Convex storage with per-deployment URLs */}
              <img src={src} alt="" className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.03]" />
              {i === 0 && photos.length > 1 && (
                <span className="absolute bottom-2 left-2 flex items-center gap-1 rounded-md bg-black/60 px-2 py-0.5 text-[11px] font-semibold text-white">
                  <Images aria-hidden className="size-3.5" /> {photos.length} photos
                </span>
              )}
            </button>
          ))}
        </div>
      ) : (
        <div className="grid h-44 place-items-center bg-canvas">
          <CategoryIcon category={tool.category} size="lg" />
        </div>
      )}

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="truncate font-bold text-ink">{tool.name}</h3>
            <p className="text-xs text-muted">{tool.category}</p>
          </div>
          <Badge tone={tool.condition === "Like new" ? "ok" : tool.condition === "Worn" ? "warn" : "neutral"}>{tool.condition}</Badge>
        </div>
        {tool.description && <p className="mt-2 line-clamp-2 text-sm text-muted">{tool.description}</p>}

        <div className="mt-auto pt-4">
          <div className="mb-3 flex items-center justify-between gap-2 border-t border-line pt-3 text-sm">
            <span className="flex items-center gap-2">
              <span className="grid size-7 place-items-center rounded-full bg-brand-50 text-xs font-bold text-brand">{tool.ownerFirstName[0]}</span>
              <span className="text-muted">
                Lent by <span className="font-semibold text-ink">{tool.ownerFirstName}</span>
              </span>
            </span>
            {tool.ownerTrusted && (
              <Badge tone="ok" icon={BadgeCheck}>
                Trusted
              </Badge>
            )}
          </div>
          <div className="mb-3">
            <AvailabilityLine booked={tool.booked} outOverdue={tool.outOverdue} />
          </div>
          {tool.isMine ? (
            <p className="flex items-center justify-center gap-1.5 rounded-lg bg-brand-50 px-3 py-2 text-xs font-semibold text-brand">
              <Sparkles aria-hidden className="size-3.5" /> This is your listing
            </p>
          ) : tool.myPending ? (
            <p className="flex flex-wrap items-center justify-center gap-1.5 rounded-lg bg-warn-50 px-3 py-2 text-center text-xs text-warn-800">
              <Hourglass aria-hidden className="size-3.5" />
              You asked for {formatDay(tool.myPending.start)}
              {tool.myPending.end !== tool.myPending.start && ` – ${formatDay(tool.myPending.end)}`}. Waiting for {tool.ownerFirstName}.
              <Link href="/app/requests" className="font-semibold underline underline-offset-2">
                Track it
              </Link>
            </p>
          ) : (
            <RequestForm tool={tool} />
          )}
        </div>
      </div>

      {viewing !== null && <PhotoViewer title={tool.name} photos={photos} start={viewing} onClose={() => setViewing(null)} />}
    </article>
  );
}

function RequestForm({ tool }: { tool: BrowseTool }) {
  const request = useMutation(api.loans.request);
  const firstFree = nextFreeDay(todayLocal(), tool.booked);
  const [open, setOpen] = useState(false);
  const [start, setStart] = useState(firstFree);
  const [end, setEnd] = useState(firstFree);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  if (done)
    return (
      <p className="flex items-center justify-center gap-1.5 rounded-lg bg-ok-50 px-3 py-2 text-sm text-ok">
        <CircleCheck aria-hidden className="size-4" /> Request sent.{" "}
        <Link href="/app/requests" className="font-semibold underline underline-offset-2">
          Track it
        </Link>
      </p>
    );
  if (!open)
    return (
      <Button className="w-full" icon={Send} onClick={() => setOpen(true)}>
        Request to borrow
      </Button>
    );

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!rangeIsFree(start, end, tool.booked)) {
      setError("Those dates include booked days. Pick free days on the calendar.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await request({ toolId: tool._id as Id<"tools">, startDate: start, endDate: end, note: note.trim() || undefined });
      setDone(true);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-3 rounded-xl border border-line bg-canvas p-3">
      <AvailabilityCalendar
        booked={tool.booked}
        start={start}
        end={end}
        onChange={(s, e) => {
          setStart(s);
          setEnd(e);
          setError(null);
        }}
      />
      <p className="flex items-center justify-center gap-2 rounded-lg bg-paper px-3 py-2 text-sm ring-1 ring-line">
        <CalendarDays aria-hidden className="size-4 text-brand" />
        <span className="font-semibold">
          {formatDay(start)}
          {end !== start && ` – ${formatDay(end)}`}
        </span>
        <span className="text-muted">
          · {loanDays(start, end)} day{loanDays(start, end) === 1 ? "" : "s"}
        </span>
      </p>
      <Field label="Note to the lender" hint="Optional. Up to 30 days per loan.">
        <input className={inputClass} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} placeholder="What it's for, pick-up time…" />
      </Field>
      <ErrorText message={error} />
      <div className="grid grid-cols-2 gap-2">
        <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
          Cancel
        </Button>
        <Button type="submit" disabled={busy} icon={Send}>
          {busy ? "Sending…" : "Send"}
        </Button>
      </div>
    </form>
  );
}
