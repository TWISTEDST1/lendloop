# LendLoop

LendLoop is a tool lending board for a neighbourhood. People list the tools they hardly use, and neighbours ask to borrow them for some days. The owner approves or declines, and marks the tool as returned when it comes back. n8n sends the emails: one for every request and every answer, and a reminder each day for tools that are late.

I built it with Next.js 16, Clerk for sign-in, Convex for the database and server code, and n8n for the email workflows.

I take security very seriously, so I designed the app around one rule: **the browser is never trusted.** Every check that matters is done again on the server. The next section explains how.

## How I secured the system

### 1. Sign-in and accounts

- Clerk handles sign-in, so I never see or store a password.
- Convex checks the Clerk token on every call before my code runs.
- I find the user from the signed token only. The browser cannot tell the server "I am this user".
- The email address is taken from the token too, never from a form.

### 2. Who can do what

- A user can only create, edit and delete their own listings. Not even an admin can edit somebody else's listing. An admin can only take it down.
- A user can only act on their own loans. Approve, decline and "returned" check that the caller is the lender. Cancel checks that the caller is the borrower.
- When somebody tries to touch a loan that is not theirs, I answer "not found". I do not confirm that the loan exists.
- Rights are written as a list per role in `convex/lib/auth.ts`. A function asks "may this user do X?" (`requirePermission`), so every admin action is checked on the server. The admin pages are also hidden in the browser, but that is only for a tidy screen.
- Nobody can make themselves an admin. There is no button, form or public function for it. Signing in on the admin page gives no rights at all.
- A person becomes an admin when their email is in `ADMIN_EMAILS` **and Clerk says the email is verified**. Without the second check, somebody could sign up with an admin's email and get the role.
- Roles can also be changed from the command line. That function is internal, so no browser can call it, and it refuses to remove the last admin.

### 3. Private pages have three locks

1. `src/proxy.ts` sends signed-out visitors home before a private page loads.
2. The `/app` and `/admin` layouts check the session again on the server.
3. Every Convex function checks the caller itself. This is the real lock. The first two only make the app feel right.

### 4. I check everything a user sends

- Every Convex function has argument validators. Categories and conditions are fixed lists.
- Text is trimmed, has a length limit, and control characters are removed.
- Names are kept on one line. Tool names go into email subjects, and a line break there could be used to add fake email headers.
- Dates must be real days. The server checks the 30 day limit, the 180 day booking window and date clashes again, even though the calendar already blocks them.
- The emails are plain text, so nobody can put HTML or a hidden link inside one.

### 5. Photos

- Only JPEG, PNG and WebP, 5 MB each, two per tool. SVG is refused because it can carry a script.
- The server checks the type and size, and deletes a file that fails.
- After saving, I read the first bytes of every photo to confirm it is really an image (`convex/imageChecks.ts`). The type a browser sends can be faked.
- Each uploaded file can belong to one listing only. A user cannot attach or delete another person's photo.

### 6. No double lending

- Approving a loan checks for a clash again in the same transaction. Convex runs mutations one at a time, so two approvals for the same days cannot both pass.
- Other requests for those days are declined automatically, and those borrowers are told.
- A borrower with a late tool cannot be approved for another one until it is back.
- A request whose dates have passed cannot be approved.

### 7. Privacy and data minimisation

- Visitors who are not signed in see only a tool's name, category, cover photo and whether it is free today. The brief asks for name and category only. I added the cover photo and the "available" badge because they make the page useful, and neither says anything about the owner. If you prefer the strict list, it is one change in `listPublic` in `convex/tools.ts`.
- Neighbours see first names only. Emails are never sent to the browser, not even to admins.
- n8n receives only what an email needs: first names, the tool name, the dates and one email address.
- n8n does not save successful runs, and failed runs are deleted after 7 days.

### 8. The link between Convex and n8n

- Every request, in both directions, is signed with HMAC-SHA256 over the timestamp and the body.
- The signature is compared in constant time, and a request older than 5 minutes is refused, so a captured request cannot be replayed later.
- Each direction has its own secret. If one leaks, the other direction is still safe.
- An unsigned call gets a 401 and nothing more. Bodies over 32 KB are refused.
- Every event has a key, for example `loan.approved:<loanId>`. If the same report arrives twice, it is counted once, so nobody gets the same email twice.

### 9. Abuse limits and the audit trail

- Limits per user per hour: 10 new listings, 20 borrow requests, 30 photo uploads and 60 loan answers.
- Listings, loan answers, returns, badge changes and role changes are written to an audit log in the same transaction as the change. The app only adds to this log. It never edits or deletes it.

### 10. Secrets and headers

