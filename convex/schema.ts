import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import {
  auditAction,
  auditTarget,
  automationKind,
  automationStatus,
  category,
  condition,
  loanEvent,
  loanStatus,
  role,
} from "./lib/validators";

export default defineSchema({
  // I store as little about a person as I can: a name to show, an email for
  // notifications, and a role. Passwords never come here, Clerk keeps those.
  users: defineTable({
    tokenIdentifier: v.string(),
    name: v.string(),
    email: v.optional(v.string()),
    role,
    trustedLender: v.boolean(),
    // I record which admin gave the Trusted Lender badge and when, so it can be checked later.
    trustedGrantedBy: v.optional(v.id("users")),
    trustedGrantedAt: v.optional(v.number()),
  }).index("by_token", ["tokenIdentifier"]),

  tools: defineTable({
    ownerId: v.id("users"),
    name: v.string(),
    category,
    condition,
    description: v.string(),
    // Up to two photos, kept in Convex file storage. The browser gets signed URLs, not these ids.
    images: v.optional(v.array(v.id("_storage"))),
    status: v.union(v.literal("active"), v.literal("removed")),
    removedBy: v.optional(v.id("users")),
  })
    .index("by_status", ["status"])
    .index("by_status_category", ["status", "category"])
    .index("by_owner", ["ownerId"]),

  loans: defineTable({
    toolId: v.id("tools"),
    borrowerId: v.id("users"),
    lenderId: v.id("users"),
    // Dates are plain YYYY-MM-DD strings, and a loan includes both its first and last day.
    // Strings in this format sort correctly, which makes the overlap check simple.
    startDate: v.string(),
    endDate: v.string(),
    status: loanStatus,
    note: v.optional(v.string()),
    decidedAt: v.optional(v.number()),
    returnedAt: v.optional(v.number()),
    lastReminderAt: v.optional(v.number()),
    reminderCount: v.number(),
  })
    .index("by_tool_status", ["toolId", "status"])
    .index("by_borrower", ["borrowerId"])
    .index("by_lender", ["lenderId"])
    .index("by_status_end", ["status", "endDate"]),

  // My outbox. I write the event here in the same mutation that changes the loan, and a
  // scheduled action sends it to n8n afterwards with retries. This way a loan can never
  // change without its notification being queued, even if n8n is down at that moment.
  outbox: defineTable({
    idempotencyKey: v.string(),
    loanId: v.id("loans"),
    event: loanEvent,
    status: v.union(
      v.literal("pending"),
      v.literal("delivered"),
      v.literal("failed"),
      v.literal("skipped"),
    ),
    attempts: v.number(),
    lastError: v.optional(v.string()),
  })
    .index("by_key", ["idempotencyKey"])
    .index("by_loan", ["loanId"]),

  // n8n reports back here what it really did (email sent or failed). I show it on each loan.
  automationEvents: defineTable({
    idempotencyKey: v.string(),
    loanId: v.id("loans"),
    kind: automationKind,
    status: automationStatus,
    detail: v.optional(v.string()),
  })
    .index("by_key", ["idempotencyKey"])
    .index("by_loan", ["loanId"]),

  // The audit trail: who did what to which record. The app only ever adds rows here.
  // Summaries use first names only, never an email address.
  auditLogs: defineTable({
    actorId: v.optional(v.id("users")), // empty when the system did it, e.g. an ADMIN_EMAILS promotion
    action: auditAction,
    targetType: auditTarget,
    targetId: v.string(),
    summary: v.string(),
  }).index("by_action", ["action"]),

  // One counter per user and action for the rate limits (lib/rateLimit.ts).
  rateLimits: defineTable({
    key: v.string(),
    windowStart: v.number(),
    count: v.number(),
  }).index("by_key", ["key"]),

  // Which user claimed which uploaded file. One file can sit on one listing only
  // (lib/images.ts explains why).
  imageClaims: defineTable({
    storageId: v.id("_storage"),
    ownerId: v.id("users"),
  }).index("by_storage", ["storageId"]),

  // Failed n8n runs, sent in by the error workflow so admins can see them in the app.
  workflowErrors: defineTable({
    workflow: v.string(),
    node: v.optional(v.string()),
    message: v.string(),
    executionId: v.optional(v.string()),
  }),
});
