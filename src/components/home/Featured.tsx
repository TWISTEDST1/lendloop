"use client";

import { SignInButton } from "@clerk/nextjs";
import type { FunctionReturnType } from "convex/server";
import { Authenticated, Unauthenticated } from "convex/react";
import { ArrowRight, ChevronLeft, ChevronRight, LayoutGrid, Search } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { api } from "@convex/_generated/api";
import { CATEGORIES } from "@convex/lib/validators";
import { CATEGORY_ICONS } from "@/components/CategoryIcon";

type PublicTool = FunctionReturnType<typeof api.tools.listPublic>[number];

// Visitors must sign in before they can browse, so they get the sign-in box first.
// Neighbours who are signed in go straight to the browse page.
export function ToBrowse({ children, className, label }: { children: ReactNode; className: string; label?: string }) {
  return (
    <>
      <Unauthenticated>
        <SignInButton mode="modal" forceRedirectUrl="/app/browse">
          <button type="button" className={className} aria-label={label}>
            {children}
          </button>
        </SignInButton>
      </Unauthenticated>
      <Authenticated>
        <Link href="/app/browse" className={className} aria-label={label}>
          {children}
        </Link>
      </Authenticated>
    </>
  );
}

function scrollByCards(el: HTMLElement | null, dir: 1 | -1) {
  if (!el) return;
  el.scrollBy({ left: dir * Math.max(240, el.clientWidth * 0.8), behavior: "smooth" });
}

