import { ConvexError } from "convex/values";
import type { Id } from "../_generated/dataModel";
import type { MutationCtx } from "../_generated/server";

const HOUR = 60 * 60 * 1000;

// These are the actions somebody could repeat to spam neighbours or fill the storage.
// The numbers are generous for a real person and tight for a script.
export const RATE_LIMITS = {
  createTool: { max: 10, windowMs: HOUR, message: "You can add up to 10 listings an hour." },
  editTool: { max: 30, windowMs: HOUR, message: "You can edit listings up to 30 times an hour." },
  requestLoan: { max: 20, windowMs: HOUR, message: "You can send up to 20 borrow requests an hour." },
  uploadImage: { max: 30, windowMs: HOUR, message: "You can upload up to 30 photos an hour." },
  changeLoan: { max: 60, windowMs: HOUR, message: "You are answering requests too quickly." },
} as const;

export type RateLimitRule = keyof typeof RATE_LIMITS;

/**
 * I count actions per user in a simple one-hour window. The count is written inside the
 * caller's own mutation, so if the action fails later the count rolls back with it and
 * the user is not charged for something that never happened.
 */
export async function enforceRateLimit(ctx: MutationCtx, userId: Id<"users">, rule: RateLimitRule) {
  const { max, windowMs, message } = RATE_LIMITS[rule];
  const key = `${rule}:${userId}`;
  const now = Date.now();
  const row = await ctx.db
    .query("rateLimits")
    .withIndex("by_key", (q) => q.eq("key", key))
    .unique();

  if (!row) {
    await ctx.db.insert("rateLimits", { key, windowStart: now, count: 1 });
    return;
  }
  if (now - row.windowStart >= windowMs) {
    await ctx.db.patch(row._id, { windowStart: now, count: 1 });
    return;
  }
  if (row.count >= max) {
    const minutes = Math.max(1, Math.ceil((row.windowStart + windowMs - now) / 60_000));
    throw new ConvexError(`${message} Try again in ${minutes} minute${minutes === 1 ? "" : "s"}.`);
  }
  await ctx.db.patch(row._id, { count: row.count + 1 });
}
