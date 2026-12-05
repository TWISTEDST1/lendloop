import { ConvexError, v } from "convex/values";
import type { Id } from "./_generated/dataModel";
import { internalMutation, mutation, query, type QueryCtx } from "./_generated/server";
import { audit, describeAudit } from "./lib/audit";
import { imageUrls } from "./lib/images";
import { can, firstName, getCurrentUser, requirePermission } from "./lib/auth";
import { CATEGORIES, role, todayUtc } from "./lib/validators";
import { describeLoan } from "./loans";

// Everything in this file is for admins. Each query gives nothing back to anybody else
// and each mutation starts with requirePermission. The admin pages are hidden in the browser
// too, but that is only for tidiness. The real lock is here on the server.

async function isAdmin(ctx: QueryCtx) {
  return can(await getCurrentUser(ctx), "admin.view");
}

async function nameOf(ctx: QueryCtx, id: Id<"users"> | undefined) {
  if (!id) return null;
  const user = await ctx.db.get(id);
  return user ? firstName(user.name) : "Deleted user";
}

const DAY_MS = 24 * 60 * 60 * 1000;
const WEEK_MS = 7 * DAY_MS;

/**
 * The numbers and alerts on the admin home page. I count by reading the tables, which
 * is fine for one neighbourhood. For a much bigger site I would keep running counters
 * (or use the Convex aggregate component) so the page does not read every row.
 */
export const overview = query({
  args: {},
  handler: async (ctx) => {
    if (!(await isAdmin(ctx))) return null;
    const today = todayUtc();
    const [users, tools, loans, events, outbox, errors, auditEntries] = await Promise.all([
      ctx.db.query("users").collect(),
      ctx.db.query("tools").withIndex("by_status", (q) => q.eq("status", "active")).collect(),
      ctx.db.query("loans").collect(),
      ctx.db.query("automationEvents").order("desc").take(200),
      ctx.db.query("outbox").order("desc").take(500),
      ctx.db.query("workflowErrors").order("desc").take(50),
      ctx.db.query("auditLogs").order("desc").take(8),
    ]);

    const active = loans.filter((l) => l.status === "approved");
    const overdue = active.filter((l) => l.endDate < today);
    const sent = events.filter((e) => e.status === "sent").length;
    const failedEvents = events.length - sent;
    const failedDeliveries = outbox.filter((o) => o.status === "failed");
    const errorsToday = errors.filter((e) => e._creationTime > Date.now() - DAY_MS).length;

    const overdueAlerts = await Promise.all(
      overdue
        .sort((a, b) => a.endDate.localeCompare(b.endDate))
        .slice(0, 5)
        .map(async (l) => ({
          loanId: l._id,
          toolName: (await ctx.db.get(l.toolId))?.name ?? "Removed tool",
          borrower: (await nameOf(ctx, l.borrowerId)) ?? "Unknown",
          endDate: l.endDate,
          reminders: l.reminderCount,
        })),
    );

    // Requests per week for the last 8 weeks, oldest first. This feeds the bar chart.
    const now = Date.now();
    const loansByWeek = Array.from({ length: 8 }, (_, i) => {
      const end = now - (7 - i) * WEEK_MS;
      const start = end - WEEK_MS;
      return {
        weekStart: new Date(start + DAY_MS).toISOString().slice(0, 10),
        count: loans.filter((l) => l._creationTime > start && l._creationTime <= end).length,
      };
    });
    const listingsByCategory = CATEGORIES.map((c) => ({ category: c, count: tools.filter((t) => t.category === c).length }))
      .filter((c) => c.count > 0)
      .sort((a, b) => b.count - a.count);

    return {
      loansByWeek,
      listingsByCategory,
      loanStatus: {
        pending: loans.filter((l) => l.status === "pending").length,
        onLoan: active.length - overdue.length,
        overdue: overdue.length,
        returned: loans.filter((l) => l.status === "returned").length,
        closed: loans.filter((l) => l.status === "declined" || l.status === "cancelled").length,
      },
      users: users.length,
      admins: users.filter((u) => u.role === "admin").length,
      trustedLenders: users.filter((u) => u.trustedLender).length,
      activeListings: tools.length,
      activeLoans: active.length,
      pendingRequests: loans.filter((l) => l.status === "pending").length,
      returnedLoans: loans.filter((l) => l.status === "returned").length,
      overdueLoans: overdue.length,
      automation: {
        sent,
        failed: failedEvents,
        // I send null until n8n has reported at least once, so the page can say
        // "no runs yet" and not a made-up 0%.
        successRate: events.length === 0 ? null : Math.round((sent / events.length) * 100),
        failedDeliveries: failedDeliveries.length,
        pendingDeliveries: outbox.filter((o) => o.status === "pending").length,
        skippedDeliveries: outbox.filter((o) => o.status === "skipped").length,
        errorsToday,
      },
      overdueAlerts,
      latestError: errors[0] ? { workflow: errors[0].workflow, message: errors[0].message, at: errors[0]._creationTime } : null,
      recentAudit: await describeAudit(ctx, auditEntries),
    };
  },
});