// The category strip that sits over the bottom of the hero, and the carousel it filters.
export function CategoriesAndFeatured({ tools }: { tools: PublicTool[] | undefined }) {
  const [category, setCategory] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const strip = useRef<HTMLDivElement>(null);
  const row = useRef<HTMLUListElement>(null);

  const used = new Set((tools ?? []).map((t) => t.category));
  const categories = CATEGORIES.filter((c) => used.has(c) || c !== "Other");
  const shown = (tools ?? []).filter(
    (t) => (!category || t.category === category) && t.name.toLowerCase().includes(query.trim().toLowerCase()),
  );

  // I keep the dots under the carousel in step with how far it has been scrolled.
  useEffect(() => {
    const el = row.current;
    if (!el) return;
    const onScroll = () => {
      const card = el.querySelector("li");
      const step = card ? card.getBoundingClientRect().width + 20 : 250;
      setActive(Math.round(el.scrollLeft / step));
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  }, []);

  function pick(next: string | null) {
    setCategory(next);
    setActive(0);
    row.current?.scrollTo({ left: 0 });
  }

  return (
    <>
      {/* Categories */}
      <section aria-label="Categories" className="relative z-10 mx-auto -mt-10 max-w-7xl px-4 sm:-mt-24 sm:px-6">
        <div className="relative rounded-[28px] bg-white p-3 shadow-[0_24px_60px_-24px_rgba(17,20,90,0.45)] ring-1 ring-[#e9e6fb] sm:p-4">
          <div ref={strip} className="no-scrollbar flex gap-3 overflow-x-auto scroll-smooth pr-12">
            <CategoryTile label="All items" icon={LayoutGrid} active={category === null} onClick={() => pick(null)} />
            {categories.map((c) => (
              <CategoryTile key={c} label={c} icon={CATEGORY_ICONS[c]} active={category === c} onClick={() => pick(category === c ? null : c)} />
            ))}
          </div>
          <button
            type="button"
            onClick={() => scrollByCards(strip.current, 1)}
            className="absolute top-1/2 right-3 grid size-10 -translate-y-1/2 place-items-center rounded-full bg-white text-iris shadow-md ring-1 ring-[#e9e6fb] hover:bg-iris-50"
            aria-label="More categories"
          >
            <ArrowRight className="size-4" />
          </button>
        </div>
      </section>

      {/* Featured */}
      <section id="featured" className="mx-auto max-w-7xl scroll-mt-24 px-4 pt-14 sm:px-6" aria-labelledby="featured-title">
        <div className="flex flex-col items-center gap-4 text-center md:flex-row md:justify-between md:text-left">
          <div className="flex flex-wrap items-center justify-center gap-3">
            <h2 id="featured-title" className="text-[28px] font-extrabold tracking-tight text-[#0f1240] sm:text-[32px]">
              Featured near you
            </h2>
            <span className="inline-flex items-center gap-2 rounded-full bg-iris-100 px-3 py-1 text-sm font-semibold text-iris-600">
              <span className="relative flex size-2">
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-[#22c55e] opacity-60" />
                <span className="relative inline-flex size-2 rounded-full bg-[#22c55e]" />
              </span>
              Live listings
            </span>
          </div>
          <div className="flex w-full flex-col items-stretch gap-3 sm:w-auto sm:flex-row sm:items-center">
            <label className="relative block">
              <span className="sr-only">Search listed items</span>
              <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted" />
              <input
                id="find-tool"
                type="search"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setActive(0);
                }}
                maxLength={60}
                placeholder="Search items…"
                className="h-11 w-full rounded-full border sm:w-56 border-[#e3def9] bg-white pr-4 pl-10 text-sm shadow-sm outline-none focus:border-iris focus:ring-4 focus:ring-iris/15"
              />
            </label>
            <ToBrowse className="inline-flex h-11 items-center justify-center gap-2 rounded-full border-2 border-iris px-5 text-sm font-bold text-iris transition hover:bg-iris hover:text-white">
              View all <ArrowRight aria-hidden className="size-4" />
            </ToBrowse>
          </div>
        </div>

        <div className="relative mt-7">
          {tools === undefined ? (
            <ul className="flex gap-5 overflow-hidden">
              {Array.from({ length: 5 }, (_, i) => (
                <li key={i} className="h-[268px] w-[230px] shrink-0 animate-pulse rounded-2xl bg-white ring-1 ring-[#ece9fb]" />
              ))}
            </ul>
          ) : shown.length === 0 ? (
            <p className="rounded-2xl bg-white px-6 py-10 text-center text-muted ring-1 ring-[#ece9fb]">
              {tools.length === 0 ? "Nothing listed yet. Be the first to share something." : "No items match. Try another category or search."}
            </p>
          ) : (
            <>
              <button
                type="button"
                onClick={() => scrollByCards(row.current, -1)}
                className="absolute top-[38%] -left-3 z-10 hidden size-11 place-items-center rounded-full bg-white text-ink shadow-lg ring-1 ring-black/5 hover:text-iris sm:grid lg:-left-6"
                aria-label="Previous items"
              >
                <ChevronLeft className="size-5" />
              </button>
              <ul ref={row} className="no-scrollbar -mx-1 flex snap-x snap-mandatory gap-5 overflow-x-auto scroll-smooth px-1 pt-1 pb-4">
                {shown.map((t) => (
                  <li key={t._id} className="w-[230px] shrink-0 snap-start">
                    <FeaturedCard tool={t} />
                  </li>
                ))}
              </ul>
              <button
                type="button"
                onClick={() => scrollByCards(row.current, 1)}
                className="absolute top-[38%] -right-3 z-10 hidden size-11 place-items-center rounded-full bg-white text-ink shadow-lg ring-1 ring-black/5 hover:text-iris sm:grid lg:-right-6"
                aria-label="Next items"
              >
                <ChevronRight className="size-5" />
              </button>
              {shown.length > 1 && (
                <div className="mt-3 flex justify-center gap-1.5" aria-hidden>
                  {shown.map((t, i) => (
                    <span key={t._id} className={`h-2 rounded-full transition-all ${i === Math.min(active, shown.length - 1) ? "w-6 bg-iris" : "w-2 bg-[#d9d3f7]"}`} />
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </section>
    </>
  );
}

function CategoryTile({
  label,
  icon: Icon,
  active,
  onClick,
}: {
  label: string;
  icon: (typeof CATEGORY_ICONS)[string];
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`flex h-[96px] w-[132px] shrink-0 flex-col items-center justify-center gap-2 rounded-2xl px-2 text-center text-[13px] leading-tight font-semibold transition ${
        active
          ? "bg-gradient-to-b from-[#7d5fff] to-[#5636e8] text-white shadow-[0_12px_24px_-10px_rgba(86,54,232,0.8)]"
          : "bg-[#f6f4ff] text-[#1d2154] hover:-translate-y-0.5 hover:bg-iris-100"
      }`}
    >
      <Icon aria-hidden className={`size-7 ${active ? "text-white" : "text-iris"}`} strokeWidth={1.7} />
      {label}
    </button>
  );
}

function FeaturedCard({ tool }: { tool: PublicTool }) {
  const Icon = CATEGORY_ICONS[tool.category] ?? LayoutGrid;
  return (
    <ToBrowse
      label={`${tool.name}, ${tool.available ? "available" : "on loan"}. Sign in to borrow.`}
      className="group block w-full overflow-hidden rounded-2xl bg-white text-left shadow-[0_10px_30px_-18px_rgba(17,20,90,0.45)] ring-1 ring-[#ece9fb] transition hover:-translate-y-1 hover:shadow-[0_18px_40px_-18px_rgba(86,54,232,0.55)]"
    >
      <div className="relative aspect-[4/3] overflow-hidden bg-iris-50">
        {tool.image ? (
          // eslint-disable-next-line @next/next/no-img-element -- Convex storage URL
          <img src={tool.image} alt="" loading="lazy" className="size-full object-cover transition duration-500 group-hover:scale-105" />
        ) : (
          <div className="grid size-full place-items-center">
            <Icon aria-hidden className="size-12 text-iris/70" strokeWidth={1.4} />
          </div>
        )}
      </div>
      <div className="p-4">
        <p className="truncate text-[15px] font-bold text-[#0f1240]">{tool.name}</p>
        <p className="mt-1 flex items-center gap-1.5 text-[13px] text-muted">
          <Icon aria-hidden className="size-3.5 text-iris" />
          {tool.category}
        </p>
        <span
          className={`mt-3 inline-flex rounded-full px-3 py-1 text-xs font-bold ${
            tool.available ? "bg-[#dcfce7] text-[#15803d]" : "bg-[#ffedd5] text-[#c2410c]"
          }`}
        >
          {tool.available ? "Available" : "On loan"}
        </span>
      </div>
    </ToBrowse>
  );
}
