// End-to-end checks for the LendLoop backend.
//
// I run every rule through the real Convex functions with made-up users (Alice lends,
// Bob and Carol borrow, Ada is the admin), and I call the n8n endpoints with real
// signatures. It runs against a LOCAL Convex deployment only, because it creates and
// deletes test users. See "Testing" in the README for how to run it.
import { execFileSync } from "node:child_process";
import { createHmac } from "node:crypto";

// Where the local Convex HTTP actions listen, and the secret set with
// `npx convex env set N8N_CALLBACK_SECRET ...` on that local deployment.
const SITE = process.env.CONVEX_SITE_URL ?? "http://127.0.0.1:3211";
const SECRET = process.env.N8N_CALLBACK_SECRET ?? "test-callback-secret-123";
let failures = 0;

// On Windows the shell strips the quotes from JSON, so I pass it through bash in single quotes.
function q(obj) { return `'${JSON.stringify(obj)}'`; }
function run(fn, args = {}, identity) {
  const parts = ["npx convex run", fn, q(args)];
  if (identity) parts.push("--identity", q(identity));
  try {
    const out = execFileSync("bash", ["-c", parts.join(" ")], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
    return { ok: true, value: out.trim() ? JSON.parse(out) : null };
  } catch (e) {
    const msg = `${e.stderr ?? ""}
${e.stdout ?? ""}
${e.message}`;
    // The CLI prints a general "Server Error" line first. The message I wrote is on
    // the "Uncaught ConvexError:" line after it.
    const m = msg.match(/Uncaught (?:Convex)?Error: ([^\n]+)/) || msg.match(/ConvexError: ([^\n]+)/);
    return { ok: false, error: m ? m[1] : msg.slice(0, 400) };
  }
}
function check(label, cond, extra = "") {
  console.log(`${cond ? "PASS" : "FAIL"}  ${label}${extra ? "  -> " + extra : ""}`);
  if (!cond) failures++;
}

const alice = { subject: "alice", name: "Alice Lender", email: "alice@example.com", issuer: "https://placeholder.clerk.accounts.dev" };
const bob = { subject: "bob", name: "Bob Borrower", email: "bob@example.com", issuer: "https://placeholder.clerk.accounts.dev" };
const carol = { subject: "carol", name: "Carol Next", email: "carol@example.com", issuer: "https://placeholder.clerk.accounts.dev" };
const admin = { subject: "admin", name: "Ada Admin", email: "admin@example.com", emailVerified: true, issuer: "https://placeholder.clerk.accounts.dev" };

const day = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);

const fakeAdmin = { subject: "mallory", name: "Mallory Fake", email: "admin@example.com", issuer: "https://placeholder.clerk.accounts.dev" };
for (const who of [alice, bob, carol, admin, fakeAdmin]) run("users:store", {}, who);
check("unverified admin email does NOT become admin", run("users:me", {}, fakeAdmin).value?.role === "user");
const nl = run("tools:create", { name: "Saw" + String.fromCharCode(10) + "Bcc: x@y.z", category: "Hand tools", condition: "Good", description: "" }, fakeAdmin);
const nlName = run("tools:mine", {}, fakeAdmin).value?.[0]?.name;
check("line breaks are stripped from tool names", nl.ok && nlName === "Saw Bcc: x@y.z", nlName);
run("tools:remove", { toolId: nl.value }, fakeAdmin);
const meAdmin = run("users:me", {}, admin);
check("ADMIN_EMAILS user becomes admin", meAdmin.value?.role === "admin", JSON.stringify(meAdmin.value));
check("regular user is not admin", run("users:me", {}, bob).value?.role === "user");

const created = run("tools:create", { name: "Cordless drill", category: "Power tools", condition: "Good", description: "18V, two batteries" }, alice);
check("Alice lists a tool", created.ok, created.error);
const toolId = created.value;

const edit = { toolId, name: "Cordless drill", category: "Power tools", condition: "Like new", description: "18V, two batteries and a case" };
check("owner edits own listing", run("tools:update", edit, alice).ok);
check("another user cannot edit it", !run("tools:update", edit, bob).ok);
check("an admin cannot edit it either", !run("tools:update", edit, admin).ok);

const pub = run("tools:listPublic", {});
check("public list hides owner, condition and description", pub.ok && pub.value.some((t) => t._id === toolId) &&
  pub.value.every((t) => Object.keys(t).sort().join() === "_id,available,category,image,name"), JSON.stringify(pub.value?.[0]));
const stats = run("tools:publicStats", {});
check("public stats are counts only", stats.ok && Object.keys(stats.value).sort().join() === "categories,loans,neighbours,tools", JSON.stringify(stats.value));