export const allLoans = query({
  args: {},
  handler: async (ctx) => {
    if (!(await isAdmin(ctx))) return [];
    const loans = await ctx.db.query("loans").order("desc").take(200);
    return Promise.all(loans.map((l) => describeLoan(ctx, l)));
  },
});

export const allTools = query({
  args: {},
  handler: async (ctx) => {
    if (!(await isAdmin(ctx))) return [];
    const tools = await ctx.db
      .query("tools")
      .withIndex("by_status", (q) => q.eq("status", "active"))
      .order("desc")
      .take(300);
    return Promise.all(
      tools.map(async (t) => {
        const [ownerName, loans] = await Promise.all([
          nameOf(ctx, t.ownerId),
          ctx.db
            .query("loans")
            .withIndex("by_tool_status", (q) => q.eq("toolId", t._id))
            .collect(),
        ]);
        return {
          _id: t._id,
          name: t.name,
          category: t.category,
          condition: t.condition,
          description: t.description,
          listedAt: t._creationTime,
          images: await imageUrls(ctx, t.images),
          ownerName: ownerName ?? "Unknown",
          timesLent: loans.filter((l) => l.status === "approved" || l.status === "returned").length,
          onLoanNow: loans.some((l) => l.status === "approved"),
        };
      }),
    );
  },
});

/** Even admins only get names, roles and badge history. Emails never reach the browser. */
export const users = query({
  args: {},
  handler: async (ctx) => {
    if (!(await isAdmin(ctx))) return [];
    const users = await ctx.db.query("users").order("desc").take(300);
    return Promise.all(
      users.map(async (u) => {
        const [listings, borrowed, lent] = await Promise.all([
          ctx.db
            .query("tools")
            .withIndex("by_owner", (q) => q.eq("ownerId", u._id))
            .collect(),
          ctx.db
            .query("loans")
            .withIndex("by_borrower", (q) => q.eq("borrowerId", u._id))
            .collect(),
          ctx.db
            .query("loans")
            .withIndex("by_lender", (q) => q.eq("lenderId", u._id))
            .collect(),
        ]);
        const today = todayUtc();
        const counted = (l: { status: string }) => l.status === "approved" || l.status === "returned";
        return {
          borrowedCount: borrowed.filter(counted).length,
          lentCount: lent.filter(counted).length,
          hasOverdue: borrowed.some((l) => l.status === "approved" && l.endDate < today),
          _id: u._id,
          name: u.name,
          role: u.role,
          joinedAt: u._creationTime,
          activeListings: listings.filter((t) => t.status === "active").length,
          trustedLender: u.trustedLender,
          trustedGrantedAt: u.trustedGrantedAt ?? null,
          trustedGrantedBy: await nameOf(ctx, u.trustedGrantedBy),
        };
      }),
    );
  },
});

