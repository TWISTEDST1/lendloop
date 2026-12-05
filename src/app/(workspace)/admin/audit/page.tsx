"use client";

import { useQuery } from "convex/react";
import { useState } from "react";
import { api } from "@convex/_generated/api";
import { AuditTimeline } from "@/components/admin/AuditTimeline";
import { Chips, Loading, PageHead, Panel } from "@/components/ui";

type Group = "all" | "tool" | "loan" | "user";

export default function AdminAudit() {
  const entries = useQuery(api.admin.auditLog);
  const [group, setGroup] = useState<Group>("all");
  if (entries === undefined) return <Loading />;
  const shown = group === "all" ? entries : entries.filter((e) => e.targetType === group);
  const count = (g: Group) => (g === "all" ? entries.length : entries.filter((e) => e.targetType === g).length);

  return (
    <>
      <PageHead
        title="Audit log"
        subtitle="Append-only record of listings, loan decisions and admin changes. Entries are written in the same transaction as the change."
      />
      <div className="mb-4">
        <Chips
          label="Filter audit entries"
          value={group}
          onChange={setGroup}
          options={(["all", "tool", "loan", "user"] as const).map((id) => ({
            id,
            label: { all: "All", tool: "Listings", loan: "Loans", user: "Users & roles" }[id],
            count: count(id),
          }))}
        />
      </div>
      <Panel flush>
        <AuditTimeline entries={shown} />
      </Panel>
      <p className="mt-3 text-xs text-muted">Showing the latest 200 entries. Summaries use first names only.</p>
    </>
  );
}
