"use client";

import { useUser } from "@clerk/nextjs";
import { useConvexAuth, useMutation } from "convex/react";
import { useEffect, useState } from "react";
import { api } from "@convex/_generated/api";

// After sign-in I make sure the Clerk user has a matching record in Convex. Pages wait
// for this, because every query looks the user up in that table.
export function useStoreUser() {
  const { isLoading, isAuthenticated } = useConvexAuth();
  const store = useMutation(api.users.store);
  const { user, isLoaded } = useUser();
  const displayName = user?.fullName ?? user?.firstName ?? user?.username ?? undefined;
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!isAuthenticated || !isLoaded) return;
    let cancelled = false;
    store({ displayName })
      .then(() => !cancelled && setReady(true))
      .catch(() => !cancelled && setReady(false));
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, isLoaded, store, displayName]);

  return { isLoading: isLoading || (isAuthenticated && !ready), isAuthenticated };
}
