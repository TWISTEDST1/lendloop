import { v } from "convex/values";
import { internalMutation, internalQuery } from "./_generated/server";
import { firstName } from "./lib/auth";
import { automationKind, automationStatus, daysBetween } from "./lib/validators";

/**
 * The loans n8n should send a reminder for: approved, past the end date, and with no
 * reminder recorded yet for that day. I give each one a key made from the loan and the
 * day, and n8n sends it back, so running the job twice cannot email somebody twice.
 */
export const overdueLoans = internalQuery({
  args: { asOf: v.string() },
  handler: async (ctx, { asOf }) => {
    const loans = await ctx.db
      .query("loans")
      .withIndex("by_status_end", (q) => q.eq("status", "approved").lt("endDate", asOf))
      .take(500);

    const due = [];
    for (const loan of loans) {
      const idempotencyKey = `overdue:${loan._id}:${asOf}`;
      const done = await ctx.db
        .query("automationEvents")
        .withIndex("by_key", (q) => q.eq("idempotencyKey", idempotencyKey))
        .unique();
      if (done?.status === "sent") continue;
      const [tool, borrower, lender] = await Promise.all([
        ctx.db.get(loan.toolId),
        ctx.db.get(loan.borrowerId),
        ctx.db.get(loan.lenderId),
      ]);
      due.push({
        idempotencyKey,
        loanId: loan._id,
        toolName: tool?.name ?? "a tool",
        endDate: loan.endDate,
        daysOverdue: daysBetween(loan.endDate, asOf),
        borrower: { firstName: borrower ? firstName(borrower.name) : "there", email: borrower?.email ?? null },
        lenderFirstName: lender ? firstName(lender.name) : "your neighbour",
      });
    }
    return due;
  },
});

/**
 * n8n calls this to say what happened to an email. The same report can arrive more than
 * once when n8n retries, so I use the key to count each email one time only. A "sent"
 * that comes after a "failed" replaces it, because the retry worked.
 */
export const recordEvent = internalMutation({
  args: {
    idempotencyKey: v.string(),
    loanId: v.string(),
    kind: automationKind,
    status: automationStatus,
    detail: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const loanId = ctx.db.normalizeId("loans", args.loanId);
    if (!loanId) return { ok: false as const, error: "unknown loan" };
    const loan = await ctx.db.get(loanId);
    if (!loan) return { ok: false as const, error: "unknown loan" };

    const detail = args.detail?.slice(0, 200);
    const existing = await ctx.db
      .query("automationEvents")
      .withIndex("by_key", (q) => q.eq("idempotencyKey", args.idempotencyKey))
      .unique();

    if (existing) {
      if (existing.status === "sent" || args.status === "failed") return { ok: true as const, duplicate: true };
      await ctx.db.patch(existing._id, { status: "sent", detail });
    } else {
      await ctx.db.insert("automationEvents", {
        idempotencyKey: args.idempotencyKey,
        loanId,
        kind: args.kind,
        status: args.status,
        detail,
      });
    }

    if (args.kind === "overdue_reminder" && args.status === "sent") {
      await ctx.db.patch(loanId, { lastReminderAt: Date.now(), reminderCount: loan.reminderCount + 1 });
    }
    return { ok: true as const, duplicate: false };
  },
});

/** I cut each field to a fixed length so a huge error message cannot bloat the table. */
export const recordWorkflowError = internalMutation({
  args: {
    workflow: v.string(),
    node: v.optional(v.string()),
    message: v.string(),
    executionId: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await ctx.db.insert("workflowErrors", {
      workflow: args.workflow.slice(0, 120),
      node: args.node?.slice(0, 120),
      message: args.message.slice(0, 500),
      executionId: args.executionId?.slice(0, 60),
    });
  },
});
