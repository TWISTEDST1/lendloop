"use client";

import { useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { ArrowRight, BellRing, CircleCheck, Clock, Handshake, Hourglass, MailX, Search, TriangleExclamationPoint } from "lucide-react";
import { useState } from "react";
import { api } from "@convex/_generated/api";
import { Avatar, Progress, SummaryStrip } from "@/components/admin/bits";
import { CategoryIcon } from "@/components/CategoryIcon";
import { Badge, Chips, inputClass, Loading, PageHead, StatusBadge } from "@/components/ui";
import { formatDay, loanDays } from "@/lib/format";

type Filter = "all" | "pending" | "approved" | "overdue" | "closed";
type AdminLoan = FunctionReturnType<typeof api.admin.allLoans>[number];

const test: Record<Filter, (l: AdminLoan) => boolean> = {
  all: () => true,
  pending: (l) => l.status === "pending",
  approved: (l) => l.status === "approved" && !l.overdue,
  overdue: (l) => l.overdue,
  closed: (l) => ["returned", "declined", "cancelled"].includes(l.status),
};

// One colour per status, the same ones the badges use, so a card can be read at a glance.
function statusColour(l: AdminLoan) {
  if (l.overdue) return "#c62828";
  const colours: Record<string, string> = { pending: "#e65100", approved: "#3f51b5", returned: "#2e7d32" };
  return colours[l.status] ?? "#78909c";
}

function progress(l: AdminLoan, today: string) {
  if (l.status === "returned" || l.overdue) return 1;
  if (l.status !== "approved") return 0;
  const total = loanDays(l.startDate, l.endDate);
  const done = today < l.startDate ? 0 : loanDays(l.startDate, today);
  return total ? done / total : 0;
}

export default function AdminLoans() {
  const loans = useQuery(api.admin.allLoans);
  const [filter, setFilter] = useState<Filter>("all");
  const [search, setSearch] = useState("");
  if (loans === undefined) return <Loading />;

  const term = search.trim().toLowerCase();
  const shown = loans
    .filter(test[filter])
    .filter((l) => !term || `${l.toolName} ${l.borrowerName} ${l.lenderName}`.toLowerCase().includes(term));
  const count = (f: Filter) => loans.filter(test[f]).length;
  const today = new Date().toISOString().slice(0, 10);

  return (
    <>
      <PageHead title="All loans" subtitle="Every request and loan in the neighbourhood, newest first.">
        <label className="relative">
          <span className="sr-only">Search loans</span>
          <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
          <input className={`${inputClass} w-64 pl-9`} placeholder="Tool or neighbour" value={search} onChange={(e) => setSearch(e.target.value)} />
        </label>
      </PageHead>

      <SummaryStrip
        items={[
          { label: "Waiting for a lender", value: count("pending"), color: "#e65100", icon: Hourglass },
          { label: "On loan now", value: count("approved"), color: "#3f51b5", icon: Handshake },
          { label: "Overdue", value: count("overdue"), color: "#c62828", icon: TriangleExclamationPoint },
          { label: "Returned or closed", value: count("closed"), color: "#2e7d32", icon: CircleCheck },
        ]}
      />

      <div className="mb-4">
        <Chips
          label="Filter loans"
          value={filter}
          onChange={setFilter}
          options={(["all", "pending", "approved", "overdue", "closed"] as const).map((id) => ({
            id,
            label: { all: "All", pending: "Pending", approved: "On loan", overdue: "Overdue", closed: "Closed" }[id],
            count: count(id),
          }))}
        />
      </div>

      {shown.length === 0 ? (
        <p className="rounded-md border border-line bg-paper px-5 py-10 text-center text-sm text-muted">No loans match.</p>
      ) : (
        <ul className="space-y-3">
          {shown.map((l) => {
            const colour = statusColour(l);
            return (
              <li key={l._id} className="relative overflow-hidden rounded-md border border-line bg-paper shadow-[0_1px_2px_rgba(28,35,51,0.06)]">
                <span aria-hidden className="absolute inset-y-0 left-0 w-1" style={{ background: colour }} />
                <div className="grid items-center gap-4 p-4 pl-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1.2fr)_minmax(0,1.1fr)_minmax(0,0.9fr)]">
                  {/* Tool */}
                  <div className="flex min-w-0 items-center gap-3">
                    {l.toolImage ? (
                      // eslint-disable-next-line @next/next/no-img-element -- Convex storage URL
                      <img src={l.toolImage} alt="" className="size-14 shrink-0 rounded-md object-cover ring-1 ring-line" />
                    ) : (
                      <CategoryIcon category={l.toolCategory} size="lg" />
                    )}
                    <div className="min-w-0">
                      <p className="truncate font-bold text-ink">{l.toolName}</p>
                      <p className="text-xs text-muted">{l.toolCategory}</p>
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        <StatusBadge status={l.status} />
                        {l.overdue && <Badge tone="danger">{l.daysOverdue}d overdue</Badge>}
                        {l.status === "pending" && l.borrowerHasOverdue && <Badge tone="warn">Borrower has an overdue loan</Badge>}
                      </div>
                    </div>
                  </div>

                  {/* People */}
                  <div className="flex items-center gap-2 text-sm">
                    <span className="flex min-w-0 items-center gap-2">
                      <Avatar name={l.borrowerName} size="sm" />
                      <span className="min-w-0">
                        <span className="block truncate font-semibold">{l.borrowerName}</span>
                        <span className="block text-[11px] text-muted">Borrower</span>
                      </span>
                    </span>
                    <ArrowRight aria-hidden className="mx-1 size-4 shrink-0 text-muted" />
                    <span className="flex min-w-0 items-center gap-2">
                      <Avatar name={l.lenderName} size="sm" />
                      <span className="min-w-0">
                        <span className="block truncate font-semibold">{l.lenderName}</span>
                        <span className="block text-[11px] text-muted">Lender</span>
                      </span>
                    </span>
                  </div>

                  {/* Dates */}
                  <div>
                    <p className="flex items-center gap-1.5 text-sm font-semibold whitespace-nowrap">
                      {formatDay(l.startDate)} <ArrowRight aria-hidden className="size-3.5 text-muted" /> {formatDay(l.endDate)}
                    </p>
                    <div className="mt-2 flex items-center gap-2">
                      <Progress value={progress(l, today)} color={colour} label={`How far through the loan dates`} />
                      <span className="shrink-0 text-[11px] text-muted tabular-nums">{loanDays(l.startDate, l.endDate)}d</span>
                    </div>
                  </div>

                  {/* Automation */}
                  <div className="flex flex-wrap gap-1.5 text-xs lg:justify-end">
                    {l.reminderCount > 0 && (
                      <Badge tone="warn" icon={BellRing}>
                        {l.reminderCount} reminder{l.reminderCount === 1 ? "" : "s"}
                      </Badge>
                    )}
                    {l.deliveryProblems.length > 0 && (
                      <Badge tone="danger" icon={MailX}>
                        {l.deliveryProblems.length} failed
                      </Badge>
                    )}
                    {l.activity.length > 0 && <Badge tone="info">{l.activity.length} emails sent</Badge>}
                    {l.reminderCount === 0 && l.deliveryProblems.length === 0 && l.activity.length === 0 && (
                      <span className="flex items-center gap-1 text-muted">
                        <Clock aria-hidden className="size-3.5" /> No emails yet
                      </span>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <p className="mt-4 flex items-center gap-1.5 text-xs text-muted">
        <Handshake aria-hidden className="size-3.5" /> Admins can see every loan but only lenders can approve, decline or mark returned.
      </p>
    </>
  );
}
