import { httpRouter } from "convex/server";
import { internal } from "./_generated/api";
import { httpAction } from "./_generated/server";
import { verify } from "./lib/hmac";
import { parseDay, todayUtc } from "./lib/validators";

// These endpoints are for n8n only. They are on the public internet, so every request
// must carry a timestamp and an HMAC signature made with N8N_CALLBACK_SECRET. A call
// without a valid signature gets a plain 401 and nothing else.

const MAX_BODY_BYTES = 32 * 1024;

function json(status: number, data: unknown) {
  return new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } });
}

/**
 * Size first, then signature, then JSON. I check the signature against the raw text
 * exactly as it arrived, before parsing, so nothing unsigned is ever read as data.
 */
async function authenticate(req: Request): Promise<{ body: Record<string, unknown> } | Response> {
  if (Number(req.headers.get("Content-Length") ?? 0) > MAX_BODY_BYTES) return json(413, { error: "payload too large" });
  const raw = await req.text();
  if (raw.length > MAX_BODY_BYTES) return json(413, { error: "payload too large" });
  const check = await verify(
    process.env.N8N_CALLBACK_SECRET,
    req.headers.get("X-LendLoop-Timestamp"),
    req.headers.get("X-LendLoop-Signature"),
    raw,
  );
  if (!check.ok) {
    // The reason goes to my server log only. The caller is told nothing useful.
    console.warn(`Rejected n8n request: ${check.reason}`);
    return json(401, { error: "unauthorized" });
  }
  try {
    const body = raw ? JSON.parse(raw) : {};
    if (typeof body !== "object" || body === null || Array.isArray(body)) return json(400, { error: "expected an object" });
    return { body };
  } catch {
    return json(400, { error: "invalid JSON" });
  }
}

const http = httpRouter();

/** The daily reminder job asks here which loans are late. */
http.route({
  path: "/n8n/overdue",
  method: "POST",
  handler: httpAction(async (ctx, req) => {
    const auth = await authenticate(req);
    if (auth instanceof Response) return auth;
    const asOf = typeof auth.body.asOf === "string" ? auth.body.asOf : todayUtc();
    if (parseDay(asOf) === null) return json(400, { error: "asOf must be YYYY-MM-DD" });
    const loans = await ctx.runQuery(internal.automation.overdueLoans, { asOf });
    return json(200, { asOf, count: loans.length, loans });
  }),
});

/** n8n reports here whether an email was sent or failed. */
http.route({
  path: "/n8n/events",
  method: "POST",
  handler: httpAction(async (ctx, req) => {
    const auth = await authenticate(req);
    if (auth instanceof Response) return auth;
    const { idempotencyKey, loanId, kind, status, detail } = auth.body;
    if (
      typeof idempotencyKey !== "string" ||
      idempotencyKey.length > 200 ||
      typeof loanId !== "string" ||
      (kind !== "notification" && kind !== "overdue_reminder") ||
      (status !== "sent" && status !== "failed")
    ) {
      return json(400, { error: "idempotencyKey, loanId, kind and status are required" });
    }
    const result = await ctx.runMutation(internal.automation.recordEvent, {
      idempotencyKey,
      loanId,
      kind,
      status,
      detail: typeof detail === "string" ? detail : undefined,
    });
    return json(result.ok ? 200 : 404, result);
  }),
});

/** The n8n error workflow posts here, so admins can see a broken run inside the app. */
http.route({
  path: "/n8n/errors",
  method: "POST",
  handler: httpAction(async (ctx, req) => {
    const auth = await authenticate(req);
    if (auth instanceof Response) return auth;
    const { workflow, node, message, executionId } = auth.body;
    if (typeof workflow !== "string" || typeof message !== "string") {
      return json(400, { error: "workflow and message are required" });
    }
    await ctx.runMutation(internal.automation.recordWorkflowError, {
      workflow,
      message,
      node: typeof node === "string" ? node : undefined,
      executionId: typeof executionId === "string" || typeof executionId === "number" ? String(executionId) : undefined,
    });
    return json(200, { ok: true });
  }),
});

export default http;
