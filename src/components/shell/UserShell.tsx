"use client";

import { SignOutButton, UserButton } from "@clerk/nextjs";
import { useQuery } from "convex/react";
import type { LucideIcon } from "lucide-react";
import { BadgeCheck, Bell, Inbox, LayoutDashboard, LogOut, Plus, Search, Send, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { api } from "@convex/_generated/api";
import { Logo } from "@/components/Logo";
import { useStoreUser } from "@/components/useStoreUser";

type DockItem = { href: string; label: string; icon: LucideIcon; exact?: boolean; badge?: boolean };

const LEFT: DockItem[] = [
  { href: "/app", label: "Home", icon: LayoutDashboard, exact: true },
  { href: "/app/browse", label: "Browse", icon: Search },
];
const RIGHT: DockItem[] = [
  { href: "/app/requests", label: "Requests", icon: Send },
  { href: "/app/incoming", label: "Incoming", icon: Inbox, badge: true },
];

function isActive(pathname: string, item: { href: string; exact?: boolean }) {
  return item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);
}

// The frame around the neighbour pages: a simple top bar and a dock of the main actions
// at the bottom, where a thumb can reach them on a phone.
export function UserShell({ children }: { children: ReactNode }) {
  useStoreUser();
  const pathname = usePathname();
  const me = useQuery(api.users.me);
  const incoming = useQuery(api.loans.incoming);
  const pending = incoming?.filter((l) => l.status === "pending").length ?? 0;

  const dockLink = (item: DockItem) => {
    const active = isActive(pathname, item);
    return (
      <Link
        key={item.href}
        href={item.href}
        aria-current={active ? "page" : undefined}
        className={`relative flex w-[68px] flex-col items-center gap-1 rounded-xl px-2 py-2 text-[11px] font-semibold transition-colors sm:w-20 ${
          active ? "bg-brand-50 text-brand" : "text-muted hover:bg-brand-50/70 hover:text-ink"
        }`}
      >
        <item.icon aria-hidden className="size-5" strokeWidth={active ? 2.25 : 1.9} />
        {item.label}
        {item.badge && pending > 0 && (
          <span className="absolute top-1 right-3 grid min-w-4 place-items-center rounded-full bg-accent px-1 text-[10px] leading-4 text-white sm:right-5">
            {pending}
          </span>
        )}
        {active && <span aria-hidden className="absolute -bottom-0.5 h-1 w-6 rounded-full bg-brand" />}
      </Link>
    );
  };
  const listActive = isActive(pathname, { href: "/app/listings" });

  return (
    <div className="min-h-screen bg-paper">
      <header className="sticky top-0 z-30 border-b border-line bg-paper">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link href="/app" aria-label="LendLoop home">
            <Logo />
          </Link>

          <div className="flex items-center gap-1.5 sm:gap-3">
            {me?.role === "admin" && (
              <Link
                href="/admin"
                className="hidden items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-xs font-semibold text-brand hover:border-brand/30 hover:bg-brand-50 sm:flex"
              >
                <ShieldCheck aria-hidden className="size-4" /> Admin panel
              </Link>
            )}
            <Link
              href="/app/incoming"
              className="relative grid size-9 place-items-center rounded-lg text-muted hover:bg-brand-50 hover:text-brand"
              aria-label={pending ? `${pending} requests waiting for you` : "Incoming requests"}
            >
              <Bell className="size-5" />
              {pending > 0 && (
                <span className="absolute top-1 right-1 grid size-4 place-items-center rounded-full bg-accent text-[10px] font-semibold text-white">{pending}</span>
              )}
            </Link>
            {me && (
              <div className="hidden text-right md:block">
                <div className="text-sm leading-tight font-semibold text-ink">{me.name}</div>
                <div className="flex items-center justify-end gap-1 text-[11px] text-muted">
                  {me.trustedLender ? (
                    <>
                      <BadgeCheck aria-hidden className="size-3 text-ok" /> Trusted lender
                    </>
                  ) : (
                    "Neighbour"
                  )}
                </div>
              </div>
            )}
            <UserButton />
            <SignOutButton redirectUrl="/">
              <button type="button" className="grid size-9 place-items-center rounded-lg text-muted hover:bg-danger-50 hover:text-danger" aria-label="Sign out" title="Sign out">
                <LogOut className="size-[18px]" />
              </button>
            </SignOutButton>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pt-6 pb-36 sm:px-6 lg:pt-8">{children}</main>

      <nav aria-label="Main" className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex justify-center px-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <div className="pointer-events-auto flex items-end gap-1 rounded-2xl border border-line bg-paper/95 px-2 py-1.5 shadow-[0_12px_40px_-12px_rgba(27,15,66,0.35)] backdrop-blur">
          {LEFT.map(dockLink)}
          <Link
            href="/app/listings"
            aria-current={listActive ? "page" : undefined}
            className="group mx-1 flex w-[76px] flex-col items-center gap-1 text-[11px] font-semibold text-brand"
          >
            <span
              className={`-mt-7 grid size-14 place-items-center rounded-2xl text-white shadow-lg ring-4 ring-paper transition-transform group-hover:-translate-y-0.5 ${
                listActive ? "bg-brand-900" : "bg-brand"
              }`}
            >
              <Plus aria-hidden className="size-6" strokeWidth={2.5} />
            </span>
            My tools
          </Link>
          {RIGHT.map(dockLink)}
        </div>
      </nav>
    </div>
  );
}
