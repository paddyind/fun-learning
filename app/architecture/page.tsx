import type { Metadata } from "next";
import Link from "next/link";
import {
  Activity,
  ArrowLeft,
  Building2,
  Cloud,
  Coins,
  Globe2,
  Home,
  KeyRound,
  LifeBuoy,
  Lock,
  MessageSquareHeart,
  PlayCircle,
  Plug,
  ServerCog,
  ShieldCheck,
} from "lucide-react";
import Footer from "@/components/Footer";
import ThemeToggle from "@/components/ThemeToggle";

export const metadata: Metadata = {
  title: "How it's built · Fun Learning",
  description: "Fun Learning's architecture at a glance: security, children's privacy, data residency, availability, operations and cost.",
};

type Status = "today" | "next" | "planned";

const BADGE: Record<Status, { label: string; className: string }> = {
  today: { label: "Today", className: "bg-xp/15 text-xp" },
  next: { label: "Next", className: "bg-streak/15 text-streak" },
  planned: { label: "Planned", className: "bg-surface-muted text-muted" },
};

/** Same four tiers as docs/solution-architecture.md §7. One app image runs in all of them. */
const TIERS: { icon: typeof Home; name: string; who: string; detail: string; status: Status }[] = [
  {
    icon: Home,
    name: "Family home",
    who: "One family",
    detail: "Runs on a home computer and serves phones on the home Wi-Fi. Data in a secure cloud database.",
    status: "today",
  },
  {
    icon: Cloud,
    name: "Hosted",
    who: "Families who sign up online",
    detail: "One cloud region, HTTPS, automatic scaling across zones, point-in-time recovery and daily backups.",
    status: "planned",
  },
  {
    icon: Globe2,
    name: "Regional",
    who: "Families in several countries",
    detail: "A separate stack per region (India, EU, US). Each family's data stays in its region.",
    status: "planned",
  },
  {
    icon: Building2,
    name: "Dedicated",
    who: "A school, chain or district",
    detail: "Its own cloud project, the school's own sign-in, and monitoring in the school's own tools.",
    status: "planned",
  },
];

const QUESTIONS: { icon: typeof Lock; q: string; a: string; status: Status }[] = [
  {
    icon: ShieldCheck,
    q: "Is my child's data safe?",
    a: "Children sign in with a username, no email. Each child's records are visible only to them and their linked parents: the database refuses everything else by default, and the server checks ownership again. Photos are never stored.",
    status: "today",
  },
  {
    icon: Lock,
    q: "Children's privacy",
    a: "No ads, no tracking, no selling data. Parents link and see their children. Built with India's DPDP Act, COPPA and the UK Children's Code in mind; consent and export/delete flows come before other families join.",
    status: "next",
  },
  {
    icon: Globe2,
    q: "Where is the data stored?",
    a: "Google Cloud Firestore, encrypted at rest. Hosted stacks are created per region, so a family in India stays in India (Mumbai) and a family in Europe stays in the EU.",
    status: "planned",
  },
  {
    icon: KeyRound,
    q: "Can our school use its own sign-in?",
    a: "The sign-in layer is standard OpenID Connect, so Google Workspace and Microsoft school accounts can be connected without changing the app.",
    status: "planned",
  },
  {
    icon: LifeBuoy,
    q: "What if something goes down?",
    a: "Practice needs no AI, so it keeps working when an AI service is down. Hosted: several zones with automatic failover, recovery to any minute of the last week, and daily backups.",
    status: "planned",
  },
  {
    icon: Activity,
    q: "How is it monitored?",
    a: "Health checks, logs and uptime probes today; metrics, traces and alerts against service-level objectives before hosting. It plugs into your own monitoring through OpenTelemetry, or runs without it.",
    status: "today",
  },
  {
    icon: ServerCog,
    q: "How is it operated?",
    a: "Every change is checked automatically (lint, types, tests, build) and ships as one container image for every tier. Runbooks cover bring-up, updates and backups; staged releases with rollback come with hosting.",
    status: "today",
  },
  {
    icon: Coins,
    q: "What does it cost to run?",
    a: "A family at home: about nothing. Hosted: cents per family per month for the platform. AI is the variable part, used only on demand, metered and shown to parents, with included credits or your own AI account.",
    status: "planned",
  },
];

const STANDARDS = ["OpenID Connect", "OAuth 2.0", "Containers", "OpenTelemetry", "Prometheus", "Firestore security rules", "Capacitor (Android, iOS)", "JSON content packs"];

