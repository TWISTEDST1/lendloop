import { v } from "convex/values";
import { internal } from "./_generated/api";
import { internalAction, internalMutation, internalQuery } from "./_generated/server";

// The file type Convex stores is whatever the browser said when it uploaded, and a
// browser can be made to lie. So after a listing is saved I open each photo and read its
// first bytes. Real JPEG, PNG and WebP files always start the same way. Anything else
// is taken off the listing and deleted.

function looksLikePhoto(bytes: Uint8Array): boolean {
  const starts = (sig: number[], at = 0) => sig.every((b, i) => bytes[at + i] === b);
  const jpeg = starts([0xff, 0xd8, 0xff]);
  const png = starts([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  // WebP is "RIFF", four bytes of size, then "WEBP".
  const webp = starts([0x52, 0x49, 0x46, 0x46]) && starts([0x57, 0x45, 0x42, 0x50], 8);
  return jpeg || png || webp;
}

export const photosOf = internalQuery({
  args: { toolId: v.id("tools") },
  handler: async (ctx, { toolId }) => (await ctx.db.get(toolId))?.images ?? [],
});

export const dropPhoto = internalMutation({
  args: { toolId: v.id("tools"), storageId: v.id("_storage") },
  handler: async (ctx, { toolId, storageId }) => {
    const tool = await ctx.db.get(toolId);
    if (tool?.images?.includes(storageId)) {
      await ctx.db.patch(toolId, { images: tool.images.filter((id) => id !== storageId) });
    }
    const claim = await ctx.db
      .query("imageClaims")
      .withIndex("by_storage", (q) => q.eq("storageId", storageId))
      .unique();
    if (claim) await ctx.db.delete(claim._id);
    if (await ctx.db.system.get(storageId)) await ctx.storage.delete(storageId);
  },
});

/** Scheduled by tools.create and tools.setImages. Reading a file needs an action. */
export const inspect = internalAction({
  args: { toolId: v.id("tools") },
  handler: async (ctx, { toolId }) => {
    const photos = await ctx.runQuery(internal.imageChecks.photosOf, { toolId });
    for (const storageId of photos) {
      const file = await ctx.storage.get(storageId);
      if (!file) continue;
      const head = new Uint8Array(await file.slice(0, 12).arrayBuffer());
      if (!looksLikePhoto(head)) {
        console.warn(`Removed a file that was not a real photo from tool ${toolId}`);
        await ctx.runMutation(internal.imageChecks.dropPhoto, { toolId, storageId });
      }
    }
  },
});
