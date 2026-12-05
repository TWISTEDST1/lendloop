"use client";

import { useClerk } from "@clerk/nextjs";
import { useQuery } from "convex/react";
import { useEffect, useRef, type ReactNode } from "react";
import { api } from "@convex/_generated/api";
import { useStoreUser } from "@/components/useStoreUser";
import { Loading } from "@/components/ui";

// This stands in front of the whole admin panel, the sidebar and menus included.
// Until Convex confirms the admin role, the visitor sees a loading screen only.
// An account without the role is signed out at once and sent back to the sign-in page
// with a general error, so it never gets a look at the panel, not even the menu.
//
// This is for the screen. The data is locked separately: the admin queries in Convex
// return nothing to a normal user whatever the browser shows.
export function AdminOnly({ children }: { children: ReactNode }) {
  const { isLoading, isAuthenticated } = useStoreUser();
  const me = useQuery(api.users.me);
  const { signOut } = useClerk();
  const turnedAway = useRef(false);

  const checking = isLoading || me === undefined;
  const allowed = !checking && isAuthenticated && me?.role === "admin";

  useEffect(() => {
    if (checking || allowed || turnedAway.current) return;
    turnedAway.current = true;
    void signOut({ redirectUrl: "/admin/sign-in?denied=1" });
  }, [checking, allowed, signOut]);

  if (!allowed) {
    return (
      <div className="theme-admin grid min-h-screen place-items-center bg-canvas">
        <Loading label="Checking your access…" />
      </div>
    );
  }
  return <>{children}</>;
}
