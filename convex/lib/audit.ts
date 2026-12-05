import type { Infer } from "convex/values";
import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import { firstName } from "./auth";
import type { auditAction, auditTarget } from "./validators";

export type AuditAction = Infer<typeof auditAction>;

/**
 * I write the audit entry inside the same mutation as the change it describes. If the
 * change fails, the entry is rolled back too, so the log can never say something
 * happened when it did not. Nothing in the app edits or deletes these rows.
 */
export async function audit(
  ctx: MutationCtx,
  entry: {
    actor: Doc<"users"> | null;
    action: AuditAction;
    targetType: Infer<typeof auditTarget>;
    targetId: string;
    summary: string;
  },
) {
  await ctx.db.insert("auditLogs", {
    actorId: entry.actor?._id,
    action: entry.action,
    targetType: entry.targetType,
    targetId: entry.targetId,
    summary: entry.summary.slice(0, 200),
  });
}

/** What the admin screen gets: first names and the summary, no ids from other tables. */
export async function describeAudit(ctx: QueryCtx, entries: Doc<"auditLogs">[]) {
  const names = new Map<Id<"users">, string>();
  for (const e of entries) {
    if (e.actorId && !names.has(e.actorId)) {
      const actor = await ctx.db.get(e.actorId);
      names.set(e.actorId, actor ? firstName(actor.name) : "Deleted user");
    }
  }
  return entries.map((e) => ({
    _id: e._id,
    at: e._creationTime,
    actor: e.actorId ? (names.get(e.actorId) ?? "Unknown") : "System",
    action: e.action,
    targetType: e.targetType,
    summary: e.summary,
  }));
}
