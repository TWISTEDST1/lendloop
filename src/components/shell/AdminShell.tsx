"use client";

import { SignOutButton, UserButton } from "@clerk/nextjs";
import { useQuery } from "convex/react";
import type { LucideIcon } from "lucide-react";
import {
  ArrowLeftRight,
  Boxes,
  Gauge,
  Handshake,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  ScrollText,
  Users,
  Workflow,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useSyncExternalStore, type ReactNode } from "react";
import { api } from "@convex/_generated/api";
import { LogoMark } from "@/components/Logo";
import { useStoreUser } from "@/components/useStoreUser";

type NavItem = { href: string; label: string; icon: LucideIcon; subtitle: string; exact?: boolean };

const NAV: { section: string; items: NavItem[] }[] = [
  {
    section: "Overview",
    items: [{ href: "/admin", label: "Dashboard", icon: Gauge, exact: true, subtitle: "Community, automation and security health" }],
  },
  {
    section: "Moderation",
    items: [
      { href: "/admin/loans", label: "All loans", icon: Handshake, subtitle: "Every loan across the neighbourhood" },
      { href: "/admin/listings", label: "Listings", icon: Boxes, subtitle: "Moderate active listings" },
      { href: "/admin/users", label: "Users & trust", icon: Users, subtitle: "Roles and Trusted Lender badges" },
    ],
  },
  {
    section: "Operations & security",
    items: [
      { href: "/admin/automation", label: "Automation", icon: Workflow, subtitle: "n8n deliveries, write-backs and errors" },
      { href: "/admin/audit", label: "Audit log", icon: ScrollText, subtitle: "Who did what, and when" },
    ],
  },
];

// I remember in localStorage whether the sidebar is open, and read it in a way that
// does not make the server and the browser disagree on the first paint.
const PREF_KEY = "lendloop.admin.sidebar.collapsed";
const listeners = new Set<() => void>();
const collapsedStore = {
  subscribe(fn: () => void) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },
  get: () => localStorage.getItem(PREF_KEY) === "1",
  set(value: boolean) {
    localStorage.setItem(PREF_KEY, value ? "1" : "0");
    listeners.forEach((fn) => fn());
  },
};

function isActive(pathname: string, item: NavItem) {
  return item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);
}

