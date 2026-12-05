import type { Id } from "./_generated/dataModel";
import { mutation, query, type MutationCtx } from "./_generated/server";
import { audit } from "./lib/audit";
import { getCurrentUser, isConfiguredAdmin } from "./lib/auth";
import { ConvexError, v } from "convex/values";
import { cleanLine, LIMITS } from "./lib/validators";

/**
 * Runs once after sign-in to create the user's record or bring it up to date.
 *
 * The email decides who gets notifications and who becomes an admin, so I only take it
 * from the token Clerk signed. The browser cannot send one. `displayName` from the
 * browser is used only when the token has no name in it, and a name gives no access.
 */
export const store = mutation({
  args: { displayName: v.optional(v.string()) },
  handler: async (ctx, { displayName }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new ConvexError("You need to sign in first.");

    const raw = identity.name ?? identity.givenName ?? displayName ?? "";
    const claimed = cleanLine(raw.slice(0, LIMITS.name), "Name", LIMITS.name, false);
    const name = claimed || "Neighbour";
    const email = identity.email;
    const existing = await getCurrentUser(ctx);

    if (existing) {
      const patch: Record<string, unknown> = {};
      // I only update the name when the token really has one, so a real name is never
      // replaced by the "Neighbour" placeholder.
      if (claimed && existing.name !== claimed) patch.name = claimed;
      if (existing.email !== email) patch.email = email;
      const promote = existing.role !== "admin" && isConfiguredAdmin(email, identity.emailVerified);
      if (promote) patch.role = "admin";
      if (Object.keys(patch).length > 0) await ctx.db.patch(existing._id, patch);
      if (promote) await logAdminGrant(ctx, existing._id, name);
      return existing._id;
    }

    const admin = isConfiguredAdmin(email, identity.emailVerified);
    const userId = await ctx.db.insert("users", {
      tokenIdentifier: identity.tokenIdentifier,
      name,
      email,
      role: admin ? "admin" : "user",
      trustedLender: false,
    });
    if (admin) await logAdminGrant(ctx, userId, name);
    return userId;
  },
});

async function logAdminGrant(ctx: MutationCtx, userId: Id<"users">, name: string) {
  await audit(ctx, {
    actor: null,
    action: "user.admin_granted",
    targetType: "user",
    targetId: userId,
    summary: `${name.split(" ")[0]} became an admin (listed in ADMIN_EMAILS)`,
  });
}

/** What the screens need about me. I leave the email and the token out on purpose. */
export const me = query({
  args: {},
  handler: async (ctx) => {
    const user = await getCurrentUser(ctx);
    if (!user) return null;
    return { _id: user._id, name: user.name, role: user.role, trustedLender: user.trustedLender };
  },
});
