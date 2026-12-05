"use client";

import { useQuery } from "convex/react";
import {
  Activity,
  ArrowRight,
  BarChart3,
  BadgeCheck,
  Boxes,
  CircleCheck,
  Clock,
  Handshake,
  MailX,
  PieChart,
  ScrollText,
  ShieldCheck,
  TriangleExclamationPoint,
  Users,
  Workflow,
} from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { api } from "@convex/_generated/api";
import { AuditTimeline } from "@/components/admin/AuditTimeline";
import { BarList, ColumnChart, SegmentBar } from "@/components/admin/charts";
import { Kpi, Loading, PageHead, Panel, SectionLabel } from "@/components/ui";
import { formatDay, timeAgo } from "@/lib/format";

export default function AdminOverview() {
  const data = useQuery(api.admin.overview);
  if (data === undefined) return <Loading />;
  if (data === null) return null;

  const a = data.automation;
  const weekly = data.loansByWeek.map((w) => {
    const label = new Date(`${w.weekStart}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
    return { label, value: w.count, hint: `Week of ${label}` };
  });
  const alerts: { icon: typeof Clock; tone: string; text: ReactNode; href: string }[] = [
    ...data.overdueAlerts.map((o) => ({
      icon: Clock,
      tone: "text-danger",
      href: "/admin/loans",
      text: (
        <>
          <b className="font-semibold">{o.toolName}</b> is overdue with {o.borrower} (due {formatDay(o.endDate)}, {o.reminders} reminder
          {o.reminders === 1 ? "" : "s"} sent)
        </>
      ),
    })),
    ...(a.failedDeliveries > 0
      ? [
          {
            icon: MailX,
            tone: "text-danger",
            href: "/admin/automation",
            text: `${a.failedDeliveries} loan event${a.failedDeliveries === 1 ? "" : "s"} could not be delivered to n8n after 5 attempts`,
          },
        ]
      : []),
    ...(data.latestError && a.errorsToday > 0
      ? [
          {
            icon: Workflow,
            tone: "text-warn-800",
            href: "/admin/automation",
            text: `${a.errorsToday} workflow error${a.errorsToday === 1 ? "" : "s"} today. Latest: ${data.latestError.workflow}`,
          },
        ]
      : []),
    ...(a.skippedDeliveries > 0
      ? [
          {
            icon: Workflow,
            tone: "text-muted",
            href: "/admin/automation",
            text: `${a.skippedDeliveries} event${a.skippedDeliveries === 1 ? " was" : "s were"} skipped because n8n isn't configured on this deployment`,
          },
        ]
      : []),
  ];

  return (
    <>
      <PageHead title="Admin overview" subtitle="Neighbourhood activity, automation health and security at a glance." />

      <SectionLabel>Community</SectionLabel>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi icon={Users} label="Users" value={data.users} foot={`${data.admins} admin${data.admins === 1 ? "" : "s"} · ${data.trustedLenders} trusted lenders`} />
        <Kpi icon={Boxes} label="Active listings" value={data.activeListings} tone="info" foot="Tools available to borrow" />
        <Kpi icon={Handshake} label="Active loans" value={data.activeLoans} tone="ok" foot={`${data.pendingRequests} pending · ${data.returnedLoans} returned`} />
        <Kpi
          icon={TriangleExclamationPoint}
          label="Overdue loans"
          value={data.overdueLoans}
          tone={data.overdueLoans ? "danger" : "soft"}
          foot={data.overdueLoans ? "Borrowers blocked from new loans" : "Everything is back on time"}
        />
      </div>

      <div className="mt-6 grid items-stretch gap-6 xl:grid-cols-12">
        <Panel
          title="Loan requests, last 8 weeks"
          icon={BarChart3}
          accent="brand"
          className="xl:col-span-6"
          actions={<span className="text-xs text-muted">{weekly.reduce((n, w) => n + w.value, 0)} in total</span>}
        >
          <ColumnChart data={weekly} color="#3f51b5" unit="requests" caption="Loan requests per week for the last 8 weeks" />
        </Panel>
        <Panel title="Where loans stand" icon={PieChart} accent="accent" className="xl:col-span-3">
          <SegmentBar
            caption="loans on record"
            segments={[
              { label: "Pending", value: data.loanStatus.pending, color: "#e65100" },
              { label: "On loan", value: data.loanStatus.onLoan, color: "#3f51b5" },
              { label: "Overdue", value: data.loanStatus.overdue, color: "#c62828" },
              { label: "Returned", value: data.loanStatus.returned, color: "#2e7d32" },
              { label: "Declined or cancelled", value: data.loanStatus.closed, color: "#78909c" },
            ]}
          />
        </Panel>
        <Panel title="Listings by category" icon={Boxes} accent="info" className="xl:col-span-3">
          {data.listingsByCategory.length === 0 ? (
            <p className="text-sm text-muted">No active listings yet.</p>
          ) : (
            <BarList
              color="#1976d2"
              caption="Active listings by category"
              data={data.listingsByCategory.map((c) => ({ label: c.category, value: c.count }))}
            />
          )}
        </Panel>
      </div>

      <SectionLabel>Automation</SectionLabel>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi
          icon={Activity}
          label="Success rate"
          value={a.successRate === null ? "No runs" : `${a.successRate}%`}
          tone={a.successRate === null ? "soft" : a.successRate >= 95 ? "ok" : "warn"}
          foot={`${a.sent} sent · ${a.failed} failed (last 200)`}
        />
        <Kpi icon={MailX} label="Failed deliveries" value={a.failedDeliveries} tone={a.failedDeliveries ? "danger" : "soft"} foot="Convex to n8n, after retries" />
        <Kpi icon={Clock} label="In the queue" value={a.pendingDeliveries} tone="info" foot="Waiting for a retry slot" />
        <Kpi icon={Workflow} label="Workflow errors" value={a.errorsToday} tone={a.errorsToday ? "warn" : "accent"} foot="Reported by n8n in the last 24h" />
      </div>

      <div className="mt-8 grid items-start gap-6 xl:grid-cols-5">
        <Panel title={`Live alerts (${alerts.length})`} icon={TriangleExclamationPoint} accent="danger" flush className="xl:col-span-2">
          {alerts.length === 0 ? (
            <p className="flex items-center gap-2 px-5 py-8 text-sm text-muted">
              <CircleCheck aria-hidden className="size-4 text-ok" /> No active alerts.
            </p>
          ) : (
            <ul className="divide-y divide-line">
              {alerts.map((al, i) => (
                <li key={i}>
                  <Link href={al.href} className="flex items-start gap-3 px-5 py-3 text-sm hover:bg-brand-50">
                    <al.icon aria-hidden className={`mt-0.5 size-4 shrink-0 ${al.tone}`} />
                    <span>{al.text}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <div className="border-t border-line bg-canvas/60 px-5 py-3 text-xs text-muted">
            <p className="flex items-center gap-1.5">
              <ShieldCheck aria-hidden className="size-3.5 text-brand" /> Admin data is filtered on the server. Emails never reach the browser.
            </p>
            <p className="mt-1 flex items-center gap-1.5">
              <BadgeCheck aria-hidden className="size-3.5 text-brand" /> Trusted Lender grants record who granted them and when.
            </p>
          </div>
        </Panel>

        <Panel
          title="Recent activity"
          icon={ScrollText}
          accent="brand"
          flush
          className="xl:col-span-3"
          actions={
            <Link href="/admin/audit" className="flex items-center gap-1 text-xs font-medium text-brand hover:underline">
              Full audit log <ArrowRight aria-hidden className="size-3.5" />
            </Link>
          }
        >
          <AuditTimeline entries={data.recentAudit} compact />
          {data.recentAudit.length > 0 && (
            <p className="border-t border-line px-5 py-2.5 text-xs text-muted">Last entry {timeAgo(data.recentAudit[0].at)}</p>
          )}
        </Panel>
      </div>
    </>
  );
}
