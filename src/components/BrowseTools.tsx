"use client";

import { useQuery } from "convex/react";
import { Search } from "lucide-react";
import { useState } from "react";
import { api } from "@convex/_generated/api";
import { CATEGORIES } from "@convex/lib/validators";
import { CATEGORY_ICONS } from "./CategoryIcon";
import { ToolCard } from "./ToolCard";
import { Chips, Empty, inputClass, Loading } from "./ui";

type Category = (typeof CATEGORIES)[number];

export function BrowseTools() {
  const [category, setCategory] = useState<Category | "all">("all");
  const [search, setSearch] = useState("");
  const tools = useQuery(api.tools.browse, category === "all" ? {} : { category });
  const term = search.trim().toLowerCase();
  const shown = tools?.filter((t) => !term || t.name.toLowerCase().includes(term) || t.description.toLowerCase().includes(term));

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 rounded-2xl border border-line bg-paper p-4 shadow-[0_1px_2px_rgba(16,18,63,0.05)]">
        <label className="relative block">
          <span className="sr-only">Search tools</span>
          <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
          <input
            className={`${inputClass} pl-9`}
            placeholder="Search drills, ladders, mixers…"
            value={search}
            maxLength={80}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <Chips
          label="Filter by category"
          value={category}
          onChange={setCategory}
          options={[{ id: "all", label: "All" }, ...CATEGORIES.map((c) => ({ id: c, label: c, icon: CATEGORY_ICONS[c] }))]}
        />
      </div>

      {shown === undefined ? (
        <Loading />
      ) : shown.length === 0 ? (
        <Empty icon={Search}>No tools match. Try another category, or list one yourself.</Empty>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {shown.map((t) => (
            <li key={t._id} className="flex">
              <ToolCard tool={t} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
