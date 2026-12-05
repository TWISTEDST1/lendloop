"use client";

import { useQuery } from "convex/react";
import { Lock } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { api } from "@convex/_generated/api";
import { Empty, Loading } from "@/components/ui";

// Keeps the admin screens away from everybody else. This is only for a tidy screen:
// the admin queries already return nothing to a normal user.
export function AdminOnly({ children }: { children: ReactNode }) {
  const me = useQuery(api.users.me);
  if (me === undefined) return <Loading />;
  if (me?.role !== "admin") {
    return (
      <Empty icon={Lock}>
        <span className="font-medium text-ink">Admins only</span>
        This area is for neighbourhood admins. Your account does not have the admin role.
        <Link href="/app" className="mt-2 font-semibold text-brand hover:underline">
          Go to my dashboard
        </Link>
      </Empty>
    );
  }
  return <>{children}</>;
}
