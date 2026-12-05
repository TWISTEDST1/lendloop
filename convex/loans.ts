import { ConvexError, v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import { mutation, query, type QueryCtx } from "./_generated/server";
import { firstName, getCurrentUser, requireUser } from "./lib/auth";
import {
  cleanText,
  daysBetween,
  LIMITS,
  parseDay,
  rangesOverlap,
  todayUtc,
} from "./lib/validators";
import { audit } from "./lib/audit";
import { imageUrls } from "./lib/images";
import { enforceRateLimit } from "./lib/rateLimit";
import { enqueueLoanEvent } from "./notifications";

/** Finds an approved loan on this tool whose dates clash with the ones given. */
async function approvedOverlap(ctx: QueryCtx, toolId: Id<"tools">, start: string, end: string, except?: Id<"loans">) {
  const approved = await ctx.db
    .query("loans")
    .withIndex("by_tool_status", (q) => q.eq("toolId", toolId).eq("status", "approved"))
    .collect();
  return approved.find((l) => l._id !== except && rangesOverlap(l.startDate, l.endDate, start, end));
}

/** A loan this person was meant to return already and still has. */
export async function overdueLoanFor(ctx: QueryCtx, borrowerId: Id<"users">) {
  const today = todayUtc();
  return await ctx.db
    .query("loans")
    .withIndex("by_borrower", (q) => q.eq("borrowerId", borrowerId))
    .filter((q) => q.and(q.eq(q.field("status"), "approved"), q.lt(q.field("endDate"), today)))
    .first();
}

/**
 * Builds what a loan card shows: first names, whether it is late, and what the email
 * automation did. Only the borrower, the lender and admins ever receive this.
 */
export async function describeLoan(ctx: QueryCtx, loan: Doc<"loans">) {
  const [tool, borrower, lender, activity, outbox] = await Promise.all([
    ctx.db.get(loan.toolId),
    ctx.db.get(loan.borrowerId),
    ctx.db.get(loan.lenderId),
    ctx.db
      .query("automationEvents")
      .withIndex("by_loan", (q) => q.eq("loanId", loan._id))
      .order("desc")
      .take(5),
    ctx.db
      .query("outbox")
      .withIndex("by_loan", (q) => q.eq("loanId", loan._id))
      .order("desc")
      .take(5),
  ]);
  const today = todayUtc();
  const overdue = loan.status === "approved" && loan.endDate < today;
  // I warn the lender when the person asking still has another tool out late.
  const borrowerHasOverdue = loan.status === "pending" && (await overdueLoanFor(ctx, loan.borrowerId)) !== null;
  return {
    ...loan,
    toolName: tool?.name ?? "Removed tool",
    toolCategory: tool?.category ?? "Other",
    toolImage: (await imageUrls(ctx, tool?.images?.slice(0, 1)))[0] ?? null,
    borrowerHasOverdue,
    toolRemoved: tool?.status !== "active",
    borrowerName: borrower ? firstName(borrower.name) : "Unknown",
    lenderName: lender ? firstName(lender.name) : "Unknown",
    overdue,
    daysOverdue: overdue ? daysBetween(loan.endDate, today) : 0,
    activity: activity.map((a) => ({ at: a._creationTime, kind: a.kind, status: a.status, detail: a.detail })),
    deliveryProblems: outbox.filter((o) => o.status === "failed").map((o) => ({ event: o.event, error: o.lastError })),
  };
}

export const request = mutation({
  args: {
    toolId: v.id("tools"),
    startDate: v.string(),
    endDate: v.string(),
    note: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const me = await requireUser(ctx);
    await enforceRateLimit(ctx, me._id, "requestLoan");
    const tool = await ctx.db.get(args.toolId);
    if (!tool || tool.status !== "active") throw new ConvexError("This tool is no longer listed.");
    if (tool.ownerId === me._id) throw new ConvexError("You can't borrow your own tool.");

    // I check the dates again here even though the calendar already blocks bad ones.
    // The calendar runs in the browser, and anybody can call this mutation directly.
    const start = parseDay(args.startDate);
    const end = parseDay(args.endDate);
    if (start === null || end === null) throw new ConvexError("Pick valid start and end dates.");
    const today = todayUtc();
    if (args.startDate < today) throw new ConvexError("The start date can't be in the past.");
    if (args.endDate < args.startDate) throw new ConvexError("The end date must be on or after the start date.");
    if (daysBetween(args.startDate, args.endDate) + 1 > LIMITS.maxLoanDays) {
      throw new ConvexError(`Loans can be at most ${LIMITS.maxLoanDays} days.`);
    }
    if (daysBetween(today, args.startDate) > LIMITS.maxAdvanceDays) {
      throw new ConvexError(`You can book up to ${LIMITS.maxAdvanceDays} days ahead.`);
    }

    if (await approvedOverlap(ctx, tool._id, args.startDate, args.endDate)) {
      throw new ConvexError("The tool is already lent out for some of those dates.");
    }
    const myPending = await ctx.db
      .query("loans")
      .withIndex("by_borrower", (q) => q.eq("borrowerId", me._id))
      .filter((q) => q.and(q.eq(q.field("toolId"), tool._id), q.eq(q.field("status"), "pending")))
      .first();
    if (myPending) throw new ConvexError("You already have a pending request for this tool.");

    const loanId = await ctx.db.insert("loans", {
      toolId: tool._id,
      borrowerId: me._id,
      lenderId: tool.ownerId,
      startDate: args.startDate,
      endDate: args.endDate,
      status: "pending",
      note: args.note ? cleanText(args.note, "Note", LIMITS.note, false) : undefined,
      reminderCount: 0,
    });
    await enqueueLoanEvent(ctx, loanId, "loan.requested");
    await audit(ctx, {
      actor: me,
      action: "loan.requested",
      targetType: "loan",
      targetId: loanId,
      summary: `${firstName(me.name)} asked to borrow "${tool.name}" ${args.startDate} to ${args.endDate}`,
    });
    return loanId;
  },
});

async function toolName(ctx: QueryCtx, toolId: Id<"tools">) {
  return (await ctx.db.get(toolId))?.name ?? "a removed tool";
}

// I say "not found" for a loan that belongs to somebody else. Saying "not yours"
// would tell a stranger that the id they guessed is real.
async function loadForLender(ctx: QueryCtx, loanId: Id<"loans">, userId: Id<"users">) {
  const loan = await ctx.db.get(loanId);
  if (!loan || loan.lenderId !== userId) throw new ConvexError("Request not found.");
  return loan;
}

export const approve = mutation({
  args: { loanId: v.id("loans") },
  handler: async (ctx, { loanId }) => {
    const me = await requireUser(ctx);
    await enforceRateLimit(ctx, me._id, "changeLoan");
    const loan = await loadForLender(ctx, loanId, me._id);
    if (loan.status !== "pending") throw new ConvexError("Only pending requests can be approved.");
    if (loan.endDate < todayUtc()) throw new ConvexError("These dates have already passed. Please decline the request.");
    const tool = await ctx.db.get(loan.toolId);
    if (!tool || tool.status !== "active") throw new ConvexError("This listing was removed.");
    // Convex runs each mutation as one transaction. Two approvals for the same dates
    // cannot both pass this check, so a tool can never be lent to two people at once.
    if (await approvedOverlap(ctx, loan.toolId, loan.startDate, loan.endDate, loan._id)) {
      throw new ConvexError("You already approved another loan for overlapping dates.");
    }
    // Somebody who still has a late tool does not get another one until it is back.
    const borrower = await ctx.db.get(loan.borrowerId);
    if (await overdueLoanFor(ctx, loan.borrowerId)) {
      throw new ConvexError(
        `${borrower ? firstName(borrower.name) : "This borrower"} has an overdue loan. You can approve once it's returned.`,
      );
    }
    await ctx.db.patch(loanId, { status: "approved", decidedAt: Date.now() });
    await enqueueLoanEvent(ctx, loanId, "loan.approved");
    await audit(ctx, {
      actor: me,
      action: "loan.approved",
      targetType: "loan",
      targetId: loanId,
      summary: `${firstName(me.name)} lent "${tool.name}" to ${borrower ? firstName(borrower.name) : "a neighbour"}`,
    });

    // The other requests for these dates cannot happen any more, so I decline them
    // now. The lender does not have to do it one by one.
    const others = await ctx.db
      .query("loans")
      .withIndex("by_tool_status", (q) => q.eq("toolId", loan.toolId).eq("status", "pending"))
      .collect();
    for (const other of others) {
      if (rangesOverlap(other.startDate, other.endDate, loan.startDate, loan.endDate)) {
        await ctx.db.patch(other._id, { status: "declined", decidedAt: Date.now() });
        await enqueueLoanEvent(ctx, other._id, "loan.declined");
        await audit(ctx, {
          actor: me,
          action: "loan.declined",
          targetType: "loan",
          targetId: other._id,
          summary: `Auto-declined an overlapping request for "${tool.name}"`,
        });
      }
    }
  },
});

export const decline = mutation({
  args: { loanId: v.id("loans") },
  handler: async (ctx, { loanId }) => {
    const me = await requireUser(ctx);
    await enforceRateLimit(ctx, me._id, "changeLoan");
    const loan = await loadForLender(ctx, loanId, me._id);
    if (loan.status !== "pending") throw new ConvexError("Only pending requests can be declined.");
    await ctx.db.patch(loanId, { status: "declined", decidedAt: Date.now() });
    await enqueueLoanEvent(ctx, loanId, "loan.declined");
    await audit(ctx, {
      actor: me,
      action: "loan.declined",
      targetType: "loan",
      targetId: loanId,
      summary: `${firstName(me.name)} declined a request for "${await toolName(ctx, loan.toolId)}"`,
    });
  },
});

/** Only the lender can say the tool is back. They are the one who can see it. */
export const markReturned = mutation({
  args: { loanId: v.id("loans") },
  handler: async (ctx, { loanId }) => {
    const me = await requireUser(ctx);
    await enforceRateLimit(ctx, me._id, "changeLoan");
    const loan = await loadForLender(ctx, loanId, me._id);
    if (loan.status !== "approved") throw new ConvexError("Only approved loans can be marked returned.");
    await ctx.db.patch(loanId, { status: "returned", returnedAt: Date.now() });
    await enqueueLoanEvent(ctx, loanId, "loan.returned");
    await audit(ctx, {
      actor: me,
      action: "loan.returned",
      targetType: "loan",
      targetId: loanId,
      summary: `${firstName(me.name)} marked "${await toolName(ctx, loan.toolId)}" as returned`,
    });
  },
});

export const cancel = mutation({
  args: { loanId: v.id("loans") },
  handler: async (ctx, { loanId }) => {
    const me = await requireUser(ctx);
    await enforceRateLimit(ctx, me._id, "changeLoan");
    const loan = await ctx.db.get(loanId);
    if (!loan || loan.borrowerId !== me._id) throw new ConvexError("Request not found.");
    if (loan.status !== "pending") throw new ConvexError("Only pending requests can be cancelled.");
    await ctx.db.patch(loanId, { status: "cancelled", decidedAt: Date.now() });
    await enqueueLoanEvent(ctx, loanId, "loan.cancelled");
    await audit(ctx, {
      actor: me,
      action: "loan.cancelled",
      targetType: "loan",
      targetId: loanId,
      summary: `${firstName(me.name)} cancelled a request for "${await toolName(ctx, loan.toolId)}"`,
    });
  },
});

export const myRequests = query({
  args: {},
  handler: async (ctx) => {
    const me = await getCurrentUser(ctx);
    if (!me) return [];
    const loans = await ctx.db
      .query("loans")
      .withIndex("by_borrower", (q) => q.eq("borrowerId", me._id))
      .order("desc")
      .take(100);
    return Promise.all(loans.map((l) => describeLoan(ctx, l)));
  },
});

export const incoming = query({
  args: {},
  handler: async (ctx) => {
    const me = await getCurrentUser(ctx);
    if (!me) return [];
    const loans = await ctx.db
      .query("loans")
      .withIndex("by_lender", (q) => q.eq("lenderId", me._id))
      .order("desc")
      .take(100);
    return Promise.all(loans.map((l) => describeLoan(ctx, l)));
  },
});
