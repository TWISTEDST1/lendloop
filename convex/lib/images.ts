import { ConvexError } from "convex/values";
import type { Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import { IMAGE_TYPES, LIMITS } from "./validators";

/** The browser only ever gets signed URLs. Photos that no longer exist are skipped. */
export async function imageUrls(ctx: QueryCtx, ids: Id<"_storage">[] | undefined): Promise<string[]> {
  if (!ids?.length) return [];
  const urls = await Promise.all(ids.map((id) => ctx.storage.getUrl(id)));
  return urls.filter((u): u is string => u !== null);
}

/**
 * I check uploaded photos here before a listing is allowed to point at them:
 * at most two, JPEG, PNG or WebP only, and 5 MB each. A file that fails is deleted
 * straight away so it does not sit in storage.
 *
 * I also record who claimed each file. A file can belong to one listing only, so a
 * user cannot attach somebody else's photo to their own listing and then delete it.
 * `keep` is the photos the listing already has, which need no new claim.
 */
export async function claimImages(
  ctx: MutationCtx,
  ownerId: Id<"users">,
  ids: Id<"_storage">[],
  keep: Id<"_storage">[] = [],
): Promise<Id<"_storage">[]> {
  if (ids.length > LIMITS.maxImages) throw new ConvexError(`Add at most ${LIMITS.maxImages} photos.`);
  const unique = [...new Set(ids)];
  for (const id of unique) {
    if (keep.includes(id)) continue;
    const meta = await ctx.db.system.get(id);
    if (!meta) throw new ConvexError("A photo didn't finish uploading. Please try again.");
    const claimed = await ctx.db
      .query("imageClaims")
      .withIndex("by_storage", (q) => q.eq("storageId", id))
      .unique();
    if (claimed) throw new ConvexError("That photo is already used on a listing. Please upload it again.");
    const typeOk = (IMAGE_TYPES as readonly string[]).includes(meta.contentType ?? "");
    if (!typeOk || meta.size > LIMITS.maxImageBytes) {
      await ctx.storage.delete(id);
      throw new ConvexError(typeOk ? "Each photo must be 5 MB or smaller." : "Photos must be JPEG, PNG or WebP.");
    }
    await ctx.db.insert("imageClaims", { storageId: id, ownerId });
  }
  return unique;
}

/** Deletes the files and their claims together, so nothing is left pointing at a gap. */
export async function deleteImages(ctx: MutationCtx, ids: Id<"_storage">[] | undefined) {
  for (const id of ids ?? []) {
    const claim = await ctx.db
      .query("imageClaims")
      .withIndex("by_storage", (q) => q.eq("storageId", id))
      .unique();
    if (claim) await ctx.db.delete(claim._id);
    if (await ctx.db.system.get(id)) await ctx.storage.delete(id);
  }
}
