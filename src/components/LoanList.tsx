"use client";

import { useMutation } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import {
  BellRing,
  CalendarDays,
  Check,
  CircleCheck,
  CircleX,
  MessageSquareText,
  TriangleExclamationPoint,
  Undo2,
  X,
} from "lucide-react";
import { useState } from "react";
import { api } from "@convex/_generated/api";
import { errorMessage, formatDay, loanDays, timeAgo } from "@/lib/format";
import { CategoryIcon } from "./CategoryIcon";
import { Badge, Button, Chips, Empty, ErrorText, Loading, StatusBadge } from "./ui";

export type Loan = FunctionReturnType<typeof api.loans.incoming>[number];
type View = "borrower" | "lender" | "admin";
type Filter = "all" | "pending" | "active" | "past";

const matches: Record<Filter, (l: Loan) => boolean> = {
  all: () => true,
  pending: (l) => l.status === "pending",
  active: (l) => l.status === "approved",
  past: (l) => l.status === "returned" || l.status === "declined" || l.status === "cancelled",
};

export function LoanList({
  loans,
  view,
  empty,
  filters = true,
}: {
  loans: Loan[] | undefined;
  view: View;
  empty: string;
  filters?: boolean;
}) {
  const [filter, setFilter] = useState<Filter>("all");
  if (loans === undefined) return <Loading />;
  if (loans.length === 0) return <Empty>{empty}</Empty>;
  const shown = loans.filter(matches[filter]);
  const count = (f: Filter) => loans.filter(matches[f]).length;

  return (
    <div className="space-y-4">
      {filters && (
        <Chips
          label="Filter loans"
          value={filter}
          onChange={setFilter}
          options={[
            { id: "all", label: "All", count: loans.length },
            { id: "pending", label: "Pending", count: count("pending") },
            { id: "active", label: "On loan", count: count("active") },
            { id: "past", label: "Closed", count: count("past") },
          ]}
        />
      )}
      {shown.length === 0 ? (
        <Empty>Nothing here right now.</Empty>
      ) : (
        <ul className="space-y-3">
          {shown.map((loan) => (
            <li key={loan._id}>
              <LoanCard loan={loan} view={view} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function LoanCard({ loan, view }: { loan: Loan; view: View }) {
  const who =
    view === "borrower"
      ? `Lent by ${loan.lenderName}`
      : view === "lender"
        ? `Requested by ${loan.borrowerName}`
        : `${loan.borrowerName} borrowing from ${loan.lenderName}`;
  const days = loanDays(loan.startDate, loan.endDate);

  return (
    <article
      className={`rounded-xl border bg-paper p-4 transition-shadow hover:shadow-sm ${
        loan.overdue ? "border-danger/40" : "border-line"
      }`}
    >
      <div className="flex flex-wrap items-start gap-3">
        {loan.toolImage ? (
          // eslint-disable-next-line @next/next/no-img-element -- Convex storage URL
          <img src={loan.toolImage} alt="" className="size-14 shrink-0 rounded-xl object-cover ring-1 ring-line" />
        ) : (
          <CategoryIcon category={loan.toolCategory} />
        )}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-semibold text-ink">{loan.toolName}</h3>
            <StatusBadge status={loan.status} />
            {loan.overdue && (
              <Badge tone="danger" icon={TriangleExclamationPoint}>
                {loan.daysOverdue} day{loan.daysOverdue === 1 ? "" : "s"} overdue
              </Badge>
            )}
          </div>
          <p className="mt-0.5 text-sm text-muted">{who}</p>
          <p className="mt-2 flex items-center gap-1.5 text-sm text-ink">
            <CalendarDays aria-hidden className="size-4 text-brand" />
            {formatDay(loan.startDate)} to {formatDay(loan.endDate)}
            <span className="text-muted">
              · {days} day{days === 1 ? "" : "s"}
            </span>
          </p>
          {loan.note && (
            <p className="mt-2 flex items-start gap-1.5 rounded-lg bg-canvas px-3 py-2 text-sm text-muted">
              <MessageSquareText aria-hidden className="mt-0.5 size-4 shrink-0" />
              {loan.note}
            </p>
          )}
          {view === "lender" && loan.borrowerHasOverdue && (
            <p className="mt-2 flex items-start gap-1.5 rounded-lg bg-warn-50 px-3 py-2 text-sm text-warn-800">
              <TriangleExclamationPoint aria-hidden className="mt-0.5 size-4 shrink-0" />
              {loan.borrowerName} still has an overdue loan, so this can&apos;t be approved until it&apos;s returned.
            </p>
          )}
        </div>
      </div>
      <Actions loan={loan} view={view} />
      <Activity loan={loan} />
    </article>
  );
}

function Actions({ loan, view }: { loan: Loan; view: View }) {
  const approve = useMutation(api.loans.approve);
  const decline = useMutation(api.loans.decline);
  const markReturned = useMutation(api.loans.markReturned);
  const cancel = useMutation(api.loans.cancel);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(fn: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  const buttons: React.ReactNode[] = [];
  if (view === "lender" && loan.status === "pending") {
    buttons.push(
      <Button key="a" size="sm" icon={Check} disabled={busy || loan.borrowerHasOverdue} onClick={() => run(() => approve({ loanId: loan._id }))}>
        Approve
      </Button>,
      <Button key="d" size="sm" variant="secondary" icon={X} disabled={busy} onClick={() => run(() => decline({ loanId: loan._id }))}>
        Decline
      </Button>,
    );
  }
  if (view === "lender" && loan.status === "approved") {
    buttons.push(
      <Button key="r" size="sm" icon={Undo2} disabled={busy} onClick={() => run(() => markReturned({ loanId: loan._id }))}>
        Mark returned
      </Button>,
    );
  }
  if (view === "borrower" && loan.status === "pending") {
    buttons.push(
      <Button key="c" size="sm" variant="secondary" icon={X} disabled={busy} onClick={() => run(() => cancel({ loanId: loan._id }))}>
        Cancel request
      </Button>,
    );
  }
  if (buttons.length === 0 && !error) return null;
  return (
    <div className="mt-3 space-y-2 border-t border-line pt-3 sm:pl-[68px]">
      <div className="flex flex-wrap gap-2">{buttons}</div>
      <ErrorText message={error} />
    </div>
  );
}

// What the email automation did for this loan, e.g. "Reminder sent 2 days ago".
function Activity({ loan }: { loan: Loan }) {
  if (loan.activity.length === 0 && loan.deliveryProblems.length === 0 && loan.reminderCount === 0) return null;
  return (
    <div className="mt-3 border-t border-line pt-3 sm:pl-[68px]">
      <p className="flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.07em] text-muted uppercase">
        <BellRing aria-hidden className="size-3.5" /> Automation activity
        {loan.reminderCount > 0 && (
          <span className="font-normal tracking-normal normal-case">
            · {loan.reminderCount} reminder{loan.reminderCount === 1 ? "" : "s"} sent
          </span>
        )}
      </p>
      <ul className="mt-1.5 space-y-1 text-xs text-muted">
        {loan.activity.map((a, i) => (
          <li key={i} className="flex items-center gap-1.5">
            {a.status === "sent" ? (
              <CircleCheck aria-hidden className="size-3.5 text-ok" />
            ) : (
              <CircleX aria-hidden className="size-3.5 text-danger" />
            )}
            {a.kind === "overdue_reminder" ? "Overdue reminder" : "Email notification"} {a.status === "sent" ? "sent" : "failed"}{" "}
            {timeAgo(a.at)}
            {a.detail ? <span className="text-muted/70"> · {a.detail}</span> : null}
          </li>
        ))}
        {loan.deliveryProblems.map((p, i) => (
          <li key={`p${i}`} className="flex items-center gap-1.5 text-danger">
            <CircleX aria-hidden className="size-3.5" />
            Couldn&apos;t reach the notification service for &ldquo;{p.event.replace("loan.", "")}&rdquo;
          </li>
        ))}
      </ul>
    </div>
  );
}
