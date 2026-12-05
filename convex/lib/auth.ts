import { ConvexError } from "convex/values";
import type { Doc } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";

type Ctx = QueryCtx | MutationCtx;

// I keep all the "who is calling?" checks in this one file. Every query and mutation
// goes through one of these helpers, so I never have to remember the rules in each place.

/**
 * I look the user up by the token Clerk signed, never by anything the browser sends.
 * It gives null when nobody is signed in or the account has not been saved yet.
 */
export async function getCurrentUser(ctx: Ctx): Promise<Doc<"users"> | null> {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) return null;
  return await ctx.db
    .query("users")
    .withIndex("by_token", (q) => q.eq("tokenIdentifier", identity.tokenIdentifier))
    .unique();
}

export async function requireUser(ctx: Ctx): Promise<Doc<"users">> {
  const user = await getCurrentUser(ctx);
  if (!user) throw new ConvexError("You need to sign in first.");
  return user;
}

// What each role is allowed to do beyond its own records. I wrote the rights out as a
// list so that a function asks "may this user do X?" and never "is this user an admin?".
// Adding a role later (a moderator, say) is then one new line here, not a hunt through
// every file. A normal user has none of these: they can only touch what they own.
const PERMISSIONS = {
  user: [],
  admin: ["admin.view", "listing.removeAny", "user.setTrusted"],
} as const satisfies Record<Doc<"users">["role"], readonly string[]>;

export type Permission = (typeof PERMISSIONS)["admin"][number];

export function can(user: Doc<"users"> | null, permission: Permission): boolean {
  if (!user) return false;
  return (PERMISSIONS[user.role] as readonly string[]).includes(permission);
}

/** I call this at the top of every admin mutation. Hiding a button is not security. */
export async function requirePermission(ctx: Ctx, permission: Permission): Promise<Doc<"users">> {
  const user = await requireUser(ctx);
  if (!can(user, permission)) throw new ConvexError("Only admins can do this.");
  return user;
}

/**
 * An email in ADMIN_EMAILS becomes an admin at sign-in, but only when Clerk says the
 * email is verified. Without that check somebody could sign up with an admin's email
 * address, never confirm it, and still be given the admin role.
 */
export function isConfiguredAdmin(email: string | undefined, emailVerified: boolean | undefined): boolean {
  if (!email || emailVerified !== true) return false;
  const admins = (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return admins.includes(email.toLowerCase());
}

/** I show first names only across the app, so a full name never reaches a stranger. */
export function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] || "there";
}
