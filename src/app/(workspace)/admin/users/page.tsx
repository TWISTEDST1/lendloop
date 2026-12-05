"use client";

import { useMutation, useQuery } from "convex/react";
import { BadgeCheck, Search, ShieldCheck, TriangleExclamationPoint, Users } from "lucide-react";
import { useState } from "react";
import { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import { Avatar, MiniStat, SummaryStrip } from "@/components/admin/bits";
import { Badge, Chips, ErrorText, inputClass, Loading, PageHead } from "@/components/ui";
import { errorMessage, formatDateTime, timeAgo } from "@/lib/format";

type Filter = "all" | "admins" | "trusted" | "overdue";

export default function AdminUsers() {
  const users = useQuery(api.admin.users);
  const setTrusted = useMutation(api.admin.setTrustedLender);
  const [busy, setBusy] = useState<Id<"users"> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [search, setSearch] = useState("");
  if (users === undefined) return <Loading />;

  async function toggle(userId: Id<"users">, trusted: boolean) {
    setBusy(userId);
    setError(null);
    try {
      await setTrusted({ userId, trusted });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(null);
    }
  }

  type U = (typeof users)[number];
  const test: Record<Filter, (u: U) => boolean> = {
    all: () => true,
    admins: (u) => u.role === "admin",
    trusted: (u) => u.trustedLender,
    overdue: (u) => u.hasOverdue,
  };
  const term = search.trim().toLowerCase();
  const shown = users.filter(test[filter]).filter((u) => !term || u.name.toLowerCase().includes(term));

  return (
    <>
      <PageHead
        title="Users & trust"
        subtitle="Grant the Trusted Lender badge to neighbours with a good record. Every grant and removal is written to the audit log."
      >
        <label className="relative">
          <span className="sr-only">Search members</span>
          <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
          <input className={`${inputClass} w-64 pl-9`} placeholder="Search members" value={search} onChange={(e) => setSearch(e.target.value)} />
        </label>
      </PageHead>

      <SummaryStrip
        items={[
          { label: "Members", value: users.length, color: "#303f9f", icon: Users },
          { label: "Admins", value: users.filter(test.admins).length, color: "#1a237e", icon: ShieldCheck },
          { label: "Trusted lenders", value: users.filter(test.trusted).length, color: "#c2185b", icon: BadgeCheck },
          { label: "With an overdue loan", value: users.filter(test.overdue).length, color: "#c62828", icon: TriangleExclamationPoint },
        ]}
      />

      <div className="mb-4">
        <Chips
          label="Filter members"
          value={filter}
          onChange={setFilter}
          options={(["all", "admins", "trusted", "overdue"] as const).map((id) => ({
            id,
            label: { all: "All", admins: "Admins", trusted: "Trusted lenders", overdue: "Overdue" }[id],
            count: users.filter(test[id]).length,
          }))}
        />
      </div>
      <ErrorText message={error} />

      {shown.length === 0 ? (
        <p className="rounded-md border border-line bg-paper px-5 py-10 text-center text-sm text-muted">No members match.</p>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
          {shown.map((u) => (
            <li key={u._id} className="flex flex-col rounded-md border border-line bg-paper shadow-[0_1px_2px_rgba(28,35,51,0.06)]">
              <div className="flex items-start gap-3 p-4">
                <Avatar name={u.name} size="lg" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[15px] font-bold text-ink">{u.name}</p>
                  <p className="text-xs text-muted">Joined {timeAgo(u.joinedAt)}</p>
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {u.role === "admin" ? (
                      <Badge tone="solid" icon={ShieldCheck}>
                        Admin
                      </Badge>
                    ) : (
                      <Badge>Neighbour</Badge>
                    )}
                    {u.trustedLender && (
                      <Badge tone="accent" icon={BadgeCheck}>
                        Trusted lender
                      </Badge>
                    )}
                    {u.hasOverdue && (
                      <Badge tone="danger" icon={TriangleExclamationPoint}>
                        Overdue loan
                      </Badge>
                    )}
                  </div>
                </div>
              </div>

              <div className="mx-4 grid grid-cols-3 gap-3 rounded-md bg-canvas px-4 py-3">
                <MiniStat label="Listings" value={u.activeListings} />
                <MiniStat label="Lent" value={u.lentCount} tone="text-ok" />
                <MiniStat label="Borrowed" value={u.borrowedCount} tone="text-info" />
              </div>

              <div className="mt-auto flex items-center justify-between gap-3 p-4">
                <div className="min-w-0 text-xs text-muted">
                  {u.trustedLender && u.trustedGrantedAt
                    ? `Trusted by ${u.trustedGrantedBy ?? "an admin"}, ${formatDateTime(u.trustedGrantedAt)}`
                    : u.trustedLender
                      ? "Trusted before grant tracking"
                      : "Not a trusted lender yet"}
                </div>
                <label className="inline-flex shrink-0 cursor-pointer items-center gap-2">
                  <span className="text-xs font-semibold text-ink">Trusted</span>
                  <input
                    type="checkbox"
                    role="switch"
                    className="peer sr-only"
                    checked={u.trustedLender}
                    disabled={busy === u._id}
                    onChange={(e) => toggle(u._id, e.target.checked)}
                  />
                  <span
                    aria-hidden
                    className="relative h-5 w-9 rounded-full bg-line transition-colors peer-checked:bg-accent peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand after:absolute after:top-0.5 after:left-0.5 after:size-4 after:rounded-full after:bg-white after:shadow after:transition-transform peer-checked:after:translate-x-4"
                  />
                  <span className="sr-only">Trusted lender for {u.name}</span>
                </label>
              </div>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-4 text-xs text-muted">
        Emails are not shown here on purpose: admins don&apos;t need them to moderate, and keeping them server-side limits what a stolen admin
        session could see.
      </p>
    </>
  );
}
