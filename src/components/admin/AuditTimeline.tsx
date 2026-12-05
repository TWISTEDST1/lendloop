"use client";

import type { FunctionReturnType } from "convex/server";
import type { LucideIcon } from "lucide-react";
import { BadgeCheck, Ban, CircleCheck, CircleX, Package, PackageX, Send, ShieldCheck, Undo2, UserCog } from "lucide-react";
import { api } from "@convex/_generated/api";
import { formatDateTime, timeAgo } from "@/lib/format";

export type AuditEntry = FunctionReturnType<typeof api.admin.auditLog>[number];

const ACTIONS: Record<string, { label: string; icon: LucideIcon; color: string }> = {
  "tool.created": { label: "Listing added", icon: Package, color: "#1976d2" },
  "tool.updated": { label: "Listing edited", icon: Package, color: "#3f51b5" },
  "tool.removed": { label: "Listing removed", icon: PackageX, color: "#c62828" },
  "loan.requested": { label: "Loan requested", icon: Send, color: "#e65100" },
  "loan.approved": { label: "Loan approved", icon: CircleCheck, color: "#2e7d32" },
  "loan.declined": { label: "Loan declined", icon: CircleX, color: "#5a6272" },
  "loan.cancelled": { label: "Loan cancelled", icon: Ban, color: "#5a6272" },
  "loan.returned": { label: "Tool returned", icon: Undo2, color: "#2e7d32" },
  "user.trusted_granted": { label: "Trust granted", icon: BadgeCheck, color: "#c2185b" },
  "user.trusted_revoked": { label: "Trust revoked", icon: BadgeCheck, color: "#c62828" },
  "user.admin_granted": { label: "Admin granted", icon: ShieldCheck, color: "#303f9f" },
  "user.role_changed": { label: "Role changed", icon: UserCog, color: "#303f9f" },
};

// The audit trail as a timeline, newest first. Each kind of action has its own icon.
export function AuditTimeline({ entries, compact = false }: { entries: AuditEntry[]; compact?: boolean }) {
  if (entries.length === 0) return <p className="px-5 py-8 text-sm text-muted">No activity recorded yet.</p>;
  return (
    <ol className="relative px-5 py-4">
      <span aria-hidden className="absolute top-6 bottom-6 left-[38px] w-px bg-line" />
      {entries.map((e) => {
        const meta = ACTIONS[e.action] ?? { label: e.action, icon: Package, color: "#5a6272" };
        return (
          <li key={e._id} className="relative flex gap-4 py-2.5">
            <span className="relative z-10 grid size-9 shrink-0 place-items-center rounded-full text-white ring-4 ring-paper" style={{ background: meta.color }}>
              <meta.icon aria-hidden className="size-4" />
            </span>
            <div className="min-w-0 flex-1 pt-0.5">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                <p className="text-[13.5px] font-bold text-ink">
                  {meta.label}
                  {!compact && <span className="font-normal text-muted"> by {e.actor}</span>}
                </p>
                <time className="text-xs text-muted" dateTime={new Date(e.at).toISOString()} title={formatDateTime(e.at)}>
                  {compact ? timeAgo(e.at) : formatDateTime(e.at)}
                </time>
              </div>
              <p className="mt-0.5 text-[13px] text-muted">{e.summary}</p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