// The admin frame: a dark sidebar that folds down to icons, and a white top bar.
export function AdminShell({ children }: { children: ReactNode }) {
  useStoreUser();
  const pathname = usePathname();
  const me = useQuery(api.users.me);
  const collapsed = useSyncExternalStore(collapsedStore.subscribe, collapsedStore.get, () => false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const current = NAV.flatMap((s) => s.items).find((i) => isActive(pathname, i));

  return (
    <div className="theme-admin min-h-screen bg-canvas text-ink">
      {mobileOpen && (
        <button type="button" aria-label="Close menu" className="fixed inset-0 z-30 bg-brand-900/50 lg:hidden" onClick={() => setMobileOpen(false)} />
      )}

      <aside
        aria-label="Admin navigation"
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col bg-brand-900 text-white transition-[width,transform] duration-200 ${
          mobileOpen ? "translate-x-0 shadow-2xl" : "-translate-x-full"
        } lg:translate-x-0 lg:shadow-none ${collapsed ? "lg:w-16" : "lg:w-64"}`}
      >
        <div className={`flex h-[62px] items-center gap-3 border-b border-brand-800 px-4 ${collapsed ? "lg:justify-center lg:px-0" : ""}`}>
          <LogoMark variant="onDark" className="h-7 w-auto shrink-0" />
          <div className={`min-w-0 leading-tight ${collapsed ? "lg:hidden" : ""}`}>
            <div className="text-[15px] font-extrabold tracking-wider">LENDLOOP</div>
            <div className="text-[10px] tracking-wide text-white/70">Neighbourhood Administration</div>
          </div>
          <button type="button" className="ml-auto rounded p-1.5 text-white/70 hover:bg-white/10 lg:hidden" aria-label="Close menu" onClick={() => setMobileOpen(false)}>
            <X className="size-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto pb-4">
          {NAV.map((section) => (
            <div key={section.section}>
              <div
                className={`px-4 pt-4 pb-1 text-[10px] font-bold tracking-[0.14em] text-[#9fa8da] uppercase ${
                  collapsed ? "lg:mx-3.5 lg:mt-3 lg:mb-2 lg:h-px lg:overflow-hidden lg:bg-brand-800 lg:p-0 lg:text-[0px]" : ""
                }`}
              >
                {section.section}
              </div>
              {section.items.map((item) => {
                const active = isActive(pathname, item);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    title={collapsed ? item.label : undefined}
                    aria-current={active ? "page" : undefined}
                    onClick={() => setMobileOpen(false)}
                    className={`flex items-center gap-3 border-l-[3px] px-4 py-2.5 text-[13.5px] transition-colors ${
                      active ? "border-accent bg-brand-800 font-semibold text-white" : "border-transparent text-[#e8eaf6] hover:bg-brand-800 hover:text-white"
                    } ${collapsed ? "lg:justify-center lg:px-0" : ""}`}
                  >
                    <item.icon aria-hidden className="size-[17px] shrink-0" />
                    <span className={collapsed ? "lg:hidden" : ""}>{item.label}</span>
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="border-t border-brand-800 p-3">
          <Link
            href="/app"
            title={collapsed ? "Back to my dashboard" : undefined}
            className={`flex items-center gap-3 rounded px-2 py-2 text-[13px] text-white/80 hover:bg-brand-800 hover:text-white ${collapsed ? "lg:justify-center" : ""}`}
          >
            <ArrowLeftRight aria-hidden className="size-[17px] shrink-0" />
            <span className={collapsed ? "lg:hidden" : ""}>Back to my dashboard</span>
          </Link>
        </div>
      </aside>

      <div className={`transition-[padding] duration-200 ${collapsed ? "lg:pl-16" : "lg:pl-64"}`}>
        <header className="sticky top-0 z-20 flex h-[62px] items-center justify-between gap-3 border-b border-line bg-paper px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              className="grid size-[38px] shrink-0 place-items-center rounded border border-line text-brand-900 hover:border-brand hover:bg-brand-100 lg:hidden"
              aria-label="Open menu"
              aria-expanded={mobileOpen}
              onClick={() => setMobileOpen(true)}
            >
              <Menu className="size-5" />
            </button>
            <button
              type="button"
              className="hidden size-[38px] shrink-0 place-items-center rounded border border-line text-brand-900 hover:border-brand hover:bg-brand-100 lg:grid"
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              aria-expanded={!collapsed}
              onClick={() => collapsedStore.set(!collapsed)}
            >
              {collapsed ? <PanelLeftOpen className="size-5" /> : <PanelLeftClose className="size-5" />}
            </button>
            <div className="min-w-0">
              <div className="truncate text-base font-bold text-brand-900">{current?.label ?? "Admin"}</div>
              <div className="truncate text-[11px] text-muted">{current?.subtitle ?? "LendLoop administration"}</div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden rounded-sm bg-brand px-2.5 py-1 text-[10.5px] font-bold tracking-wide text-white uppercase sm:inline">Admin</span>
            {me && <div className="hidden text-[13.5px] font-bold md:block">{me.name}</div>}
            <UserButton />
            <SignOutButton redirectUrl="/">
              <button type="button" className="grid size-10 place-items-center rounded bg-danger text-white hover:bg-[#b71c1c]" aria-label="Sign out" title="Sign out">
                <LogOut className="size-[19px]" />
              </button>
            </SignOutButton>
          </div>
        </header>

        <main className="p-4 sm:p-6">{children}</main>
      </div>
    </div>
  );
}
