import type { Id } from "./_generated/dataModel";
import { v } from "convex/values";
import { internalMutation } from "./_generated/server";
import { addDays, todayUtc } from "./lib/validators";

// Demo data for trying the app locally. Everything here is an internal function, so it
// can only be run from the command line (`npx convex run seed:demo`), never from a browser.

const TABLES = [
  "automationEvents",
  "outbox",
  "loans",
  "tools",
  "users",
  "workflowErrors",
  "auditLogs",
  "rateLimits",
  "imageClaims",
] as const;

export const reset = internalMutation({
  args: {},
  handler: async (ctx) => {
    for (const table of TABLES) {
      for (const doc of await ctx.db.query(table).collect()) await ctx.db.delete(doc._id);
    }
  },
});

const DEMO_TOOLS = [
  { owner: "ama", was: "Cordless drill", name: "Cordless drill set", category: "Power tools", condition: "Good", description: "18V with two batteries and a bit set." },
  { owner: "ama", was: "Extension ladder (6 m)", name: "Step ladder (6 ft)", category: "Ladders & access", condition: "Like new", description: "Aluminium, folds flat and fits in a car boot." },
  { owner: "kofi", was: "Hedge trimmer", name: "Grass trimmer", category: "Garden", condition: "Fair", description: "Electric, 10 m cable included." },
  { owner: "kofi", was: "Pressure washer", name: "Lawn mower", category: "Garden", condition: "Good", description: "Petrol, freshly serviced. Fuel not included." },
  { owner: "esi", was: "Camping stove", name: "Camping tent (4 person)", category: "Camping & outdoor", condition: "Like new", description: "Pops up in minutes. Pegs and carry bag included." },
  { owner: "esi", was: "Stand mixer", name: "HD projector", category: "Electronics", condition: "Good", description: "1080p with HDMI cable. Great for film nights." },
] as const;

/** Renames my first set of demo tools without breaking the loans that point at them. */
export const renameDemoTools = internalMutation({
  args: {},
  handler: async (ctx) => {
    let renamed = 0;
    for (const tool of await ctx.db.query("tools").collect()) {
      const match = DEMO_TOOLS.find((t) => t.was === tool.name);
      if (!match) continue;
      await ctx.db.patch(tool._id, { name: match.name, category: match.category, description: match.description });
      renamed++;
    }
    for (const entry of await ctx.db.query("auditLogs").collect()) {
      let summary = entry.summary;
      for (const t of DEMO_TOOLS) summary = summary.replace(`"${t.was}"`, `"${t.name}"`);
      if (summary !== entry.summary) await ctx.db.patch(entry._id, { summary });
    }
    return `Renamed ${renamed} demo tools.`;
  },
});

export const demo = internalMutation({
  args: {},
  handler: async (ctx) => {
    if (await ctx.db.query("tools").first()) return "Tools already exist; run seed:reset first.";
    const neighbour = (name: string, trustedLender: boolean) =>
      ctx.db.insert("users", { tokenIdentifier: `seed|${name}`, name, role: "user", trustedLender });
    const ama = await neighbour("Ama Mensah", true);
    const kofi = await neighbour("Kofi Boateng", false);
    const esi = await neighbour("Esi Owusu", false);

    const tool = (ownerId: typeof ama, name: string, category: string, condition: string, description: string) =>
      ctx.db.insert("tools", {
        ownerId,
        name,
        category: category as never,
        condition: condition as never,
        description,
        status: "active",
      });
    for (const t of DEMO_TOOLS) await tool({ ama, kofi, esi }[t.owner], t.name, t.category, t.condition, t.description);
    return "Seeded 3 neighbours and 6 tools.";
  },
});

/**
 * A few loans between the demo neighbours so the dashboards are not empty: one late,
 * one out now, one waiting for an answer and one returned. Run it after seed:demo.
 * I insert the rows directly, so no emails go out for them.
 */
