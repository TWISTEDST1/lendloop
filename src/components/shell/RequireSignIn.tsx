import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";

// I use this in every private layout. It runs on the server and sends signed-out
// visitors home before any private page is built. It only decides whether the page is
// shown. The data has its own lock: every Convex function checks the caller itself.
export async function RequireSignIn({ children, to = "/" }: { children: ReactNode; to?: string }) {
  const { userId } = await auth();
  if (!userId) redirect(to);
  return <>{children}</>;
}
