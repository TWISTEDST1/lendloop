import { ConvexError, v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { can, firstName, getCurrentUser, requireUser } from "./lib/auth";
import { category, cleanLine, cleanText, condition, LIMITS, todayUtc } from "./lib/validators";
import { audit } from "./lib/audit";
import { internal } from "./_generated/api";
import { claimImages, deleteImages, imageUrls } from "./lib/images";
import { enforceRateLimit } from "./lib/rateLimit";
import { enqueueLoanEvent } from "./notifications";

/**
 * This is the only list a visitor can see without signing in, so I return very little:
 * the name, category, cover photo and whether it is free today. Who owns it, its
 * condition and its description are for signed-in neighbours only.
 */
export const listPublic = query({
  args: {},
  handler: async (ctx) => {
    const tools = await ctx.db
      .query("tools")
      .withIndex("by_status", (q) => q.eq("status", "active"))
      .order("desc")
      .take(100);
    const today = todayUtc();
    return Promise.all(
      tools.map(async (t) => {
        const onLoan = await ctx.db
          .query("loans")
          .withIndex("by_tool_status", (q) => q.eq("toolId", t._id).eq("status", "approved"))
          .filter((q) => q.and(q.lte(q.field("startDate"), today), q.gte(q.field("endDate"), today)))
          .first();
        const cover = t.images?.[0];
        return {
          _id: t._id,
          name: t.name,
          category: t.category,
          image: cover ? await ctx.storage.getUrl(cover) : null,
          available: !onLoan,
        };
      }),
    );
  },
});

/** Totals for the homepage. They are only numbers, so nothing here points to a person. */
export const publicStats = query({
  args: {},
  handler: async (ctx) => {
    const [users, tools, loans] = await Promise.all([
      ctx.db.query("users").collect(),
      ctx.db.query("tools").withIndex("by_status", (q) => q.eq("status", "active")).collect(),
      ctx.db.query("loans").collect(),
    ]);
    return {
      neighbours: users.length,
      tools: tools.length,
      categories: new Set(tools.map((t) => t.category)).size,
      loans: loans.filter((l) => l.status === "approved" || l.status === "returned").length,
    };
  },
});

/** The browse page. Signed-out callers get an empty list, not an error to probe. */
export const browse = query({
  args: { category: v.optional(category) },
  handler: async (ctx, args) => {
    const me = await getCurrentUser(ctx);
    if (!me) return [];
    const q = args.category
      ? ctx.db
          .query("tools")
          .withIndex("by_status_category", (q) => q.eq("status", "active").eq("category", args.category!))
      : ctx.db.query("tools").withIndex("by_status", (q) => q.eq("status", "active"));
    const tools = await q.order("desc").take(200);
    const today = todayUtc();
    // I load my own pending requests so the form can say "you already asked for this"
    // before the user fills it in.
    const myPending = await ctx.db
      .query("loans")
      .withIndex("by_borrower", (q) => q.eq("borrowerId", me._id))
      .filter((q) => q.eq(q.field("status"), "pending"))
      .collect();
    return Promise.all(
      tools.map(async (t) => {
        const [owner, approved] = await Promise.all([
          ctx.db.get(t.ownerId),
          ctx.db
            .query("loans")
            .withIndex("by_tool_status", (q) => q.eq("toolId", t._id).eq("status", "approved"))
            .collect(),
        ]);
        const mine = myPending.find((l) => l.toolId === t._id);
        return {
          // I send the booked dates so the calendar can cross them out, but never who has the tool.
          booked: approved
            .filter((l) => l.endDate >= today)
            .map((l) => ({ start: l.startDate, end: l.endDate }))
            .sort((x, y) => x.start.localeCompare(y.start)),
          // The return date has passed and the lender has not marked it returned yet.
          outOverdue: approved.some((l) => l.endDate < today),
          myPending: mine ? { start: mine.startDate, end: mine.endDate } : null,
          _id: t._id,
          name: t.name,
          category: t.category,
          condition: t.condition,
          description: t.description,
          images: await imageUrls(ctx, t.images),
          ownerFirstName: owner ? firstName(owner.name) : "Unknown",
          ownerTrusted: owner?.trustedLender ?? false,
          isMine: t.ownerId === me._id,
        };
      }),
    );
  },
});

export const mine = query({
  args: {},
  handler: async (ctx) => {
    const me = await getCurrentUser(ctx);
    if (!me) return [];
    const tools = await ctx.db
      .query("tools")
      .withIndex("by_owner", (q) => q.eq("ownerId", me._id))
      .order("desc")
      .collect();
    return Promise.all(
      tools
        .filter((t) => t.status === "active")
        .map(async (t) => ({
          _id: t._id,
          _creationTime: t._creationTime,
          name: t.name,
          category: t.category,
          condition: t.condition,
          description: t.description,
          images: await imageUrls(ctx, t.images),
        })),
    );
  },
});

/** A short-lived link to upload one photo. I limit it so nobody can fill the storage. */
export const generateUploadUrl = mutation({
  args: {},
  handler: async (ctx) => {
    const me = await requireUser(ctx);
    await enforceRateLimit(ctx, me._id, "uploadImage");
    return await ctx.storage.generateUploadUrl();
  },
});

/**
 * Changes the photos on a listing. Only the owner can do it. I answer "not found" for
 * somebody else's listing so the reply does not confirm that the id exists.
 */
export const setImages = mutation({
  args: { toolId: v.id("tools"), images: v.array(v.id("_storage")) },
  handler: async (ctx, { toolId, images }) => {
    const me = await requireUser(ctx);
    const tool = await ctx.db.get(toolId);
    if (!tool || tool.status !== "active" || tool.ownerId !== me._id) throw new ConvexError("Listing not found.");
    const current = tool.images ?? [];
    const next = await claimImages(ctx, me._id, images, current);
    await deleteImages(ctx, current.filter((id) => !next.includes(id)));
    await ctx.db.patch(toolId, { images: next });
    await ctx.scheduler.runAfter(0, internal.imageChecks.inspect, { toolId });
  },
});

export const create = mutation({
  args: {
    name: v.string(),
    category,
    condition,
    description: v.string(),
    images: v.optional(v.array(v.id("_storage"))),
  },
  handler: async (ctx, args) => {
    const me = await requireUser(ctx);
    await enforceRateLimit(ctx, me._id, "createTool");
    const name = cleanLine(args.name, "Name", LIMITS.name, true, LIMITS.nameMin);
    const toolId = await ctx.db.insert("tools", {
      ownerId: me._id,
      name,
      category: args.category,
      condition: args.condition,
      description: cleanText(args.description, "Description", LIMITS.description, false),
      images: await claimImages(ctx, me._id, args.images ?? []),
      status: "active",
    });
    await audit(ctx, {
      actor: me,
      action: "tool.created",
      targetType: "tool",
      targetId: toolId,
      summary: `${firstName(me.name)} listed "${name}"`,
    });
    await ctx.scheduler.runAfter(0, internal.imageChecks.inspect, { toolId });
    return toolId;
  },
});

/**
 * Edits the details of a listing. Only the owner can do it, not even an admin: an admin
 * may take a bad listing down, but should not be able to rewrite what a neighbour said.
 * The new text goes through the same cleaning as a new listing.
 */
export const update = mutation({
  args: {
    toolId: v.id("tools"),
    name: v.string(),
    category,
    condition,
    description: v.string(),
  },
  handler: async (ctx, args) => {
    const me = await requireUser(ctx);
    const tool = await ctx.db.get(args.toolId);
    if (!tool || tool.status !== "active" || tool.ownerId !== me._id) throw new ConvexError("Listing not found.");
    await enforceRateLimit(ctx, me._id, "editTool");
    const name = cleanLine(args.name, "Name", LIMITS.name, true, LIMITS.nameMin);
    await ctx.db.patch(args.toolId, {
      name,
      category: args.category,
      condition: args.condition,
      description: cleanText(args.description, "Description", LIMITS.description, false),
    });
    await audit(ctx, {
      actor: me,
      action: "tool.updated",
      targetType: "tool",
      targetId: args.toolId,
      summary: `${firstName(me.name)} edited "${name}"`,
    });
  },
});

/** Owners can remove their own listings. Admins can remove any, and the log says so. */
export const remove = mutation({
  args: { toolId: v.id("tools") },
  handler: async (ctx, { toolId }) => {
    const me = await requireUser(ctx);
    const tool = await ctx.db.get(toolId);
    if (!tool || tool.status !== "active") throw new ConvexError("Listing not found.");
    if (tool.ownerId !== me._id && !can(me, "listing.removeAny")) {
      throw new ConvexError("You can only remove your own listings.");
    }
    // I keep the row (marked removed) so old loans can still show the tool's name,
    // but the photos are deleted for good.
    await deleteImages(ctx, tool.images);
    await ctx.db.patch(toolId, { status: "removed", removedBy: me._id, images: [] });
    const byAdmin = tool.ownerId !== me._id;
    const owner = byAdmin ? await ctx.db.get(tool.ownerId) : me;

    // Nobody can approve a request for a tool that is gone, so I decline the waiting
    // ones now and let those borrowers know.
    const pending = await ctx.db
      .query("loans")
      .withIndex("by_tool_status", (q) => q.eq("toolId", toolId).eq("status", "pending"))
      .collect();
    for (const loan of pending) {
      await ctx.db.patch(loan._id, { status: "declined", decidedAt: Date.now() });
      await enqueueLoanEvent(ctx, loan._id, "loan.declined");
    }
    await audit(ctx, {
      actor: me,
      action: "tool.removed",
      targetType: "tool",
      targetId: toolId,
      summary: byAdmin
        ? `Admin ${firstName(me.name)} removed ${owner ? firstName(owner.name) : "a user"}'s "${tool.name}"`
        : `${firstName(me.name)} removed "${tool.name}"`,
    });
  },
});
