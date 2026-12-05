"use client";

import { useQuery } from "convex/react";
import { Boxes, Handshake, Images, Repeat, Search, ShieldAlert } from "lucide-react";
import { useState } from "react";
import { api } from "@convex/_generated/api";
import { Avatar, SummaryStrip } from "@/components/admin/bits";
import { CategoryIcon } from "@/components/CategoryIcon";
import { RemoveButton } from "@/components/MyListings";
import { PhotoViewer } from "@/components/PhotoViewer";
import { Badge, Chips, inputClass, Loading, PageHead } from "@/components/ui";
import { timeAgo } from "@/lib/format";

export default function AdminListings() {
  const tools = useQuery(api.admin.allTools);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [viewing, setViewing] = useState<{ name: string; photos: string[] } | null>(null);
  if (tools === undefined) return <Loading />;

  const term = search.trim().toLowerCase();
  const categories = [...new Set(tools.map((t) => t.category))].sort();
  const shown = tools.filter(
    (t) => (category === "all" || t.category === category) && (!term || `${t.name} ${t.ownerName} ${t.category}`.toLowerCase().includes(term)),
  );

  return (
    <>
      <PageHead title="Listings" subtitle="Remove anything that breaks the house rules. Pending requests for it are declined and the borrower is told.">
        <label className="relative">
          <span className="sr-only">Search listings</span>
          <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
          <input className={`${inputClass} w-64 pl-9`} placeholder="Tool, owner or category" value={search} onChange={(e) => setSearch(e.target.value)} />
        </label>
      </PageHead>

      <SummaryStrip
        items={[
          { label: "Active listings", value: tools.length, color: "#303f9f", icon: Boxes },
          { label: "On loan right now", value: tools.filter((t) => t.onLoanNow).length, color: "#1976d2", icon: Handshake },
          { label: "Times lent in total", value: tools.reduce((n, t) => n + t.timesLent, 0), color: "#2e7d32", icon: Repeat },
          { label: "Without photos", value: tools.filter((t) => t.images.length === 0).length, color: "#e65100", icon: ShieldAlert },
        ]}
      />

      <div className="mb-4">
        <Chips
          label="Filter by category"
          value={category}
          onChange={setCategory}
          options={[
            { id: "all", label: "All", count: tools.length },
            ...categories.map((c) => ({ id: c, label: c, count: tools.filter((t) => t.category === c).length })),
          ]}
        />
      </div>

      {shown.length === 0 ? (
        <p className="rounded-md border border-line bg-paper px-5 py-10 text-center text-sm text-muted">No active listings match.</p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {shown.map((t) => (
            <li key={t._id} className="flex flex-col overflow-hidden rounded-md border border-line bg-paper shadow-[0_1px_2px_rgba(28,35,51,0.06)]">
              <div className="relative aspect-[16/10] bg-canvas">
                {t.images.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => setViewing({ name: t.name, photos: t.images })}
                    className="group block size-full"
                    aria-label={`View photos of ${t.name}`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element -- Convex storage URL */}
                    <img src={t.images[0]} alt="" className="size-full object-cover transition group-hover:brightness-95" />
                    <span className="absolute right-2 bottom-2 flex items-center gap-1 rounded bg-black/65 px-2 py-0.5 text-[11px] font-semibold text-white">
                      <Images aria-hidden className="size-3.5" /> {t.images.length}
                    </span>
                  </button>
                ) : (
                  <div className="grid size-full place-items-center">
                    <CategoryIcon category={t.category} size="lg" />
                  </div>
                )}
                <span className="absolute top-2 left-2">
                  {t.onLoanNow ? <Badge tone="info">On loan</Badge> : <Badge tone="ok">Available</Badge>}
                </span>
              </div>
              <div className="flex flex-1 flex-col p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate font-bold text-ink">{t.name}</p>
                    <p className="text-xs text-muted">{t.category}</p>
                  </div>
                  <Badge>{t.condition}</Badge>
                </div>
                {t.description && <p className="mt-2 line-clamp-2 text-[13px] text-muted">{t.description}</p>}
                <div className="mt-3 flex items-center gap-2 text-sm">
                  <Avatar name={t.ownerName} size="sm" />
                  <span className="font-semibold">{t.ownerName}</span>
                  <span className="text-xs text-muted">· listed {timeAgo(t.listedAt)}</span>
                </div>
                <div className="flex-1" />
                <div className="mt-4 flex items-center justify-between gap-3 border-t border-line pt-3">
                  <span className="flex items-center gap-1.5 text-xs text-muted">
                    <Repeat aria-hidden className="size-3.5" /> Lent {t.timesLent} time{t.timesLent === 1 ? "" : "s"}
                  </span>
                  <RemoveButton toolId={t._id} />
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
      {viewing && <PhotoViewer title={viewing.name} photos={viewing.photos} onClose={() => setViewing(null)} />}
    </>
  );
}
