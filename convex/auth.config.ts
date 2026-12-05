import type { AuthConfig } from "convex/server";

// Convex checks every Clerk token against this issuer before any of my functions run.
// I read the domain from an environment variable (set it with `npx convex env set`) so
// that nothing about my Clerk account is written in the code.
const authConfig: AuthConfig = {
  providers: [
    {
      domain: process.env.CLERK_JWT_ISSUER_DOMAIN!,
      applicationID: "convex",
    },
  ],
};

export default authConfig;
