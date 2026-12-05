import type { LucideIcon } from "lucide-react";
import { Check, KeyRound, MapPin } from "lucide-react";

// The app can check dates and permissions, but it cannot stand at the door when two
// neighbours meet. So I wrote the advice down in plain words and I show it on the
// homepage for visitors and again on the dashboard for people who are about to borrow.

const GROUPS: { icon: LucideIcon; title: string; lead: string; tips: string[] }[] = [
  {
    icon: MapPin,
    title: "When you meet a neighbour",
    lead: "Collect and return tools the safe way.",
    tips: [
      "Meet at a place you both know, like the front door, a shop or a busy street corner.",
      "Do not go to a place you do not know to collect a tool. Ask to meet somewhere public.",
      "Go in daylight and tell somebody at home where you are going. Take a friend the first time.",
      "Look at the tool together before you take it, and take a photo of how it looks.",
      "Only hand over a tool after you approved the request in LendLoop, so there is a record.",
      "LendLoop is free. Do not send money or bank details to anybody for a loan.",
    ],
  },
  {
    icon: KeyRound,
    title: "Protect your account",
    lead: "So nobody can borrow in your name.",
    tips: [
      "Use a strong password that you do not use on any other site.",
      "Sign out when you use a shared phone or computer.",
      "Open Manage account from your profile picture to see the devices signed in, and remove any you do not know.",
      "We will never ask for your password by email or message. Do not share it with anybody.",
      "Check My requests often. If you see a request you did not make, cancel it and change your password.",
      "Open LendLoop by typing the address yourself. Be careful with links that ask you to sign in.",
    ],
  },
];

export function SafetyTips({ compact = false }: { compact?: boolean }) {
  return (
    <div className={`grid gap-5 ${compact ? "lg:grid-cols-2" : "md:grid-cols-2"}`}>
      {GROUPS.map((g) => (
        <article
          key={g.title}
          className={
            compact
              ? "rounded-2xl border border-line bg-paper p-5"
              : "rounded-3xl bg-white p-6 shadow-[0_10px_30px_-20px_rgba(17,20,90,0.4)] ring-1 ring-[#ece9fb] sm:p-8"
          }
        >
          <div className="flex flex-col items-center text-center">
            <span className={`grid size-12 place-items-center rounded-2xl ${compact ? "bg-brand-50 text-brand" : "bg-gradient-to-b from-[#f1edff] to-[#e1d8ff] text-iris-600"}`}>
              <g.icon aria-hidden className="size-6" />
            </span>
            <h3 className={`mt-3 font-extrabold ${compact ? "text-base text-brand-900" : "text-xl text-[#0f1240]"}`}>{g.title}</h3>
            <p className="mt-1 text-sm text-muted">{g.lead}</p>
          </div>
          <ul className="mt-5 space-y-3">
            {(compact ? g.tips.slice(0, 4) : g.tips).map((tip) => (
              <li key={tip} className="flex gap-3 text-sm leading-relaxed text-ink">
                <Check aria-hidden className={`mt-0.5 size-4 shrink-0 ${compact ? "text-ok" : "text-[#22a559]"}`} strokeWidth={3} />
                {tip}
              </li>
            ))}
          </ul>
        </article>
      ))}
    </div>
  );
}