- No secret is in the code. Clerk keys stay in `.env.local` (ignored by git), Convex secrets are set with `npx convex env set`, and the mail login is an encrypted n8n credential.
- Every page is sent with security headers: no framing (stops clickjacking), `nosniff`, a strict referrer policy, camera, microphone and location switched off, and HSTS in production.
- Error messages shown to users are ones I wrote. Internal errors show a general message only.
- n8n listens on `127.0.0.1` only in the Docker setup.

### What is not done yet

I want to be honest about the limits:

- There is no full `script-src` Content Security Policy yet. Clerk needs a nonce per request for that, and I did not want a half-working policy that breaks sign-in.
- Uploaded photos are not scanned for harmful content, and location data inside photos is not removed.
- Two-step verification depends on how the Clerk application is set up. It is not forced by my code.

## How to open the admin panel

The admin team has its own sign-in page, away from the public homepage:

```
http://localhost:3000/admin/sign-in
```

Going to `/admin` while signed out also brings you here. The page is plain on purpose: nothing on it says it is for admins, it has no sign-up link, and search engines are told not to list it. Signing up on the public homepage only ever creates a normal user.

**To create the first admin (for example a demo admin for review):**

1. In the Clerk dashboard open **Users → Create user** and add the demo admin with an email and password of your choice. Keep the password out of the code and out of this file.
2. Tell Convex that this email is an admin:
   ```bash
   npx convex env set ADMIN_EMAILS demo-admin@example.com
   ```
3. Sign in at `/admin/sign-in` with that account. Because the email is in the list and Clerk has verified it, the account gets the admin role, and the promotion is written to the audit log.

**To give or remove the role later** (the name must match one user exactly):

```bash
npx convex run admin:setRole '{"name":"Ama Mensah","role":"admin"}'
npx convex run admin:setRole '{"name":"Ama Mensah","role":"user"}'
```

**Only an enrolled admin gets in.** If any other account signs in on this page, the panel never appears, not even the menu. The account is signed out at once and sent back to the sign-in page with this message: "We could not sign you in. This account cannot be used here. If you think this is a mistake, please contact support."

**Why the message does not say "email not found" or "not an admin".** I give one general message for every reason on purpose. A specific message would let a stranger try email addresses one by one and learn which ones are real and which ones belong to admins (this is called account enumeration). With one message they learn nothing. The real reason is still recorded where it is safe: the role check runs on the server, and the admin queries return no data to that account at any point.

**What an admin can do:** see all loans, listings, users, email activity and the audit log, remove any listing, and give or remove the Trusted Lender badge. An admin cannot approve or decline a loan for somebody else, cannot see emails or passwords, and cannot make another admin from the browser.

## Safety tips for users

Code cannot protect people when they meet, so the homepage and the dashboard show simple advice (`src/components/home/SafetyTips.tsx`): meet at a place you both know, do not go to an unknown place to collect a tool, go in daylight, never pay anybody, use a strong password, sign out on shared devices, and check your requests so nobody borrows in your name.

## Architecture

```
Browser (Next.js + Clerk)
   |  queries and mutations, with the Clerk token
   v
Convex   tools, loans, users, outbox, audit log
   |  1. the loan mutation saves the event in the outbox (same transaction)
   |  2. a scheduled action sends it to n8n, signed, and retries if it fails
   v
n8n "Loan notifications"       check signature -> send email -> report back   (POST /n8n/events)
n8n "Daily overdue reminders"  ask Convex who is late -> email -> report back (POST /n8n/overdue, /n8n/events)
n8n "Error handler"            report a failed run                            (POST /n8n/errors)
```

**Why I used an outbox.** The loan change and its notification are saved in one mutation, so one cannot happen without the other. If n8n is down, Convex tries again after 30 seconds, 1 minute, 2 minutes and 4 minutes, then marks the delivery as failed and shows that on the loan. If n8n is not set up at all, deliveries are marked as skipped and the app still works.

**Loan rules.** Dates include the first and the last day. A loan can start today at the earliest, last 30 days at most, and be booked up to 180 days ahead. You cannot borrow your own tool or keep two open requests for the same tool. A loan is overdue when it is approved, not returned, and its end date has passed (UTC).

## Where things are in the brief