export default function ArchitecturePage() {
  return (
    <main className="min-h-screen bg-gradient-to-b from-brand-light/20 to-background dark:from-brand/10">
      <div className="mx-auto max-w-6xl px-6 py-10">
        <div className="flex items-center justify-between">
          <Link href="/demo" className="flex items-center gap-1 text-sm font-semibold text-brand">
            <ArrowLeft size={16} /> Product tour
          </Link>
          <ThemeToggle />
        </div>

        <header className="mt-8 text-center">
          <p className="font-heading text-sm font-bold uppercase tracking-wide text-brand">Under the hood</p>
          <h1 className="mt-2 font-heading text-4xl font-bold text-foreground sm:text-5xl">How Fun Learning is built</h1>
          <p className="mx-auto mt-4 max-w-2xl text-lg text-muted">
            One app that runs at a family&apos;s home today and grows into hosted, regional and school deployments without
            a rewrite. Privacy for children comes first.
          </p>
        </header>

        <section className="mt-10 rounded-3xl bg-white p-3 shadow-sm ring-1 ring-line sm:p-4">
          <a href="/architecture/hld.svg" target="_blank" rel="noreferrer" className="block overflow-x-auto">
            {/* eslint-disable-next-line @next/next/no-img-element -- a static SVG, no optimisation needed */}
            <img
              src="/architecture/hld.svg"
              alt="High-level architecture: channels, edge, the Next.js application, platform services (identity, AI, jobs) and data, with the content pipeline and cross-cutting security, observability, CI/CD and environments. Each part is marked live, next or planned."
              className="min-w-[900px] w-full"
            />
          </a>
          <p className="px-2 pb-1 pt-2 text-center text-xs text-slate-500">
            Tap the diagram to open it full size. Green: live today · orange: next · grey dashed: planned.
          </p>
        </section>

        <section className="mt-16">
          <h2 className="font-heading text-3xl font-bold text-foreground">One app, four ways to run it</h2>
          <p className="mt-2 text-muted">The same container image in every case; only the configuration changes.</p>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {TIERS.map((t) => (
              <div key={t.name} className="rounded-3xl bg-surface p-6 shadow-sm ring-1 ring-line">
                <div className="flex items-center justify-between">
                  <t.icon className="text-brand" size={28} />
                  <span className={`rounded-full px-3 py-1 text-xs font-bold ${BADGE[t.status].className}`}>
                    {BADGE[t.status].label}
                  </span>
                </div>
                <h3 className="mt-3 font-heading text-xl font-bold text-foreground">{t.name}</h3>
                <p className="text-sm font-semibold text-brand">{t.who}</p>
                <p className="mt-2 text-sm text-muted">{t.detail}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="mt-16">
          <h2 className="font-heading text-3xl font-bold text-foreground">Questions customers ask</h2>
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            {QUESTIONS.map((x) => (
              <div key={x.q} className="rounded-3xl bg-surface p-6 shadow-sm ring-1 ring-line">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <x.icon className="shrink-0 text-brand" size={22} />
                    <h3 className="font-heading text-lg font-bold text-foreground">{x.q}</h3>
                  </div>
                  <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold ${BADGE[x.status].className}`}>
                    {BADGE[x.status].label}
                  </span>
                </div>
                <p className="mt-2 text-sm text-muted">{x.a}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="mt-16 rounded-3xl bg-surface p-6 ring-1 ring-line sm:p-8">
          <div className="flex items-center gap-2">
            <Plug className="text-brand" size={24} />
            <h2 className="font-heading text-2xl font-bold text-foreground">Bring your own</h2>
          </div>
          <p className="mt-2 text-muted">
            Sign-in, AI, monitoring and where the books come from are plug-in modules behind open standards, so a school or
            partner can use what they already have.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            {STANDARDS.map((s) => (
              <span key={s} className="rounded-full bg-surface-muted px-3 py-1 text-sm font-semibold text-foreground ring-1 ring-line">
                {s}
              </span>
            ))}
          </div>
        </section>

        <div className="mt-12 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Link
            href="/demo?play=1"
            className="flex min-h-[56px] items-center gap-2 rounded-2xl bg-brand px-6 font-heading text-lg font-bold text-white shadow-sm transition hover:bg-brand-dark"
          >
            <PlayCircle size={22} /> Watch the tour
          </Link>
          <Link
            href="/demo#feedback"
            className="flex min-h-[56px] items-center gap-2 rounded-2xl bg-surface px-6 font-heading text-lg font-bold text-foreground ring-1 ring-line transition hover:ring-brand"
          >
            <MessageSquareHeart size={22} className="text-encourage" /> Give feedback
          </Link>
        </div>
      </div>
      <Footer />
    </main>
  );
}
