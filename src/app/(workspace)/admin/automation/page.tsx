"use client";

import { useQuery } from "convex/react";
import type { LucideIcon } from "lucide-react";
import { Activity, BellRing, CircleCheck, CircleX, Clock, Mail, MailX, Send, SkipForward, Workflow } from "lucide-react";
import { api } from "@convex/_generated/api";
import { SummaryStrip } from "@/components/admin/bits";
import { Badge, Loading, PageHead, Panel, statusTone } from "@/components/ui";
import { formatDateTime, timeAgo } from "@/lib/format";

const DELIVERY: Record<string, { icon: LucideIcon; color: string }> = {
  sent: { icon: CircleCheck, color: "#2e7d32" },
  delivered: { icon: CircleCheck, color: "#2e7d32" },
  pending: { icon: Clock, color: "#e65100" },
  failed: { icon: CircleX, color: "#c62828" },
  skipped: { icon: SkipForward, color: "#78909c" },
};

const EVENT_LABELS: Record<string, string> = {
  "loan.requested": "Request sent to lender",
  "loan.approved": "Approval sent to borrower",
  "loan.declined": "Decline sent to borrower",
  "loan.cancelled": "Cancellation sent to lender",
  "loan.returned": "Return confirmed",
};

function StatusDot({ status }: { status: string }) {
  const meta = DELIVERY[status] ?? { icon: Clock, color: "#78909c" };
  return (
    <span className="grid size-8 shrink-0 place-items-center rounded-full text-white" style={{ background: meta.color }}>
      <meta.icon aria-hidden className="size-4" />
    </span>
  );
}

export default function AdminAutomation() {
  const data = useQuery(api.admin.automation);
  const errors = useQuery(api.admin.workflowErrors);
  if (data === undefined || errors === undefined) return <Loading />;
  if (data === null) return null;

  const by = (s: string) => data.deliveries.filter((d) => d.status === s).length;

  return (
    <>
      <PageHead
        title="Automation"
        subtitle="Loan events leave Convex through a signed outbox, n8n sends the emails, and every result is written back here."
      />

      <SummaryStrip
        items={[
          { label: "Delivered to n8n", value: data.deliveries.length - by("pending") - by("failed") - by("skipped"), color: "#2e7d32", icon: Send },
          { label: "Waiting to retry", value: by("pending"), color: "#e65100", icon: Clock },
          { label: "Failed after retries", value: by("failed"), color: "#c62828", icon: MailX },
          { label: "Emails confirmed by n8n", value: data.events.filter((e) => e.status === "sent").length, color: "#1976d2", icon: Mail },
        ]}
      />

      <div className="grid items-start gap-6">
        <Panel title={`Workflow errors (${errors.length})`} icon={Workflow} accent="danger" flush>
          {errors.length === 0 ? (
            <p className="flex items-center gap-2 px-5 py-6 text-sm text-muted">
              <CircleCheck aria-hidden className="size-4 text-ok" /> No failed workflow runs reported by n8n.
            </p>
          ) : (
            <ul className="divide-y divide-line">
              {errors.map((e) => (
                <li key={e._id} className="flex items-start gap-3 px-5 py-3.5">
                  <span className="grid size-8 shrink-0 place-items-center rounded-full bg-danger-50 text-danger">
                    <Workflow aria-hidden className="size-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                      <p className="font-bold text-ink">
                        {e.workflow}
                        {e.node && <span className="font-normal text-muted"> · {e.node}</span>}
                      </p>
                      <time className="text-xs text-muted" title={formatDateTime(e._creationTime)}>
                        {timeAgo(e._creationTime)}
                      </time>
                    </div>
                    <p className="mt-0.5 text-[13px] text-danger">{e.message}</p>
                    {e.executionId && <p className="mt-0.5 font-mono text-[11px] text-muted">Execution {e.executionId}</p>}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <div className="grid items-start gap-6 xl:grid-cols-2">
          <Panel title="Outbox deliveries to n8n" icon={Send} accent="brand" flush>
            {data.deliveries.length === 0 ? (
              <p className="px-5 py-6 text-sm text-muted">No loan events yet.</p>
            ) : (
              <ul className="max-h-[520px] divide-y divide-line overflow-auto">
                {data.deliveries.map((d) => (
                  <li key={d._id} className="flex items-center gap-3 px-5 py-3">
                    <StatusDot status={d.status} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-ink">{EVENT_LABELS[d.event] ?? d.event}</p>
                      <p className="truncate text-xs text-muted">
                        {d.toolName} · {timeAgo(d.at)}
                        {d.attempts > 1 && ` · ${d.attempts} tries`}
                      </p>
                      {d.lastError && d.status !== "delivered" && <p className="truncate text-xs text-danger">{d.lastError}</p>}
                    </div>
                    <Badge tone={statusTone[d.status] ?? "neutral"}>{d.status}</Badge>
                  </li>
                ))}
              </ul>
            )}
            <p className="flex items-center gap-1.5 border-t border-line px-5 py-2.5 text-xs text-muted">
              <MailX aria-hidden className="size-3.5" /> &ldquo;skipped&rdquo; means N8N_WEBHOOK_URL isn&apos;t set on this deployment.
            </p>
          </Panel>

          <Panel title="Write-backs from n8n" icon={Activity} accent="info" flush>
            {data.events.length === 0 ? (
              <p className="px-5 py-6 text-sm text-muted">n8n hasn&apos;t reported any sends yet.</p>
            ) : (
              <ul className="max-h-[520px] divide-y divide-line overflow-auto">
                {data.events.map((e) => (
                  <li key={e._id} className="flex items-center gap-3 px-5 py-3" title={e.detail ?? undefined}>
                    <span
                      className={`grid size-8 shrink-0 place-items-center rounded-full text-white ${e.kind === "overdue_reminder" ? "bg-warn" : "bg-info"}`}
                    >
                      {e.kind === "overdue_reminder" ? <BellRing aria-hidden className="size-4" /> : <Mail aria-hidden className="size-4" />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-ink">{e.kind === "overdue_reminder" ? "Overdue reminder" : "Notification email"}</p>
                      <p className="truncate text-xs text-muted">
                        {e.toolName} · {timeAgo(e.at)}
                      </p>
                    </div>
                    <Badge tone={statusTone[e.status] ?? "neutral"}>{e.status}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      </div>
    </>
  );
}
