// Convex and n8n talk to each other over plain HTTP, so I sign every request with
// HMAC-SHA256 and a shared secret. I sign `${timestamp}.${rawBody}` (the way Stripe does
// it) so that a request somebody captured cannot be sent again after five minutes.

const encoder = new TextEncoder();
export const MAX_SKEW_SECONDS = 300;

async function hmacHex(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, encoder.encode(message));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function sign(secret: string, timestamp: number, body: string): Promise<string> {
  return hmacHex(secret, `${timestamp}.${body}`);
}

// I compare every character even after a mismatch. A normal === stops early, and that
// small time difference can leak how much of a guessed signature was right.
function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export type VerifyResult = { ok: true } | { ok: false; reason: string };

/** I give a reason for each failure so the server log shows why a call was refused. */
export async function verify(
  secret: string | undefined,
  timestampHeader: string | null,
  signatureHeader: string | null,
  body: string,
  nowSeconds = Math.floor(Date.now() / 1000),
): Promise<VerifyResult> {
  if (!secret) return { ok: false, reason: "server secret not configured" };
  if (!timestampHeader || !signatureHeader) return { ok: false, reason: "missing signature headers" };
  const timestamp = Number(timestampHeader);
  if (!Number.isInteger(timestamp)) return { ok: false, reason: "bad timestamp" };
  if (Math.abs(nowSeconds - timestamp) > MAX_SKEW_SECONDS) return { ok: false, reason: "timestamp outside window" };
  const expected = await sign(secret, timestamp, body);
  const given = signatureHeader.replace(/^sha256=/, "");
  return timingSafeEqual(expected, given) ? { ok: true } : { ok: false, reason: "signature mismatch" };
}
