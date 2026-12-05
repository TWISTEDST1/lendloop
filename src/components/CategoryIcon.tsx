import type { LucideIcon } from "lucide-react";
import { ArrowUpToLine, CookingPot, Drill, Hammer, Package, Projector, SprayCan, Sprout, Tent } from "lucide-react";

export const CATEGORY_ICONS: Record<string, LucideIcon> = {
  "Power tools": Drill,
  "Hand tools": Hammer,
  Garden: Sprout,
  "Ladders & access": ArrowUpToLine,
  Cleaning: SprayCan,
  "Camping & outdoor": Tent,
  Kitchen: CookingPot,
  Electronics: Projector,
  Other: Package,
};

export function CategoryIcon({ category, size = "md" }: { category: string; size?: "sm" | "md" | "lg" }) {
  const Icon = CATEGORY_ICONS[category] ?? Package;
  const box = { sm: "size-8 rounded-lg", md: "size-10 rounded-lg", lg: "size-12 rounded-xl" }[size];
  const icon = { sm: "size-4", md: "size-5", lg: "size-6" }[size];
  return (
    <span className={`grid shrink-0 place-items-center bg-brand-100 text-brand ${box}`}>
      <Icon aria-hidden className={icon} strokeWidth={1.75} />
    </span>
  );
}