const filtered = run("tools:browse", { category: "Garden" }, bob);
check("category filter excludes other categories", filtered.ok && !filtered.value.some((t) => t._id === toolId));

const anon = run("tools:create", { name: "x", category: "Other", condition: "Good", description: "" });
check("signed-out user cannot list a tool", !anon.ok, anon.error);

const own = run("loans:request", { toolId, startDate: day(1), endDate: day(3) }, alice);
check("owner cannot borrow own tool", !own.ok, own.error);

const past = run("loans:request", { toolId, startDate: day(-2), endDate: day(1) }, bob);
check("start date in the past is rejected", !past.ok, past.error);

const tooLong = run("loans:request", { toolId, startDate: day(1), endDate: day(40) }, bob);
check("loan longer than 30 days is rejected", !tooLong.ok, tooLong.error);

const req = run("loans:request", { toolId, startDate: day(1), endDate: day(3), note: "For shelves" }, bob);
check("Bob requests the drill", req.ok, req.error);
const loanId = req.value;

const dup = run("loans:request", { toolId, startDate: day(5), endDate: day(6) }, bob);
check("second pending request for same tool is rejected", !dup.ok, dup.error);

const carolReq = run("loans:request", { toolId, startDate: day(2), endDate: day(4) }, carol);
check("Carol requests overlapping dates (pending is allowed)", carolReq.ok, carolReq.error);

const bobApprove = run("loans:approve", { loanId }, bob);
check("borrower cannot approve", !bobApprove.ok, bobApprove.error);

const approve = run("loans:approve", { loanId }, alice);
check("lender approves", approve.ok, approve.error);

const carolLoans = run("loans:myRequests", {}, carol);
check("overlapping pending request is auto-declined", carolLoans.value?.[0]?.status === "declined", carolLoans.value?.[0]?.status);

const carolAgain = run("loans:request", { toolId, startDate: day(3), endDate: day(4) }, carol);
check("new request overlapping an approved loan is rejected", !carolAgain.ok, carolAgain.error);

const notAdmin = run("admin:setTrustedLender", { userId: meAdmin.value?._id, trusted: true }, bob);
check("non-admin cannot mark Trusted Lender", !notAdmin.ok, notAdmin.error);
const aliceMe = run("users:me", {}, alice).value;
const trust = run("admin:setTrustedLender", { userId: aliceMe._id, trusted: true }, admin);
check("admin marks Alice as Trusted Lender", trust.ok, trust.error);
const browse = run("tools:browse", {}, bob);
check("Trusted Lender badge shows on her tool", browse.value?.find((t) => t._id === toolId)?.ownerTrusted === true);

const adminLoans = run("admin:allLoans", {}, bob);
check("non-admin gets nothing from admin:allLoans", adminLoans.ok && adminLoans.value.length === 0);
check("admin sees all loans", (run("admin:allLoans", {}, admin).value?.length ?? 0) >= 2);

// The endpoints n8n calls. Each request is signed the same way n8n signs it.
async function post(path, payload, { secret = SECRET, ts = Math.floor(Date.now() / 1000), tamper = false } = {}) {
  const body = JSON.stringify(payload);
  const sig = createHmac("sha256", secret).update(`${ts}.${body}`).digest("hex");
  const res = await fetch(SITE + path, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-LendLoop-Timestamp": String(ts), "X-LendLoop-Signature": `sha256=${sig}` },
    body: tamper ? body.replace("}", ',"x":1}') : body,
  });
  return { status: res.status, json: await res.json().catch(() => null) };
}

const asOf = day(10); // the approved loan ends at day(3), so it is overdue on day(10)
const overdue = await post("/n8n/overdue", { asOf });
const item = overdue.json?.loans?.find((l) => l.loanId === loanId);
check("overdue endpoint lists the late loan", overdue.status === 200 && !!item, JSON.stringify(overdue.json)?.slice(0, 200));
check("overdue item is minimal (first name + email only)", item && Object.keys(item.borrower).sort().join() === "email,firstName" && item.daysOverdue === 7);

check("bad signature is rejected", (await post("/n8n/overdue", { asOf }, { secret: "wrong" })).status === 401);
check("tampered body is rejected", (await post("/n8n/overdue", { asOf }, { tamper: true })).status === 401);
check("stale timestamp is rejected", (await post("/n8n/overdue", { asOf }, { ts: Math.floor(Date.now() / 1000) - 3600 })).status === 401);

const wb = { idempotencyKey: item.idempotencyKey, loanId, kind: "overdue_reminder", status: "sent", detail: "Reminder sent (7 days overdue)" };
const first = await post("/n8n/events", wb);
check("reminder write-back recorded", first.status === 200 && first.json?.duplicate === false, JSON.stringify(first.json));
const second = await post("/n8n/events", wb);
check("same write-back again is a no-op (idempotent)", second.status === 200 && second.json?.duplicate === true);