/** Gives or removes the Trusted Lender badge. I record which admin did it and when. */
export const setTrustedLender = mutation({
  args: { userId: v.id("users"), trusted: v.boolean() },
  handler: async (ctx, { userId, trusted }) => {
    const me = await requirePermission(ctx, "user.setTrusted");
    const user = await ctx.db.get(userId);
    if (!user) throw new ConvexError("User not found.");
    if (user.trustedLender === trusted) return;
    await ctx.db.patch(userId, {
      trustedLender: trusted,
      trustedGrantedBy: trusted ? me._id : undefined,
      trustedGrantedAt: trusted ? Date.now() : undefined,
    });
    await audit(ctx, {
      actor: me,
      action: trusted ? "user.trusted_granted" : "user.trusted_revoked",
      targetType: "user",
      targetId: userId,
      summary: trusted
        ? `${firstName(me.name)} made ${firstName(user.name)} a Trusted Lender`
        : `${firstName(me.name)} removed ${firstName(user.name)}'s Trusted Lender badge`,
    });
  },
});

export const workflowErrors = query({
  args: {},
  handler: async (ctx) => {
    if (!(await isAdmin(ctx))) return [];
    return await ctx.db.query("workflowErrors").order("desc").take(50);
  },
});

/** What is waiting to go to n8n, and what n8n reported back. */
export const automation = query({
  args: {},
  handler: async (ctx) => {
    if (!(await isAdmin(ctx))) return null;
    const toolNameForLoan = async (loanId: Id<"loans">) => {
      const loan = await ctx.db.get(loanId);
      const tool = loan ? await ctx.db.get(loan.toolId) : null;
      return tool?.name ?? "Removed tool";
    };
    const [outbox, events] = await Promise.all([
      ctx.db.query("outbox").order("desc").take(100),
      ctx.db.query("automationEvents").order("desc").take(50),
    ]);
    return {
      deliveries: await Promise.all(
        outbox.map(async (o) => ({
          _id: o._id,
          at: o._creationTime,
          event: o.event,
          status: o.status,
          attempts: o.attempts,
          lastError: o.lastError ?? null,
          toolName: await toolNameForLoan(o.loanId),
        })),
      ),
      events: await Promise.all(
        events.map(async (e) => ({
          _id: e._id,
          at: e._creationTime,
          kind: e.kind,
          status: e.status,
          detail: e.detail ?? null,
          toolName: await toolNameForLoan(e.loanId),
        })),
      ),
    };
  },
});

export const auditLog = query({
  args: {},
  handler: async (ctx) => {
    if (!(await isAdmin(ctx))) return [];
    return describeAudit(ctx, await ctx.db.query("auditLogs").order("desc").take(200));
  },
});

/**
 * Changes a role from the command line:
 *   npx convex run admin:setRole '{"name":"Ama Mensah","role":"admin"}'
 * I made it internal on purpose. Nothing in the browser can call it, so an admin whose
 * account is taken over cannot be used to create more admins. It also refuses to remove
 * the last admin, so the site can never be left with nobody in charge.
 */
export const setRole = internalMutation({
  args: { name: v.string(), role },
  handler: async (ctx, args) => {
    const matches = (await ctx.db.query("users").collect()).filter((u) => u.name === args.name);
    if (matches.length !== 1) throw new ConvexError(`Expected one user named ${args.name}, found ${matches.length}.`);
    const user = matches[0];
    if (user.role === args.role) return `${args.name} is already ${args.role}.`;
    if (user.role === "admin") {
      const admins = (await ctx.db.query("users").collect()).filter((u) => u.role === "admin");
      if (admins.length === 1) throw new ConvexError("This is the only admin. Make another admin first.");
    }
    await ctx.db.patch(user._id, { role: args.role });
    await audit(ctx, {
      actor: null,
      action: "user.role_changed",
      targetType: "user",
      targetId: matches[0]._id,
      summary: `${firstName(args.name)} set to ${args.role} from the CLI`,
    });
  },
});
