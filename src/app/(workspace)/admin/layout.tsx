import { Suspense } from "react";
import { AdminOnly } from "@/components/shell/AdminOnly";
import { AdminShell } from "@/components/shell/AdminShell";
import { RequireSignIn } from "@/components/shell/RequireSignIn";
import { Loading } from "@/components/ui";

export const instant = false;

// I protect the admin area three times. The server checks there is a session, the
// browser hides the screens from people who are not admins, and every admin query and
// mutation checks the role again inside Convex. The last one is the lock that matters.
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <AdminShell>
      <Suspense fallback={<Loading />}>
        <RequireSignIn to="/admin/sign-in">
          <AdminOnly>{children}</AdminOnly>
        </RequireSignIn>
      </Suspense>
    </AdminShell>
  );
}
