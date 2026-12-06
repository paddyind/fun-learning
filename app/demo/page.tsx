import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, CircleDot, Clock, Layers, MessageSquareHeart, Sparkles } from "lucide-react";
import Footer from "@/components/Footer";
import ThemeToggle from "@/components/ThemeToggle";
import DemoTour from "@/components/demo/DemoTour";
import FeedbackForm from "@/components/demo/FeedbackForm";
import { DEMO_EDITION, DEMO_PHASES, FEEDBACK_HIGHLIGHTS, type PhaseStatus } from "@/lib/demo";

export const metadata: Metadata = {
  title: "Product tour · Fun Learning",
  description: "What Fun Learning does today, what's coming next, and a place to tell us what matters to you.",
};

const STATUS: Record<PhaseStatus, { label: string; icon: typeof CheckCircle2; className: string }> = {
  done: { label: "Built", icon: CheckCircle2, className: "bg-xp/15 text-xp" },
  now: { label: "In progress", icon: CircleDot, className: "bg-brand/15 text-brand" },
  next: { label: "Next", icon: Clock, className: "bg-streak/15 text-streak" },
  later: { label: "Later", icon: Sparkles, className: "bg-encourage/15 text-encourage" },
};

/**
 * Public product tour: sample data only, safe to show anyone (see lib/demo.ts).
 * `?play=1` starts the tour on load (used for live demos and the recorded video).
 */
export default function DemoPage({ searchParams }: { searchParams: { play?: string } }) {
  return (
    <main className="min-h-screen bg-gradient-to-b from-brand-light/20 to-background dark:from-brand/10">
      <div className="mx-auto max-w-5xl px-6 py-10">
        <div className="flex items-center justify-between">
          <Link href="/" className="flex items-center gap-1 text-sm font-semibold text-brand">
            <ArrowLeft size={16} /> Fun Learning
          </Link>
          <ThemeToggle />
        </div>

        <header className="mt-8 text-center">
          <p className="font-heading text-sm font-bold uppercase tracking-wide text-brand">{DEMO_EDITION.label}</p>
          <h1 className="mt-2 font-heading text-4xl font-bold text-foreground sm:text-5xl">
            Practice from your child&apos;s own school books
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-lg text-muted">
            Fun Learning turns every chapter of the books your child already uses into practice that adapts to them,
            and shows parents what needs work before a test.
          </p>
        </header>

        <div className="mt-10">
          <DemoTour autoStart={searchParams?.play === "1"} />
        </div>

        <section className="mt-16">
          <h2 className="font-heading text-3xl font-bold text-foreground">Where we are</h2>
          <p className="mt-2 text-muted">Built step by step, with a family using it for real schoolwork.</p>
          <ol className="mt-6 grid gap-4 md:grid-cols-2">
            {DEMO_PHASES.map((p) => {
              const s = STATUS[p.status];
              return (
                <li key={p.id} className="rounded-3xl bg-surface p-6 shadow-sm ring-1 ring-line">
                  <span className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold ${s.className}`}>
                    <s.icon size={14} /> {s.label}
                  </span>
                  <h3 className="mt-3 font-heading text-xl font-bold text-foreground">{p.name}</h3>
                  <p className="mt-1 text-sm text-muted">{p.summary}</p>
                  <ul className="mt-3 space-y-1 text-sm text-foreground">
                    {p.highlights.map((h) => (
                      <li key={h} className="flex gap-2">
                        <span className="text-brand">•</span> {h}
                      </li>
                    ))}
                  </ul>
                </li>
              );
            })}
          </ol>
        </section>

        <section className="mt-16 rounded-3xl bg-surface p-6 ring-1 ring-line sm:p-8">
          <h2 className="font-heading text-2xl font-bold text-foreground">You asked, we planned</h2>
          {FEEDBACK_HIGHLIGHTS.length === 0 ? (
            <p className="mt-2 text-muted">
              This is the first round. What you tell us below shapes the next phase, and shows up here in the next tour.
            </p>
          ) : (
            <ul className="mt-4 space-y-3">
              {FEEDBACK_HIGHLIGHTS.map(({ said, plan }) => (
                <li key={said} className="rounded-2xl bg-surface-muted p-4">
                  <p className="font-semibold text-foreground">&ldquo;{said}&rdquo;</p>
                  <p className="mt-1 text-sm text-muted">{plan}</p>
                </li>
              ))}
            </ul>
          )}
        </section>

        <Link
          href="/architecture"
          className="mt-8 flex items-center gap-4 rounded-3xl bg-surface p-5 ring-1 ring-line transition hover:ring-brand"
        >
          <Layers className="shrink-0 text-brand" size={28} />
          <div>
            <p className="font-heading font-bold text-foreground">Under the hood: how it&apos;s built</p>
            <p className="text-sm text-muted">
              The architecture at a glance, and answers on security, privacy, where data lives, uptime and cost.
            </p>
          </div>
        </Link>

        <section id="feedback" className="mt-16 scroll-mt-8">
          <div className="flex items-center gap-2">
            <MessageSquareHeart className="text-encourage" size={28} />
            <h2 className="font-heading text-3xl font-bold text-foreground">Tell us what you think</h2>
          </div>
          <p className="mt-2 text-muted">Two minutes, all optional. Every answer is read.</p>
          <div className="mt-6">
            <FeedbackForm />
          </div>
        </section>
      </div>
      <Footer />
    </main>
  );
}
