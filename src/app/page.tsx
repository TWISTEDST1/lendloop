"use client";

import { SignInButton, SignUpButton, UserButton } from "@clerk/nextjs";
import { Authenticated, AuthLoading, Unauthenticated, useQuery } from "convex/react";
import type { LucideIcon } from "lucide-react";
import {
  ArrowRight,
  BellRing,
  Boxes,
  CalendarCheck,
  CalendarRange,
  Lock,
  Menu,
  Plus,
  Recycle,
  RefreshCw,
  Search,
  ShieldCheck,
  Sprout,
  UsersRound,
  X,
} from "lucide-react";
import Image, { type StaticImageData } from "next/image";
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { api } from "@convex/_generated/api";
import { CategoriesAndFeatured, ToBrowse } from "@/components/home/Featured";
import { SafetyTips } from "@/components/home/SafetyTips";
import { Logo, LogoMark } from "@/components/Logo";
import community from "../../public/landing/community.webp";
import heroArt from "../../public/landing/hero-neighbour.webp";
import manWithDrill from "../../public/landing/man-with-drill.webp";
import womanGardening from "../../public/landing/woman-gardening.webp";

const NAV = [
  { href: "#top", label: "Home" },
  { href: "#featured", label: "Explore" },
  { href: "#how", label: "How it works" },
  { href: "#safety", label: "Safety" },
  { href: "#join", label: "Community" },
];

const STEPS: { icon: LucideIcon; title: string; text: string }[] = [
  { icon: Search, title: "Find an item", text: "Search for the tool or item you need from people near you." },
  { icon: CalendarRange, title: "Request & borrow", text: "Pick your dates and send a request. The lender approves it." },
  { icon: RefreshCw, title: "Return & repeat", text: "Bring it back on time. Reminders keep the loop going." },
];

const SAFETY: { icon: LucideIcon; title: string; text: string }[] = [
  { icon: ShieldCheck, title: "Lenders approve every loan", text: "Nothing leaves a home without the owner saying yes." },
  { icon: CalendarCheck, title: "No double bookings", text: "Dates are checked on the server before a loan is approved." },
  { icon: BellRing, title: "Automatic reminders", text: "Emails for every request and a nudge when something is late." },
  { icon: Lock, title: "Private by default", text: "Neighbours see first names only. Emails are never shown." },
];

const pill = "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full font-bold transition focus-visible:outline-2 focus-visible:outline-offset-2";
const irisButton = `${pill} bg-gradient-to-b from-[#7d5fff] to-[#5636e8] text-white shadow-[0_14px_30px_-12px_rgba(106,76,255,0.9)] hover:brightness-110 focus-visible:outline-white`;

// One button for both cases. A visitor gets the sign-in box and lands on `to` afterwards.
// Somebody already signed in just follows the link.
function AuthLink({ to, className, children, signUp = false }: { to: string; className: string; children: ReactNode; signUp?: boolean }) {
  const Button = signUp ? SignUpButton : SignInButton;
  return (
    <>
      <Unauthenticated>
        <Button mode="modal" forceRedirectUrl={to}>
          <button type="button" className={className}>
            {children}
          </button>
        </Button>
      </Unauthenticated>
      <Authenticated>
        <Link href={to} className={className}>
          {children}
        </Link>
      </Authenticated>
    </>
  );
}

function Stat({ icon: Icon, value, label, tint }: { icon: LucideIcon; value: number | undefined; label: string; tint: string }) {
  return (
    <div className="flex flex-col items-center gap-1.5 text-center sm:flex-row sm:gap-2.5 sm:text-left">
      <Icon aria-hidden className={`size-7 shrink-0 ${tint}`} strokeWidth={1.6} />
      <div className="leading-tight">
        <p className="text-xl font-extrabold tabular-nums">{value === undefined ? "–" : value.toLocaleString()}</p>
        <p className="text-[13px] whitespace-nowrap text-white/70">{label}</p>
      </div>
    </div>
  );
}