| Requirement | Where |
| --- | --- |
| Public page with a read-only tool list and sign-in | `src/app/page.tsx`, `listPublic` in `convex/tools.ts` |
| List, edit and delete your own tools | `src/components/MyListings.tsx`, `tools.create`, `tools.update`, `tools.remove` |
| Request dates, approve, decline, mark returned | `ToolCard.tsx`, `LoanList.tsx`, `convex/loans.ts` |
| My tools, my requests, incoming requests, category filter | `src/app/(workspace)/app/` |
| Roles enforced in Convex | `convex/lib/auth.ts`, `convex/admin.ts` |
| n8n notifications on every loan event | `convex/notifications.ts`, `n8n/workflows/1-loan-notifications.json` |
| n8n daily overdue reminders with write-back | `convex/http.ts`, `convex/automation.ts`, `n8n/workflows/2-daily-overdue-reminders.json` |
| Signed payloads, retries, no duplicates, error workflow | `convex/lib/hmac.ts`, the three workflows |
| Bonus: email activity on each loan | `describeLoan` in `convex/loans.ts` |

## Running it locally

**Prerequisites:** Node 20+, a free [Clerk](https://clerk.com) account, and Docker (for n8n). Convex needs no account for local development.

### 1. Install

```bash
npm install
```

### 2. Clerk

1. Create an application in the Clerk dashboard (Email and Google sign-in work well).
2. Open **Integrations → Convex** and click **Activate**. Clerk then issues session tokens Convex accepts. Note the **Frontend API URL** it shows. The token must include the `email_verified` claim (Clerk's Convex template has it by default), because admins are only promoted with a verified email.
3. Copy the publishable and secret keys into `.env.local`:
   ```
   NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_…
   CLERK_SECRET_KEY=sk_test_…
   ```

### 3. Convex

```bash
npx convex dev            # first run: choose a cloud project, or run locally without an account
```

This writes `CONVEX_DEPLOYMENT` and `NEXT_PUBLIC_CONVEX_URL` to `.env.local` and keeps pushing functions as you edit. In another terminal:

```bash
npx convex env set CLERK_JWT_ISSUER_DOMAIN https://<your-app>.clerk.accounts.dev
npx convex env set ADMIN_EMAILS you@example.com
npm run seed              # optional: 3 demo neighbours and 6 tools
```

### 4. Next.js

```bash
npm run dev               # http://localhost:3000
```

The app works fully at this point. Without n8n, notifications show as skipped.

### 5. n8n

1. Generate two different secrets:
   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"   # run twice
   ```
2. Configure n8n:
   ```bash
   cp n8n/.env.example n8n/.env
   ```
   Fill in `N8N_ENCRYPTION_KEY`, the two secrets and `CONVEX_SITE_URL`:
   - With a local Convex backend, use `http://host.docker.internal:3211`.
   - With Convex cloud, use your `https://<deployment>.convex.site`.
3. Start it:
   ```bash
   docker compose up -d
   ```
   n8n: http://localhost:5678 · Mailpit: http://localhost:8025
4. In n8n, create an **SMTP credential** named `LendLoop SMTP`. For Mailpit: host `mailpit`, port `1025`, no SSL, no auth.
5. Import the three files in `n8n/workflows/` (**Workflows → Import from file**). In both main workflows:
   - open each **Send email / Send reminder** node and select the SMTP credential;
   - set **Settings → Error workflow** to *LendLoop - Error handler*.
6. Activate *Loan notifications* and *Daily overdue reminders*.
7. Point Convex at n8n:
   ```bash
   npx convex env set N8N_WEBHOOK_URL http://localhost:5678/webhook/lendloop/loan-event
   npx convex env set N8N_WEBHOOK_SECRET <same value as LENDLOOP_WEBHOOK_SECRET>
   npx convex env set N8N_CALLBACK_SECRET <same value as LENDLOOP_CALLBACK_SECRET>
   ```
   With Convex cloud, the webhook must be reachable from the internet. Use a tunnel, for example `cloudflared tunnel --url http://localhost:5678`, or n8n Cloud.

Now request a tool: the lender's email appears in Mailpit, and the loan card shows "Notification sent". To test reminders without waiting a day, open *Daily overdue reminders* in n8n and click **Execute workflow**. Running it twice sends no duplicates.

### Environment variables

| Where | Name | Purpose |
| --- | --- | --- |
| `.env.local` | `NEXT_PUBLIC_CONVEX_URL`, `CONVEX_DEPLOYMENT` | Written by `npx convex dev` |
| `.env.local` | `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY` | Clerk application keys |
| Convex | `CLERK_JWT_ISSUER_DOMAIN` | Clerk Frontend API URL; Convex validates JWTs against it |
| Convex | `ADMIN_EMAILS` | Comma-separated emails that become admins |
| Convex | `N8N_WEBHOOK_URL` | n8n production webhook for loan events |
| Convex | `N8N_WEBHOOK_SECRET` | Signs Convex → n8n requests |
| Convex | `N8N_CALLBACK_SECRET` | Verifies n8n → Convex requests |
| `n8n/.env` | `N8N_ENCRYPTION_KEY` | Encrypts n8n's stored credentials |
| `n8n/.env` | `CONVEX_SITE_URL` | Base URL of the Convex HTTP endpoints |
| `n8n/.env` | `LENDLOOP_WEBHOOK_SECRET` / `LENDLOOP_CALLBACK_SECRET` | Same values as the two Convex secrets |
| `n8n/.env` | `LENDLOOP_FROM_EMAIL` | Sender address |
| n8n credential | `LendLoop SMTP` | Mail server login, stored encrypted |

## Project structure

```
convex/
  schema.ts            tables and indexes
  lib/auth.ts          who is calling: getCurrentUser, requireUser, requireAdmin
  lib/hmac.ts          signing and checking requests
  lib/validators.ts    fixed lists, limits, text cleaning, date helpers
  lib/audit.ts         audit log entries
  lib/rateLimit.ts     limits per user
  lib/images.ts        photo checks and ownership
  imageChecks.ts       reads each photo's first bytes after upload
  users.ts tools.ts loans.ts admin.ts   the app's functions
  notifications.ts     outbox and signed delivery with retries
  automation.ts        overdue list, reports from n8n, error log
  http.ts              /n8n/overdue, /n8n/events, /n8n/errors
  seed.ts              demo data (command line only)
src/
  app/page.tsx                 public homepage
  app/(auth)/admin/sign-in/    the admin sign-in page
  app/(workspace)/app/         neighbour pages: overview, browse, my tools, requests, incoming
  app/(workspace)/admin/       admin pages: dashboard, loans, listings, users, automation, audit log
  components/                  cards, calendar, charts, page frames
  proxy.ts                     Clerk session and the early redirect
tests/e2e.mjs          end-to-end checks for the backend
n8n/workflows/         the three workflows to import
docker-compose.yml     n8n and Mailpit
```

## Testing

I tested the backend from end to end against a local Convex deployment, with test users for each role. All 56 checks pass. They cover:

- **Permissions:** owners cannot borrow their own tool, borrowers cannot approve, normal users cannot remove other people's listings, give badges or read admin data.
- **Admin promotion:** a verified admin email becomes admin, and the same email unverified does not.
- **Dates and clashes:** past or too long ranges are refused, clashing requests are declined automatically.
- **The n8n endpoints:** a wrong secret, a changed body or an old timestamp all get 401.
- **No duplicates:** a repeated report changes nothing, and the reminder list skips loans already reminded that day.
- **Limits and audit:** rate limits stop the action with a clear message, and audit entries are written.
- **Input cleaning:** a line break in a tool name is removed.
- **Public data:** the signed-out list shows no owner, condition or description.

To run them yourself against a **local** Convex deployment (the script creates and deletes test users, so do not point it at real data):

```bash
npx convex env set ADMIN_EMAILS admin@example.com
npx convex env set N8N_CALLBACK_SECRET test-callback-secret-123
npm run test:e2e
```

`npm run typecheck`, `npm run lint` and `npm run build` also pass. With more time I would move these checks into `convex-test` so they run in CI.

## What I would add for production

- Separate production deployments for Convex and Clerk, with different secrets per environment and a plan to rotate them.
- A full Content Security Policy with nonces.
- n8n in queue mode behind HTTPS with a pinned version, and the editor behind a VPN or SSO.
- A proper email provider with SPF, DKIM and DMARC, and an unsubscribe setting.
- A "report this listing" button, photo scanning and removal of location data from photos.
- Deleting a user's data when they delete their Clerk account.
- Alerts when deliveries fail or the daily reminder job does not run.
- Each user's time zone, so "due today" means their own day. Dates are UTC for now.

## Resources I used

- **Clerk documentation** for sign-in, the Convex integration and the session token.
- **Convex documentation** for the schema, auth, file storage, scheduled functions and HTTP actions.
- **Next.js 16 documentation** for the App Router, the proxy file and security headers.
- **n8n documentation** for webhooks, the Code node, error workflows and execution settings.
- **OWASP Cheat Sheet Series** as my checklist for input validation, access control and security headers.
- **Stack Overflow and GitHub issues** when I was debugging errors.
- **Lucide** for all the icons (`lucide-react`, ISC licence).
- **Tailwind CSS** for styling and **Geist** as the font.
- **Mailpit** as a local test inbox for the emails.
- **Unsplash** for two photos (credits below).

## Photo credits

- `public/landing/man-with-drill.webp`: photo by James Kovin on Unsplash.
- `public/landing/woman-gardening.webp`: photo from Unsplash (photo-1724556295090).

Both are used under the Unsplash License.
