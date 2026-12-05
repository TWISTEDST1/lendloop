import { Suspense } from "react";
import { RequireSignIn } from "@/components/shell/RequireSignIn";
import { UserShell } from "@/components/shell/UserShell";
import { Loading } from "@/components/ui";

// RequireSignIn sends signed-out visitors away. The Next.js dev checker reports that
// redirect as a failed render, so I switch that one check off for this part of the app.
export const instant = false;

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <UserShell>
      <Suspense fallback={<Loading />}>
        <RequireSignIn>{children}</RequireSignIn>
      </Suspense>
    </UserShell>
  );
}
