import { SignIn } from "@clerk/nextjs";
import { ArrowLeft, KeyRound } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Logo } from "@/components/Logo";
import { Denied } from "./Denied";

export const metadata: Metadata = {
  title: "Sign in - LendLoop",
  // I do not want search engines to list this page.
  robots: { index: false, follow: false },
};

// The admin team signs in here, away from the public homepage. I kept the page plain
// on purpose: nothing on it says what it is for, so a stranger who finds the address
// learns nothing from it. The page gives no rights either. It only signs a person in
// and sends them on, and the server checks the role on every request after that.
// There is no sign-up link: a new admin is added by the owner, not by a form.
export default function AdminSignIn() {
  return (
    <main className="theme-admin grid min-h-screen bg-canvas text-ink lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <section className="flex flex-col justify-between gap-10 bg-brand px-6 py-10 text-white sm:px-12">
        <Logo variant="onDark" />
        <div className="mx-auto w-full max-w-md text-center lg:mx-0 lg:text-left">
          <h1 className="text-3xl leading-tight font-bold sm:text-4xl">Welcome back</h1>
          <p className="mt-3 text-[15px] leading-relaxed text-white/80">Sign in with your account to continue.</p>
          <p className="mt-6 flex items-start justify-center gap-3 text-left text-sm leading-relaxed text-white/75 lg:justify-start">
            <KeyRound aria-hidden className="mt-0.5 size-[18px] shrink-0" />
            Use your own device, and sign out when you finish.
          </p>
        </div>
        <Link href="/" className="inline-flex items-center justify-center gap-2 text-sm font-semibold text-white/75 hover:text-white lg:justify-start">
          <ArrowLeft aria-hidden className="size-4" /> Back to the homepage
        </Link>
      </section>

      <section className="flex flex-col items-center justify-center px-4 py-10">
        <Suspense>
          <Denied />
        </Suspense>
        <SignIn routing="hash" forceRedirectUrl="/admin" withSignUp={false} appearance={{ elements: { footerAction: { display: "none" } } }} />
      </section>
    </main>
  );
}
