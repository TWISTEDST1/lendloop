"use client";

import { useQuery } from "convex/react";
import type { LucideIcon } from "lucide-react";
import { ArrowRight, BadgeCheck, Handshake, Inbox, Package, Plus, Search, Send, ShieldCheck, TriangleExclamationPoint, Undo2 } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { api } from "@convex/_generated/api";
import { LoanCard } from "@/components/LoanList";
import { SafetyTips } from "@/components/home/SafetyTips";
import { LogoMark } from "@/components/Logo";
import { ToolCard } from "@/components/ToolCard";
import { Empty, Loading, Panel } from "@/components/ui";
import { firstNameOf } from "@/lib/format";

export default function Overview() {
  const me = useQuery(api.users.me);
  const mine = useQuery(api.tools.mine);
  const myRequests = useQuery(api.loans.myRequests);
  const incoming = useQuery(api.loans.incoming);
  const fresh = useQuery(api.tools.browse, {});

  if (!me || mine === undefined || myRequests === undefined || incoming === undefined) {
    return <Loading label="Setting up your account…" />;
  }

  const waiting = incoming.filter((l) => l.status === "pending");
  const lentOut = incoming.filter((l) => l.status === "approved");
  const borrowing = myRequests.filter((l) => l.status === "approved");
  const myPending = myRequests.filter((l) => l.status === "pending");
  const overdue = [...borrowing, ...lentOut].filter((l) => l.overdue);
  const neighboursTools = (fresh ?? []).filter((t) => !t.isMine).slice(0, 3);
  const today = new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Welcome */}
      <section className="relative overflow-hidden rounded-3xl bg-brand text-white shadow-[0_24px_50px_-28px_rgba(16,18,63,0.75)]">
        <LogoMark variant="onDark" className="pointer-events-none absolute -right-16 -bottom-14 h-64 w-auto opacity-[0.06]" />
        <div className="relative grid items-center gap-7 px-6 py-8 text-center sm:px-10 sm:py-10 lg:grid-cols-[1.25fr_1fr] lg:text-left">
          <div>
            <p className="text-sm font-medium text-white/60">{today}</p>
            <h1 className="mt-1.5 text-[30px] leading-[1.1] font-extrabold tracking-tight sm:text-[38px]">
              Welcome back, {firstNameOf(me.name)}
            </h1>
            <p className="mx-auto mt-2 max-w-md text-[15px] text-white/75 lg:mx-0">
              {waiting.length > 0
                ? `${waiting.length} neighbour${waiting.length === 1 ? " is" : "s are"} waiting for your answer.`
                : "You're all caught up. Share a tool or find one you need."}
            </p>
            <div className="mx-auto mt-6 grid max-w-sm grid-cols-2 gap-3 lg:mx-0">
              <Link
                href="/app/listings"
                className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-white text-[15px] font-bold text-brand shadow-sm transition hover:bg-brand-50"
              >
                <Plus aria-hidden className="size-4" /> List a tool
              </Link>
              <Link
                href="/app/browse"
                className="inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-white/30 text-[15px] font-bold text-white transition hover:bg-white/10"
              >
                <Search aria-hidden className="size-4" /> Browse
              </Link>
            </div>
          </div>

          <dl className="grid grid-cols-3 divide-x divide-white/15 rounded-2xl bg-white/[0.07] py-5 ring-1 ring-white/15">
            <HeroStat label="Listed" value={mine.length} />
            <HeroStat label="Lent out" value={lentOut.length} />
            <HeroStat label="Borrowing" value={borrowing.length} />
          </dl>
        </div>

        {overdue.length > 0 && (
          <div role="alert" className="relative mx-6 mb-6 flex items-start justify-center gap-3 rounded-xl bg-white px-4 py-3 text-left text-sm text-danger sm:mx-10">
            <TriangleExclamationPoint aria-hidden className="mt-0.5 size-5 shrink-0" />
            <p>
              <span className="font-semibold">
                {overdue.length} loan{overdue.length === 1 ? " is" : "s are"} overdue.
              </span>{" "}
              <span className="text-ink">Borrowers with an overdue tool can&apos;t be approved for new loans until it&apos;s back.</span>
            </p>
          </div>
        )}
      </section>

      {/* Shortcuts, each with its own live count */}
      <nav aria-label="Shortcuts" className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <ActionTile href="/app/listings" icon={Package} title="My tools" detail={`${mine.length} listed`} />
        <ActionTile
          href="/app/incoming"
          icon={Inbox}
          title="Requests to answer"
          detail={waiting.length ? `${waiting.length} waiting` : "None waiting"}
          alert={waiting.length > 0}
        />
        <ActionTile href="/app/requests" icon={Send} title="My requests" detail={`${myPending.length} pending`} />
        <ActionTile href="/app/browse" icon={Search} title="Find a tool" detail="Browse your street" />
      </nav>

      {/* What needs my answer, next to what I am borrowing */}
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Panel title="Needs your answer" icon={Inbox} actions={<PanelLink href="/app/incoming">All incoming</PanelLink>}>
          {waiting.length === 0 ? (
            <Empty>No requests waiting. New ones will show up here.</Empty>
          ) : (
            <ul className="space-y-3">
              {waiting.slice(0, 3).map((l) => (
                <li key={l._id}>
                  <LoanCard loan={l} view="lender" />
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Your borrowing" icon={Send} actions={<PanelLink href="/app/requests">All requests</PanelLink>}>
          {borrowing.length + myPending.length === 0 ? (
            <Empty icon={Search}>You&apos;re not borrowing anything right now.</Empty>
          ) : (
            <ul className="space-y-3">
              {[...borrowing, ...myPending].slice(0, 3).map((l) => (
                <li key={l._id}>
                  <LoanCard loan={l} view="borrower" />
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      {/* Standing */}
      <section className="rounded-3xl border border-line bg-paper px-6 py-7 text-center shadow-[0_1px_2px_rgba(16,18,63,0.05)] sm:px-10">
        <span
          className={`mx-auto grid size-14 place-items-center rounded-2xl ${me.trustedLender ? "bg-ok-50 text-ok" : "bg-brand-50 text-brand"}`}
        >
          {me.trustedLender ? <BadgeCheck aria-hidden className="size-7" /> : <ShieldCheck aria-hidden className="size-7" />}
        </span>
        <h2 className="mt-3 text-lg font-extrabold text-brand-900">{me.trustedLender ? "You're a Trusted Lender" : "Your standing"}</h2>
        <p className="mx-auto mt-1 max-w-lg text-sm text-muted">
          {me.trustedLender
            ? "Neighbours see the badge on every tool you list."
            : "Lend a few tools and get them back on time. Admins can then give you the Trusted Lender badge."}
        </p>
        <dl className="mx-auto mt-5 grid max-w-md grid-cols-2 gap-3">
          <StandingStat icon={Handshake} label="Lent and returned" value={incoming.filter((l) => l.status === "returned").length} />
          <StandingStat icon={Undo2} label="Borrowed and returned" value={myRequests.filter((l) => l.status === "returned").length} />
        </dl>
      </section>

      <section aria-labelledby="stay-safe">
        <div className="mb-5 text-center">
          <h2 id="stay-safe" className="text-xl font-extrabold text-brand-900">Stay safe</h2>
          <p className="mt-1 text-sm text-muted">A few habits that keep you and your account safe.</p>
        </div>
        <SafetyTips compact />
      </section>

      {neighboursTools.length > 0 && (
        <section>
          <div className="mb-5 text-center">
            <h2 className="text-xl font-extrabold text-brand-900">New on your street</h2>
            <p className="mt-1 text-sm text-muted">The latest tools your neighbours are happy to lend.</p>
          </div>
          <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {neighboursTools.map((t) => (
              <li key={t._id} className="flex">
                <ToolCard tool={t} />
              </li>
            ))}
          </ul>
          <div className="mt-6 text-center">
            <Link
              href="/app/browse"
              className="inline-flex h-11 items-center gap-2 rounded-xl border-2 border-brand px-6 text-sm font-bold text-brand transition hover:bg-brand hover:text-white"
            >
              Browse everything <ArrowRight aria-hidden className="size-4" />
            </Link>
          </div>
        </section>
      )}
    </div>
  );
}

function HeroStat({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex flex-col-reverse px-2 text-center">
      <dt className="mt-1.5 text-xs font-medium text-white/65">{label}</dt>
      <dd className="text-[28px] leading-none font-extrabold tabular-nums">{value}</dd>
    </div>
  );
}

function ActionTile({ href, icon: Icon, title, detail, alert = false }: { href: string; icon: LucideIcon; title: string; detail: string; alert?: boolean }) {
  return (
    <Link
      href={href}
      className="group relative flex flex-col items-center justify-center gap-2.5 rounded-2xl border border-line bg-paper px-3 py-5 text-center shadow-[0_1px_2px_rgba(16,18,63,0.05)] transition hover:-translate-y-0.5 hover:border-brand/30 hover:shadow-md"
    >
      {alert && <span aria-hidden className="absolute top-3 right-3 size-2.5 rounded-full bg-warn ring-4 ring-warn/20" />}
      <span className="grid size-12 place-items-center rounded-2xl bg-brand-50 text-brand transition group-hover:bg-brand group-hover:text-white">
        <Icon aria-hidden className="size-[22px]" />
      </span>
      <span>
        <span className="block text-sm font-bold text-ink">{title}</span>
        <span className={`block text-xs ${alert ? "font-semibold text-warn-800" : "text-muted"}`}>{detail}</span>
      </span>
    </Link>
  );
}

function StandingStat({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value: number }) {
  return (
    <div className="flex flex-col items-center rounded-2xl bg-canvas px-3 py-4">
      <Icon aria-hidden className="order-1 size-5 text-brand" />
      <dt className="order-3 text-xs text-muted">{label}</dt>
      <dd className="order-2 mt-1 text-2xl font-extrabold text-brand-900 tabular-nums">{value}</dd>
    </div>
  );
}

function PanelLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="flex items-center gap-1 text-xs font-semibold text-brand hover:underline">
      {children} <ArrowRight aria-hidden className="size-3.5" />
    </Link>
  );
}