function Header() {
  const [scrolled, setScrolled] = useState(false);
  const [menu, setMenu] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={`fixed inset-x-0 top-0 z-40 transition-colors duration-300 ${
        scrolled || menu ? "bg-[#061a4c]/95 shadow-[0_10px_30px_-20px_rgba(0,0,0,0.8)] backdrop-blur-md" : "bg-transparent"
      }`}
    >
      <div className="mx-auto flex h-[72px] max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link href="/" aria-label="LendLoop home" className="shrink-0">
          <Logo variant="glow" />
        </Link>
        <nav aria-label="Main" className="hidden items-center gap-1 lg:flex">
          {NAV.map((n, i) => (
            <a
              key={n.href}
              href={n.href}
              className={`rounded-full px-4 py-2 text-[15px] font-semibold transition ${
                i === 0 ? "bg-iris text-white shadow-[0_8px_20px_-8px_rgba(106,76,255,0.9)]" : "text-white/80 hover:bg-white/10 hover:text-white"
              }`}
            >
              {n.label}
            </a>
          ))}
        </nav>
        <div className="flex items-center gap-2 sm:gap-3">
          <a
            href="#featured"
            onClick={() => setTimeout(() => document.getElementById("find-tool")?.focus({ preventScroll: true }), 450)}
            className="hidden size-10 place-items-center rounded-full text-white/85 hover:bg-white/10 hover:text-white sm:grid"
            aria-label="Search items"
          >
            <Search className="size-5" />
          </a>
          <AuthLoading>
            <span className="h-10 w-32 animate-pulse rounded-full bg-white/10" />
          </AuthLoading>
          <Unauthenticated>
            <SignInButton mode="modal" forceRedirectUrl="/app">
              <button type="button" className={`${pill} h-10 border border-white/35 px-5 text-sm text-white hover:bg-white/10 max-sm:hidden`}>
                Log in
              </button>
            </SignInButton>
            <SignUpButton mode="modal" forceRedirectUrl="/app">
              <button type="button" className={`${irisButton} h-10 px-4 text-sm sm:px-5`}>
                Sign up
              </button>
            </SignUpButton>
          </Unauthenticated>
          <Authenticated>
            <Link href="/app" className={`${irisButton} h-10 px-5 text-sm max-sm:hidden`}>
              Dashboard <ArrowRight aria-hidden className="size-4" />
            </Link>
            <UserButton />
          </Authenticated>
          <button
            type="button"
            onClick={() => setMenu((m) => !m)}
            className="grid size-10 place-items-center rounded-full text-white ring-1 ring-white/25 hover:bg-white/10 lg:hidden"
            aria-label={menu ? "Close menu" : "Open menu"}
            aria-expanded={menu}
            aria-controls="mobile-menu"
          >
            {menu ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </div>
      </div>
      {menu && (
        <nav id="mobile-menu" aria-label="Mobile" className="border-t border-white/10 px-4 pt-2 pb-6 lg:hidden">
          <ul className="mx-auto grid max-w-sm gap-1 text-center">
            {NAV.map((n) => (
              <li key={n.href}>
                <a href={n.href} onClick={() => setMenu(false)} className="block rounded-xl px-4 py-3 text-base font-semibold text-white/90 hover:bg-white/10">
                  {n.label}
                </a>
              </li>
            ))}
          </ul>
          <div className="mx-auto mt-3 grid max-w-sm grid-cols-2 gap-3 sm:hidden">
            <Unauthenticated>
              <SignInButton mode="modal" forceRedirectUrl="/app">
                <button type="button" className={`${pill} h-11 border border-white/35 text-sm text-white`}>
                  Log in
                </button>
              </SignInButton>
              <SignUpButton mode="modal" forceRedirectUrl="/app">
                <button type="button" className={`${irisButton} h-11 text-sm`}>
                  Create account
                </button>
              </SignUpButton>
            </Unauthenticated>
            <Authenticated>
              <Link href="/app" className={`${irisButton} col-span-2 h-11 text-sm`}>
                Open your dashboard <ArrowRight aria-hidden className="size-4" />
              </Link>
            </Authenticated>
          </div>
        </nav>
      )}
    </header>
  );
}

