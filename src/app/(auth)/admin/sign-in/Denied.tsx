"use client";

import { TriangleExclamationPoint } from "lucide-react";
import { useSearchParams } from "next/navigation";

// Shown after an account was turned away. I give the same message for every reason
// (unknown email, no admin role, anything else). If the page said "email not found" or
// "this email is not an admin", a stranger could try addresses one by one and learn
// which ones belong to the admin team.
export function Denied() {
  const denied = useSearchParams().get("denied") === "1";
  if (!denied) return null;
  return (
    <div role="alert" className="mb-5 flex w-full max-w-[25rem] items-start gap-3 rounded-md border border-danger/30 bg-danger-50 px-4 py-3 text-sm text-danger">
      <TriangleExclamationPoint aria-hidden className="mt-0.5 size-5 shrink-0" />
      <p>
        <span className="font-semibold">We could not sign you in.</span>{" "}
        <span className="text-ink">This account cannot be used here. If you think this is a mistake, please contact support.</span>
      </p>
    </div>
  );
}