export const demoActivity = internalMutation({
  args: {},
  handler: async (ctx) => {
    const users = await ctx.db.query("users").collect();
    const byName = (name: string) => users.find((u) => u.tokenIdentifier === `seed|${name}`);
    const ama = byName("Ama Mensah");
    const kofi = byName("Kofi Boateng");
    const esi = byName("Esi Owusu");
    if (!ama || !kofi || !esi) return "Run seed:demo first.";
    const tools = await ctx.db.query("tools").collect();
    const tool = (name: string) => tools.find((t) => t.name === name)!;
    const seeded = await ctx.db
      .query("loans")
      .withIndex("by_borrower", (q) => q.eq("borrowerId", kofi._id))
      .first();
    if (seeded) return "Sample loans already exist; skipping.";
    const today = todayUtc();

    const loan = async (
      t: string,
      borrowerId: Id<"users">,
      start: number,
      end: number,
      status: "pending" | "approved" | "returned",
      note?: string,
    ) => {
      const item = tool(t);
      return ctx.db.insert("loans", {
        toolId: item._id,
        borrowerId,
        lenderId: item.ownerId,
        startDate: addDays(today, start),
        endDate: addDays(today, end),
        status,
        note,
        decidedAt: status === "pending" ? undefined : Date.now(),
        returnedAt: status === "returned" ? Date.now() : undefined,
        reminderCount: 0,
      });
    };

    const overdue = await loan("Cordless drill set", kofi._id, -6, -3, "approved", "For the shelves in the hallway.");
    await loan("Lawn mower", esi._id, -1, 2, "approved");
    await loan("Step ladder (6 ft)", esi._id, 2, 4, "pending", "Clearing the gutters before the rain.");
    await loan("Camping tent (4 person)", ama._id, -12, -9, "returned");
    await ctx.db.insert("auditLogs", {
      actorId: ama._id,
      action: "loan.approved",
      targetType: "loan",
      targetId: overdue,
      summary: 'Ama lent "Cordless drill set" to Kofi',
    });
    return "Added 4 sample loans (1 overdue).";
  },
});

/** For testing: moves a loan's dates (a negative number goes into the past) to make it late. */
export const shiftLoan = internalMutation({
  args: { loanId: v.id("loans"), days: v.number() },
  handler: async (ctx, { loanId, days }) => {
    const loan = await ctx.db.get(loanId);
    if (!loan) throw new Error("Loan not found");
    await ctx.db.patch(loanId, { startDate: addDays(loan.startDate, days), endDate: addDays(loan.endDate, days) });
  },
});

/** For testing: removes my test users and everything they made. It refuses real Clerk users. */
export const purgeIssuer = internalMutation({
  args: { issuer: v.string() },
  handler: async (ctx, { issuer }) => {
    if (issuer.includes("clerk.accounts.dev") && !issuer.includes("placeholder")) {
      throw new Error("Refusing to purge real Clerk users.");
    }
    const users = (await ctx.db.query("users").collect()).filter((u) => u.tokenIdentifier.startsWith(`${issuer}|`));
    const ids = new Set<string>(users.map((u) => u._id));
    const removed = new Set<string>(ids);
    const loans = (await ctx.db.query("loans").collect()).filter((l) => ids.has(l.borrowerId) || ids.has(l.lenderId));
    for (const loan of loans) {
      for (const o of await ctx.db.query("outbox").withIndex("by_loan", (q) => q.eq("loanId", loan._id)).collect()) await ctx.db.delete(o._id);
      for (const e of await ctx.db.query("automationEvents").withIndex("by_loan", (q) => q.eq("loanId", loan._id)).collect())
        await ctx.db.delete(e._id);
      removed.add(loan._id);
      await ctx.db.delete(loan._id);
    }
    for (const tool of (await ctx.db.query("tools").collect()).filter((t) => ids.has(t.ownerId))) {
      removed.add(tool._id);
      await ctx.db.delete(tool._id);
    }
    for (const a of await ctx.db.query("auditLogs").collect()) {
      if ((a.actorId && ids.has(a.actorId)) || removed.has(a.targetId)) await ctx.db.delete(a._id);
    }
    for (const r of await ctx.db.query("rateLimits").collect()) {
      if ([...ids].some((id) => r.key.endsWith(`:${id}`))) await ctx.db.delete(r._id);
    }
    for (const w of await ctx.db.query("workflowErrors").collect()) if (w.workflow === "LendLoop - test") await ctx.db.delete(w._id);
    for (const u of users) await ctx.db.delete(u._id);
    return `Removed ${users.length} users, ${loans.length} loans.`;
  },
});

/** Upload links for the demo photos. Command line only. In the app, uploads need a signed-in user. */
export const demoUploadUrls = internalMutation({
  args: { count: v.number() },
  handler: async (ctx, { count }) => Promise.all(Array.from({ length: Math.min(count, 20) }, () => ctx.storage.generateUploadUrl())),
});

export const setDemoImages = internalMutation({
  args: { toolName: v.string(), images: v.array(v.id("_storage")) },
  handler: async (ctx, { toolName, images }) => {
    const tool = (await ctx.db.query("tools").collect()).find((t) => t.name === toolName && t.status === "active");
    if (!tool) {
      for (const id of images) await ctx.storage.delete(id);
      throw new Error(`No active tool named ${toolName}`);
    }
    for (const old of tool.images ?? []) await ctx.storage.delete(old);
    await ctx.db.patch(tool._id, { images });
  },
});