function PhotoCard({ src, alt, title, text, position }: { src: StaticImageData; alt: string; title: string; text: string; position: string }) {
  return (
    <figure className="group relative aspect-[4/3] overflow-hidden rounded-[28px] shadow-[0_30px_60px_-30px_rgba(17,20,90,0.6)] sm:aspect-[4/5]">
      <Image
        src={src}
        alt={alt}
        fill
        sizes="(min-width: 1024px) 400px, (min-width: 640px) 50vw, 100vw"
        className={`object-cover transition duration-700 group-hover:scale-105 ${position}`}
      />
      <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-[#0b0f3a]/85 via-[#0b0f3a]/15 to-transparent" />
      <figcaption className="absolute inset-x-0 bottom-0 p-6 text-center text-white">
        <span className="block text-xl font-extrabold">{title}</span>
        <span className="mx-auto mt-2 block h-1 w-12 rounded-full bg-gradient-to-r from-[#7d5fff] to-[#f0abfc]" />
        <span className="mt-2 block text-sm text-white/85">{text}</span>
      </figcaption>
    </figure>
  );
}

function FooterColumn({ title, children, className = "" }: { title: string; children: ReactNode; className?: string }) {
  return (
    <div className={className}>
      <p className="text-sm font-bold tracking-wide text-white">{title}</p>
      <div className="mt-4 flex flex-col items-center gap-2.5 text-sm lg:items-start">{children}</div>
    </div>
  );
}

export default function Home() {
  const tools = useQuery(api.tools.listPublic);
  const stats = useQuery(api.tools.publicStats);

  return (
    <div className="bg-home min-h-screen text-ink">
      <Header />

      <main>
        {/* Hero */}
        <section id="top" className="hero-night relative overflow-hidden text-white">
          <div aria-hidden className="hero-dots absolute inset-0" />
          {/* glowing arcs */}
          <svg aria-hidden className="absolute -top-24 -left-40 h-[560px] w-[760px] opacity-50" viewBox="0 0 760 560" fill="none">
            <defs>
              <linearGradient id="arc" x1="0" x2="1">
                <stop offset="0" stopColor="#4f8bff" stopOpacity="0" />
                <stop offset="0.6" stopColor="#7d5fff" stopOpacity="0.8" />
                <stop offset="1" stopColor="#b9a6ff" stopOpacity="0" />
              </linearGradient>
            </defs>
            <ellipse cx="380" cy="280" rx="360" ry="200" stroke="url(#arc)" strokeWidth="1.2" />
            <ellipse cx="380" cy="300" rx="300" ry="150" stroke="url(#arc)" strokeWidth="0.8" />
          </svg>

          <div className="relative mx-auto grid max-w-7xl items-end gap-6 px-4 pt-28 sm:px-6 lg:grid-cols-[0.9fr_1.3fr] lg:pt-24">
            <div className="pb-6 text-center lg:pb-32 lg:text-left">
              <p className="inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-1.5 text-sm font-semibold ring-1 ring-white/20 backdrop-blur">
                <Sprout aria-hidden className="size-4 text-[#6ee7a8]" /> Borrow <span className="text-white/50">•</span> Lend <span className="text-white/50">•</span> Share
              </p>
              <h1 className="mt-6 text-[44px] leading-[1.02] font-extrabold tracking-[-0.03em] sm:text-[60px] xl:text-[68px]">
                Borrow Smarter.
                <br />
                Lend{" "}
                <span className="relative inline-block bg-gradient-to-r from-[#a68bff] via-[#c3b3ff] to-[#8f7bff] bg-clip-text text-transparent">
                  Easier.
                  <svg aria-hidden className="absolute -bottom-3 left-0 h-4 w-full" viewBox="0 0 200 16" preserveAspectRatio="none" fill="none">
                    <path d="M3 11 C 50 3, 120 2, 197 9" stroke="url(#swoosh)" strokeWidth="4" strokeLinecap="round" />
                    <defs>
                      <linearGradient id="swoosh" x1="0" x2="1">
                        <stop offset="0" stopColor="#7d5fff" />
                        <stop offset="1" stopColor="#f0abfc" />
                      </linearGradient>
                    </defs>
                  </svg>
                </span>
              </h1>
              <p className="mx-auto mt-7 max-w-[30rem] text-lg leading-relaxed text-white/80 lg:mx-0">
                Access the tools, equipment and everyday items you need, from people in your community.
              </p>
              <div className="mx-auto mt-8 flex max-w-xs flex-col gap-3 sm:max-w-none sm:flex-row sm:justify-center lg:justify-start">
                <a href="#featured" className={`${irisButton} h-[52px] px-7 text-base`}>
                  <Search aria-hidden className="size-5" /> Explore items <ArrowRight aria-hidden className="size-4" />
                </a>
                <AuthLink to="/app/listings" className={`${pill} h-[52px] bg-white px-7 text-base text-[#0f1240] shadow-lg hover:bg-iris-50`}>
                  <Plus aria-hidden className="size-5" /> List your item
                </AuthLink>
              </div>
              <div className="mx-auto mt-10 grid max-w-sm grid-cols-3 gap-2 sm:flex sm:max-w-none sm:flex-wrap sm:items-center sm:justify-center sm:gap-x-5 sm:gap-y-4 lg:justify-start xl:gap-x-7">
                <Stat icon={UsersRound} value={stats?.neighbours} label="Neighbours" tint="text-[#a5b4fc]" />
                <span aria-hidden className="hidden h-10 w-px bg-white/15 sm:block" />
                <Stat icon={Boxes} value={stats?.tools} label="Items available" tint="text-[#a5b4fc]" />
                <span aria-hidden className="hidden h-10 w-px bg-white/15 sm:block" />
                <Stat icon={Recycle} value={stats?.loans} label="Loans arranged" tint="text-[#4ade80]" />
              </div>
            </div>

            <div className="relative -mx-4 w-[calc(100%+2rem)] max-w-[720px] self-end sm:mx-auto sm:w-full lg:-mr-10 lg:w-[calc(100%+2.5rem)] lg:max-w-none xl:-mr-20 xl:w-[calc(100%+5rem)]">
              <div aria-hidden className="absolute inset-x-10 top-16 bottom-0 rounded-full bg-[#6a4cff]/30 blur-3xl" />
              <Image
                src={heroArt}
                alt="A neighbour in a LendLoop hoodie smiling at her phone, with a power drill, camping tent, projector and step ladder ready to borrow"
                preload
                sizes="(min-width: 1024px) 840px, 100vw"
                className="fade-art relative h-auto w-full"
              />
            </div>
          </div>

          {/* curved bottom edge */}
          <svg aria-hidden className="absolute bottom-0 left-0 h-16 w-full sm:h-24" viewBox="0 0 1440 96" preserveAspectRatio="none">
            <path d="M0 96 V56 C 320 96 560 18 900 30 C 1140 38 1300 70 1440 40 V96 Z" fill="#f8f7fd" />
          </svg>
        </section>

        <CategoriesAndFeatured tools={tools} />

        {/* How it works */}
        <section id="how" className="relative mx-auto max-w-7xl scroll-mt-24 px-4 pt-24 pb-10 sm:px-6" aria-labelledby="how-title">
          <svg aria-hidden className="absolute top-10 right-0 left-0 -z-0 h-64 w-full opacity-60" viewBox="0 0 1200 260" preserveAspectRatio="none" fill="none">
            <path d="M0 200 C 220 120 380 250 620 170 S 1000 60 1200 120" stroke="#e4ddff" strokeWidth="2" />
            <path d="M0 230 C 260 160 420 270 660 200 S 1020 100 1200 160" stroke="#efeaff" strokeWidth="2" />
          </svg>
          <div className="relative grid items-center gap-12 lg:grid-cols-[1.35fr_1fr]">
            <div>
              <h2 id="how-title" className="text-center text-[30px] font-extrabold tracking-tight text-[#0f1240] sm:text-[34px]">
                How it works
              </h2>
              <ol className="relative mt-10 grid gap-10 sm:grid-cols-3 sm:gap-6">
                <svg aria-hidden className="absolute top-8 right-[16%] left-[16%] hidden h-8 sm:block" viewBox="0 0 400 32" preserveAspectRatio="none" fill="none">
                  <path d="M0 18 C 50 34 90 2 140 14 S 200 30 200 16 S 260 0 300 14 S 370 30 400 16" stroke="#8f7bff" strokeWidth="2" strokeDasharray="6 7" />
                </svg>
                {STEPS.map((s, i) => (
                  <li key={s.title} className="relative text-center">
                    <div className="relative mx-auto grid size-[84px] place-items-center rounded-[26px] bg-gradient-to-b from-[#f1edff] to-[#e1d8ff] text-iris-600 shadow-[0_14px_30px_-16px_rgba(86,54,232,0.7)] ring-1 ring-white">
                      <s.icon aria-hidden className="size-9" strokeWidth={1.8} />
                      <span className="absolute -bottom-1.5 -left-1.5 grid size-8 place-items-center rounded-full bg-gradient-to-b from-[#7d5fff] to-[#5636e8] text-sm font-extrabold text-white ring-4 ring-[#f8f7fd]">
                        {i + 1}
                      </span>
                    </div>
                    <h3 className="mt-5 text-lg font-extrabold text-[#0f1240]">{s.title}</h3>
                    <p className="mx-auto mt-1.5 max-w-[15rem] text-[15px] leading-relaxed text-muted">{s.text}</p>
                  </li>
                ))}
              </ol>
            </div>

            <figure className="relative mx-auto w-full max-w-[460px]">
              <div aria-hidden className="absolute inset-0 translate-x-3 translate-y-3 rounded-[28px] bg-gradient-to-br from-[#8f7bff] to-[#5636e8]" />
              <div className="relative overflow-hidden rounded-[28px] shadow-[0_30px_60px_-30px_rgba(17,20,90,0.6)]">
                <Image src={community} alt="A neighbour smiling as a loan request is approved on her phone" sizes="460px" className="h-auto w-full" />
                <div aria-hidden className="absolute inset-0 bg-gradient-to-r from-[#0b0f3a]/75 via-[#0b0f3a]/25 to-transparent" />
                <figcaption className="absolute inset-y-0 left-0 flex max-w-[64%] flex-col justify-center p-5 text-white sm:max-w-[58%] sm:p-7">
                  <span className="text-lg leading-tight font-extrabold sm:text-2xl">LendLoop in your community</span>
                  <span className="mt-2 h-1 w-16 rounded-full bg-gradient-to-r from-[#7d5fff] to-[#f0abfc]" />
                  <span className="mt-3 text-xs text-white/80 sm:text-sm">Approved by the lender, reminded automatically, returned on time.</span>
                </figcaption>
              </div>
            </figure>
          </div>
        </section>

        {/* Neighbours */}
        <section className="mx-auto max-w-7xl px-4 pt-14 pb-6 sm:px-6" aria-labelledby="neighbours-title">
          <div className="text-center">
            <h2 id="neighbours-title" className="text-[30px] font-extrabold tracking-tight text-[#0f1240] sm:text-[34px]">
              Made for every neighbour
            </h2>
            <p className="mx-auto mt-2 max-w-xl text-muted">From weekend repairs to garden days, what you need is usually a few doors away.</p>
          </div>
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-[1fr_1.05fr_1fr]">
            <PhotoCard
              src={manWithDrill}
              alt="A smiling neighbour fixing a timber wall with a cordless drill"
              title="Fix it this weekend"
              text="Borrow the drill for the one job that needs it."
              position="object-[38%_center]"
            />
            <div className="relative order-first flex flex-col items-center justify-center overflow-hidden rounded-[28px] bg-[linear-gradient(160deg,#141a6b_0%,#3b2aa8_55%,#6a4cff_100%)] px-7 py-10 text-center text-white shadow-[0_30px_60px_-30px_rgba(17,20,90,0.7)] sm:col-span-2 lg:order-none lg:col-span-1">
              <div aria-hidden className="hero-dots absolute inset-0 opacity-70" />
              <div aria-hidden className="absolute -top-16 -right-16 size-48 rounded-full border-[22px] border-white/10" />
              <LogoMark variant="glow" className="relative h-12 w-auto" />
              <h3 className="relative mt-5 text-2xl leading-tight font-extrabold">Every home has something worth sharing</h3>
              <p className="relative mt-3 max-w-xs text-sm leading-relaxed text-white/80">
                List what you rarely use. Borrow what you only need once. Your street keeps the rest in the loop.
              </p>
              <AuthLink to="/app" signUp className={`${pill} relative mt-7 h-12 bg-white px-7 text-[15px] text-iris-600 shadow-lg hover:bg-iris-50`}>
                Start sharing <ArrowRight aria-hidden className="size-4" />
              </AuthLink>
            </div>
            <PhotoCard
              src={womanGardening}
              alt="A smiling neighbour in a sun hat tending flowers in her garden"
              title="Grow it together"
              text="Share garden tools when the season starts."
              position="object-[22%_center]"
            />
          </div>
        </section>

        {/* Safety */}
        <section id="safety" className="mx-auto max-w-7xl scroll-mt-24 px-4 pt-10 pb-20 sm:px-6" aria-labelledby="safety-title">
          <div className="mb-8 text-center">
            <h2 id="safety-title" className="text-[30px] font-extrabold tracking-tight text-[#0f1240] sm:text-[34px]">
              Safe by design
            </h2>
            <p className="mx-auto mt-2 max-w-xl text-muted">Every loan is approved by its owner, checked for clashes and followed up automatically.</p>
          </div>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {SAFETY.map((f) => (
              <li
                key={f.title}
                className="flex flex-col items-center rounded-2xl bg-white px-5 py-7 text-center shadow-[0_10px_30px_-20px_rgba(17,20,90,0.4)] ring-1 ring-[#ece9fb] transition hover:-translate-y-0.5"
              >
                <span className="grid size-14 place-items-center rounded-2xl bg-gradient-to-b from-[#f1edff] to-[#e1d8ff] text-iris-600">
                  <f.icon aria-hidden className="size-6" />
                </span>
                <p className="mt-4 font-bold text-[#0f1240]">{f.title}</p>
                <p className="mt-1.5 max-w-[16rem] text-sm leading-relaxed text-muted">{f.text}</p>
              </li>
            ))}
          </ul>

          <div className="mt-16 mb-8 text-center">
            <h2 className="text-[26px] font-extrabold tracking-tight text-[#0f1240] sm:text-[30px]">Stay safe when you share</h2>
            <p className="mx-auto mt-2 max-w-xl text-muted">
              We protect your account and your loans. These simple habits protect you when you meet in person.
            </p>
          </div>
          <SafetyTips />
        </section>

        {/* Join band */}
        <section id="join" className="relative scroll-mt-24 overflow-hidden bg-[linear-gradient(100deg,#141a6b_0%,#2c2399_45%,#5636e8_100%)] text-white">
          <svg aria-hidden className="absolute top-0 left-0 h-12 w-full sm:h-16" viewBox="0 0 1440 64" preserveAspectRatio="none">
            <path d="M0 0 H1440 V18 C 1180 60 900 4 620 26 C 380 44 180 52 0 22 Z" fill="#f8f7fd" />
          </svg>
          <div aria-hidden className="absolute -bottom-24 -left-16 size-64 rounded-full border-[28px] border-[#7d5fff]/40" />
          <div aria-hidden className="absolute -top-10 -right-20 size-72 rounded-full border-[34px] border-[#8f7bff]/30" />
          <div aria-hidden className="hero-dots absolute inset-0 opacity-60" />
          <div className="relative mx-auto flex max-w-7xl flex-col items-center gap-8 px-4 pt-20 pb-14 text-center sm:px-6 lg:flex-row lg:text-left">
            <div className="flex flex-col items-center gap-5 sm:flex-row">
              <LogoMark variant="glow" className="h-14 w-auto shrink-0" />
              <div>
                <h2 className="text-[26px] font-extrabold tracking-tight sm:text-[30px]">Join the LendLoop community</h2>
                <p className="mt-1 text-white/75">
                  Share resources <span className="text-white/40">•</span> Save money <span className="text-white/40">•</span> Support your neighbours
                </p>
              </div>
            </div>
            <span aria-hidden className="hidden h-14 w-px bg-white/20 lg:block" />
            <div className="flex items-center gap-3">
              <div className="flex -space-x-3" aria-hidden>
                {["from-[#4f8bff] to-[#6a4cff]", "from-[#a68bff] to-[#6a4cff]", "from-[#34d399] to-[#0ea5e9]"].map((g) => (
                  <span key={g} className={`grid size-11 place-items-center rounded-full bg-gradient-to-br ${g} ring-[3px] ring-[#2c2399]`}>
                    <UsersRound className="size-5 text-white" />
                  </span>
                ))}
              </div>
              <p className="text-sm leading-tight">
                <span className="block text-base font-bold">{stats ? stats.neighbours.toLocaleString() : "–"} neighbours</span>
                <span className="text-white/70">already on LendLoop</span>
              </p>
            </div>
            <div className="lg:ml-auto">
              <AuthLink to="/app" signUp className={`${pill} h-[52px] bg-white px-7 text-base text-iris-600 shadow-xl hover:bg-iris-50`}>
                Create free account <ArrowRight aria-hidden className="size-4" />
              </AuthLink>
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-night-950 text-white/65">
        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-x-6 gap-y-10 px-4 py-14 text-center sm:px-6 md:grid-cols-3 lg:grid-cols-[1.5fr_1fr_1fr_1fr] lg:text-left">
          <div className="col-span-2 flex flex-col items-center md:col-span-3 lg:col-span-1 lg:items-start">
            <Logo variant="glow" />
            <p className="mt-4 max-w-xs text-sm leading-relaxed">Borrow from your neighbours, lend what you rarely use, and keep good things in use for longer.</p>
            <div className="mt-5 flex flex-wrap justify-center gap-2 lg:justify-start">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.06] px-3 py-1 text-xs ring-1 ring-white/10">
                <ShieldCheck aria-hidden className="size-3.5 text-[#6ee7a8]" /> Secure sign-in
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.06] px-3 py-1 text-xs ring-1 ring-white/10">
                <Lock aria-hidden className="size-3.5 text-[#a5b4fc]" /> Private by default
              </span>
            </div>
          </div>
          <FooterColumn title="Explore">
            <a href="#featured" className="hover:text-white">
              Featured items
            </a>
            <a href="#how" className="hover:text-white">
              How it works
            </a>
            <a href="#join" className="hover:text-white">
              Community
            </a>
            <ToBrowse className="hover:text-white">Browse all items</ToBrowse>
          </FooterColumn>
          <FooterColumn title="Trust & safety">
            <a href="#safety" className="hover:text-white">
              Lender approval
            </a>
            <a href="#safety" className="hover:text-white">
              No double bookings
            </a>
            <a href="#safety" className="hover:text-white">
              Automatic reminders
            </a>
            <a href="#safety" className="hover:text-white">
              Your privacy
            </a>
          </FooterColumn>
          <FooterColumn title="Get started" className="col-span-2 md:col-span-1">
            <AuthLink to="/app" signUp className="hover:text-white">
              Create a free account
            </AuthLink>
            <AuthLink to="/app" className="hover:text-white">
              Log in
            </AuthLink>
            <AuthLink to="/app/listings" className="hover:text-white">
              List an item
            </AuthLink>
          </FooterColumn>
        </div>
        <div className="border-t border-white/10">
          <div className="mx-auto flex max-w-7xl flex-col items-center gap-2 px-4 py-5 text-center text-xs text-white/45 sm:px-6 md:flex-row md:justify-between">
            <p>© LendLoop. Borrow, lend, share.</p>
            <p>Secure sign-in by Clerk · Data in Convex · Email notifications by n8n</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