const again = await post("/n8n/overdue", { asOf });
check("reminded loan is not returned again for the same day", !again.json?.loans?.some((l) => l.loanId === loanId));

const bobView = run("loans:myRequests", {}, bob).value?.find((l) => l._id === loanId);
check("loan shows reminder activity and count", bobView?.activity?.[0]?.kind === "overdue_reminder" && bobView?.reminderCount === 1,
  JSON.stringify(bobView?.activity));

check("unknown loan write-back gets 404", (await post("/n8n/events", { ...wb, idempotencyKey: "x", loanId: "nope" })).status === 404);
check("error report accepted", (await post("/n8n/errors", { workflow: "LendLoop - test", node: "Send email", message: "SMTP timeout", executionId: "42" })).status === 200);
check("admin sees workflow error", run("admin:workflowErrors", {}, admin).value?.[0]?.message === "SMTP timeout");

// Input checks, the audit log, badge records, the overdue block and rate limits.
const short = run("tools:create", { name: "ab", category: "Other", condition: "Good", description: "" }, alice);
check("listing name under 3 characters is rejected with a clear message", !short.ok && /at least 3/.test(short.error), short.error);

const adminUsers = run("admin:users", {}, admin).value ?? [];
const aliceRow = adminUsers.find((u) => u._id === aliceMe._id);
check("Trusted Lender grant records who and when", aliceRow?.trustedGrantedBy === "Ada" && typeof aliceRow?.trustedGrantedAt === "number", JSON.stringify(aliceRow));
check("admin user list has no emails", adminUsers.every((u) => !("email" in u)));

const audit = run("admin:auditLog", {}, admin).value ?? [];
check("audit log records listing, approval and trust grant",
  ["tool.created", "loan.approved", "loan.declined", "user.trusted_granted"].every((a) => audit.some((e) => e.action === a)),
  audit.map((e) => e.action).join(","));
check("audit entry names the actor", audit.find((e) => e.action === "user.trusted_granted")?.actor === "Ada");
check("non-admin gets nothing from admin:auditLog", (run("admin:auditLog", {}, bob).value ?? [1]).length === 0);
check("admin overview works for admins only", run("admin:overview", {}, admin).value?.users >= 4 && run("admin:overview", {}, bob).value === null);

const ladder = run("tools:create", { name: "Step ladder", category: "Ladders & access", condition: "Good", description: "" }, alice).value;
const ladderReq = run("loans:request", { toolId: ladder, startDate: day(1), endDate: day(2) }, bob);
check("Bob requests a second tool", ladderReq.ok, ladderReq.error);
run("seed:shiftLoan", { loanId, days: -6 }); // drill loan now ended 3 days ago
const flagged = run("loans:incoming", {}, alice).value?.find((l) => l._id === ladderReq.value);
check("lender sees the borrower has an overdue loan", flagged?.borrowerHasOverdue === true);
const blocked = run("loans:approve", { loanId: ladderReq.value }, alice);
check("approval is blocked while the borrower has an overdue loan", !blocked.ok && /overdue/.test(blocked.error), blocked.error);

const ret = run("loans:markReturned", { loanId }, alice);
check("lender marks returned", ret.ok, ret.error);
const removed = run("tools:remove", { toolId }, bob);
check("non-owner non-admin cannot remove listing", !removed.ok, removed.error);
const adminRemove = run("tools:remove", { toolId }, admin);
check("admin removes any listing", adminRemove.ok, adminRemove.error);
check("removed tool disappears from public list", !run("tools:listPublic", {}).value?.some((t) => t._id === toolId));
const unblocked = run("loans:approve", { loanId: ladderReq.value }, alice);
check("approval works once the overdue tool is returned", unblocked.ok, unblocked.error);

let limited = null;
for (let i = 1; i <= 11; i++) {
  const r = run("tools:create", { name: `Spare tool ${i}`, category: "Other", condition: "Fair", description: "" }, carol);
  if (!r.ok) { limited = { i, error: r.error }; break; }
}
check("11th listing within an hour hits the rate limit", limited?.i === 11 && /10 listings an hour/.test(limited.error), JSON.stringify(limited));

const purge = run("seed:purgeIssuer", { issuer: "https://placeholder.clerk.accounts.dev" });
check("test users cleaned up", purge.ok, purge.error ?? purge.value);

console.log(failures === 0 ? "\nALL PASSED" : `\n${failures} FAILED`);
process.exit(failures ? 1 : 0);
