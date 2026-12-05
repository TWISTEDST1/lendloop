import { Suspense } from "react";
import { AdminOnly } from "@/components/shell/AdminOnly";
import { AdminShell } from "@/components/shell/AdminShell";
import { RequireSignIn } from "@/components/shell/RequireSignIn";
import { Loading } from "@/components/ui";

export const instant = false;

// I protect the admin area three times. The server checks there is a session. AdminOnly
// then holds back the whole panel, menus included, until the admin role is confirmed,
// and signs out anybody who does not have it. And every admin query and mutation checks
// the role again inside Convex. The last one is the lock that matters.
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<Loading />}>
      <RequireSignIn to="/admin/sign-in">
        <AdminOnly>
          <AdminShell>{children}</AdminShell>
        </AdminOnly>
      </RequireSignIn>
    </Suspense>
  );
}
