import { clerkMiddleware } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";

const PRIVATE = /^\/(app|admin)(\/|$)/;
const ADMIN = /^\/admin(\/|$)/;
const ADMIN_SIGN_IN = "/admin/sign-in";

// This runs before every request. Clerk attaches the session so `auth()` works on the
// server, and for /app and /admin I send signed-out visitors away straight away:
// to the homepage, or to the admin sign-in page when they were heading for /admin.
// I treat this as a first, quick check only. The private layouts check the session again
// (components/shell/RequireSignIn.tsx) and every Convex function checks the caller,
// so getting past this file alone gives nobody any data.
export default clerkMiddleware(async (auth, req) => {
  const path = req.nextUrl.pathname;
  // The admin sign-in page must stay open, or nobody could ever reach it.
  if (!PRIVATE.test(path) || path === ADMIN_SIGN_IN) return;
  const { userId } = await auth();
  if (!userId) return NextResponse.redirect(new URL(ADMIN.test(path) ? ADMIN_SIGN_IN : "/", req.url));
});

export const config = {
  matcher: [
    "/((?!_next|[^?]*\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
