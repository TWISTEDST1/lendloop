import { v } from "convex/values";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { internalAction, internalMutation, internalQuery, type MutationCtx } from "./_generated/server";
import { firstName } from "./lib/auth";
import { sign } from "./lib/hmac";
import type { Infer } from "convex/values";
import { loanEvent } from "./lib/validators";

type LoanEvent = Infer<typeof loanEvent>;

const MAX_ATTEMPTS = 5;
const BASE_DELAY_MS = 30_000; // I wait 30s, then 1m, 2m and 4m between tries
const REQUEST_TIMEOUT_MS = 10_000;

/**
 * Queues a loan event for n8n. I call this inside the mutation that changes the loan,
 * so the change and its notification are saved together or not at all. The key is the
 * event plus the loan id, which stops the same email from going out twice.
 */
export async function enqueueLoanEvent(ctx: MutationCtx, loanId: Id<"loans">, event: LoanEvent) {
  const idempotencyKey = `${event}:${loanId}`;
  const existing = await ctx.db
    .query("outbox")
    .withIndex("by_key", (q) => q.eq("idempotencyKey", idempotencyKey))
    .unique();
  if (existing) return;
  const outboxId = await ctx.db.insert("outbox", {
    idempotencyKey,
    loanId,
    event,
    status: "pending",
    attempts: 0,
  });
  await ctx.scheduler.runAfter(0, internal.notifications.deliver, { outboxId });
}

/**
 * The message n8n receives. I send only what the email needs: first names, the tool,
 * the dates and one email address. The note and everything else stays in Convex.
 */
export const payloadFor = internalQuery({
  args: { outboxId: v.id("outbox") },
  handler: async (ctx, { outboxId }) => {
    const entry = await ctx.db.get(outboxId);
    if (!entry || entry.status !== "pending") return null;
    const loan = await ctx.db.get(entry.loanId);
    if (!loan) return null;
    const [tool, borrower, lender] = await Promise.all([
      ctx.db.get(loan.toolId),
      ctx.db.get(loan.borrowerId),
      ctx.db.get(loan.lenderId),
    ]);
    // The lender hears about new requests and cancellations. The borrower hears
    // about the answer and the return.
    const toLender = entry.event === "loan.requested" || entry.event === "loan.cancelled";
    const recipient = toLender ? lender : borrower;
    const counterpart = toLender ? borrower : lender;
    return {
      id: entry.idempotencyKey,
      event: entry.event,
      occurredAt: new Date(entry._creationTime).toISOString(),
      loan: { id: loan._id, status: loan.status, startDate: loan.startDate, endDate: loan.endDate },
      tool: { name: tool?.name ?? "a tool" },
      recipient: { firstName: recipient ? firstName(recipient.name) : "there", email: recipient?.email ?? null },
      counterpart: { firstName: counterpart ? firstName(counterpart.name) : "A neighbour" },
    };
  },
});

/** Saves how a delivery went, and books the next try if it failed. I stop after 5. */
export const markResult = internalMutation({
  args: {
    outboxId: v.id("outbox"),
    outcome: v.union(v.literal("delivered"), v.literal("retry"), v.literal("skipped")),
    error: v.optional(v.string()),
  },
  handler: async (ctx, { outboxId, outcome, error }) => {
    const entry = await ctx.db.get(outboxId);
    if (!entry || entry.status !== "pending") return;
    const attempts = entry.attempts + 1;
    if (outcome === "delivered" || outcome === "skipped") {
      await ctx.db.patch(outboxId, { status: outcome, attempts, lastError: error });
      return;
    }
    if (attempts >= MAX_ATTEMPTS) {
      await ctx.db.patch(outboxId, { status: "failed", attempts, lastError: error });
      return;
    }
    await ctx.db.patch(outboxId, { attempts, lastError: error });
    await ctx.scheduler.runAfter(BASE_DELAY_MS * 2 ** (attempts - 1), internal.notifications.deliver, { outboxId });
  },
});

/**
 * Sends one queued event to n8n, signed so n8n can prove it came from here. I give the
 * call 10 seconds at most, so a slow n8n cannot hold things up.
 */
export const deliver = internalAction({
  args: { outboxId: v.id("outbox") },
  handler: async (ctx, { outboxId }) => {
    const payload = await ctx.runQuery(internal.notifications.payloadFor, { outboxId });
    if (!payload) return;

    const url = process.env.N8N_WEBHOOK_URL;
    const secret = process.env.N8N_WEBHOOK_SECRET;
    if (!url || !secret) {
      await ctx.runMutation(internal.notifications.markResult, {
        outboxId,
        outcome: "skipped",
        error: "N8N_WEBHOOK_URL or N8N_WEBHOOK_SECRET is not set",
      });
      return;
    }

    const body = JSON.stringify(payload);
    const timestamp = Math.floor(Date.now() / 1000);
    const signature = await sign(secret, timestamp, body);
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-LendLoop-Timestamp": String(timestamp),
          "X-LendLoop-Signature": `sha256=${signature}`,
          "Idempotency-Key": payload.id,
        },
        body,
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
      if (res.ok) {
        await ctx.runMutation(internal.notifications.markResult, { outboxId, outcome: "delivered" });
      } else {
        await ctx.runMutation(internal.notifications.markResult, {
          outboxId,
          outcome: "retry",
          error: `n8n answered HTTP ${res.status}`,
        });
      }
    } catch (err) {
      await ctx.runMutation(internal.notifications.markResult, {
        outboxId,
        outcome: "retry",
        error: err instanceof Error ? err.message.slice(0, 200) : "network error",
      });
    }
  },
});
