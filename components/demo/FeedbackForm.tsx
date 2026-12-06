"use client";

import { useState } from "react";
import { Heart, Send, Star, ThumbsDown, ThumbsUp } from "lucide-react";
import { DEMO_EDITION, DEMO_PAY, DEMO_PAY_LABELS, DEMO_ROLES, DEMO_TOPICS, type DemoPay, type DemoRole } from "@/lib/demo";

type Vote = "yes" | "no";

const ROLE_LABELS: Record<DemoRole, string> = {
  parent: "Parent",
  teacher: "Teacher",
  student: "Student",
  other: "Other",
};

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={`min-h-11 rounded-full px-4 text-sm font-semibold transition-colors duration-150 ${
        on ? "bg-brand text-white" : "bg-surface-muted text-foreground ring-1 ring-line"
      }`}
    >
      {children}
    </button>
  );
}

/** Demo feedback: votes on planned items plus free text. Sent to /api/demo-feedback. */
export default function FeedbackForm() {
  const [role, setRole] = useState<DemoRole | null>(null);
  const [rating, setRating] = useState(0);
  const [votes, setVotes] = useState<Record<string, Vote>>({});
  const [pay, setPay] = useState<DemoPay | null>(null);
  const [liked, setLiked] = useState("");
  const [missing, setMissing] = useState("");
  const [name, setName] = useState("");
  const [contact, setContact] = useState("");
  const [website, setWebsite] = useState(""); // honeypot: people never see or fill it
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");

  const vote = (id: string, v: Vote) =>
    setVotes((prev) => {
      const next = { ...prev };
      if (next[id] === v) delete next[id];
      else next[id] = v;
      return next;
    });

  const hasSomething = role || rating || Object.keys(votes).length || pay || liked.trim() || missing.trim();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!hasSomething) return;
    setState("sending");
    try {
      const res = await fetch("/api/demo-feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ edition: DEMO_EDITION.id, role, rating, votes, pay, liked, missing, name, contact, website }),
      });
      setState(res.ok ? "sent" : "error");
    } catch {
      setState("error");
    }
  }

  if (state === "sent") {
    return (
      <div className="rounded-3xl bg-xp/10 p-8 text-center ring-1 ring-xp/40">
        <Heart className="mx-auto text-encourage" size={36} />
        <p className="mt-3 font-heading text-2xl font-bold text-foreground">Thank you!</p>
        <p className="mt-1 text-muted">Your thoughts go straight into planning the next phase.</p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-8 rounded-3xl bg-surface p-6 ring-1 ring-line sm:p-8">
      <fieldset>
        <legend className="font-heading text-lg font-bold text-foreground">I am a…</legend>
        <div className="mt-3 flex flex-wrap gap-2">
          {DEMO_ROLES.map((r) => (
            <Chip key={r} on={role === r} onClick={() => setRole(role === r ? null : r)}>
              {ROLE_LABELS[r]}
            </Chip>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="font-heading text-lg font-bold text-foreground">How useful would this be for your family?</legend>
        <div className="mt-3 flex gap-1">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => setRating(rating === n ? 0 : n)}
              aria-label={`${n} of 5`}
              className="flex h-12 w-12 items-center justify-center"
            >
              <Star size={30} className={n <= rating ? "fill-streak text-streak" : "text-line-strong"} />
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="font-heading text-lg font-bold text-foreground">What should we build next?</legend>
        <p className="mt-1 text-sm text-muted">Thumbs up for &quot;build it&quot;, thumbs down for &quot;not for me&quot;. Skip any you&apos;re unsure about.</p>
        <ul className="mt-4 space-y-2">
          {DEMO_TOPICS.map((t) => (
            <li key={t.id} className="flex items-center gap-3 rounded-2xl bg-surface-muted p-3">
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-foreground">{t.label}</p>
                <p className="text-sm text-muted">{t.desc}</p>
              </div>
              <button
                type="button"
                onClick={() => vote(t.id, "yes")}
                aria-pressed={votes[t.id] === "yes"}
                aria-label={`Build ${t.label}`}
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${
                  votes[t.id] === "yes" ? "bg-xp text-white" : "bg-surface text-muted ring-1 ring-line"
                }`}
              >
                <ThumbsUp size={18} />
              </button>
              <button
                type="button"
                onClick={() => vote(t.id, "no")}
                aria-pressed={votes[t.id] === "no"}
                aria-label={`Skip ${t.label}`}
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${
                  votes[t.id] === "no" ? "bg-encourage text-white" : "bg-surface text-muted ring-1 ring-line"
                }`}
              >
                <ThumbsDown size={18} />
              </button>
            </li>
          ))}
        </ul>
      </fieldset>

      <fieldset>
        <legend className="font-heading text-lg font-bold text-foreground">If it were available to everyone, would you pay for it?</legend>
        <div className="mt-3 flex flex-wrap gap-2">
          {DEMO_PAY.map((p) => (
            <Chip key={p} on={pay === p} onClick={() => setPay(pay === p ? null : p)}>
              {DEMO_PAY_LABELS[p]}
            </Chip>
          ))}
        </div>
      </fieldset>

      <div className="grid gap-4">
        <label className="block">
          <span className="font-heading text-lg font-bold text-foreground">What did you like?</span>
          <textarea
            value={liked}
            onChange={(e) => setLiked(e.target.value)}
            maxLength={1000}
            rows={3}
            className="mt-2 w-full rounded-2xl bg-surface-muted p-3 text-foreground ring-1 ring-line focus:outline-none focus:ring-brand"
          />
        </label>
        <label className="block">
          <span className="font-heading text-lg font-bold text-foreground">What&apos;s missing, or what would you change?</span>
          <textarea
            value={missing}
            onChange={(e) => setMissing(e.target.value)}
            maxLength={1000}
            rows={3}
            className="mt-2 w-full rounded-2xl bg-surface-muted p-3 text-foreground ring-1 ring-line focus:outline-none focus:ring-brand"
          />
        </label>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="text-sm font-semibold text-foreground">Your name (optional)</span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={100}
            className="mt-1 h-11 w-full rounded-xl bg-surface-muted px-3 text-foreground ring-1 ring-line focus:outline-none focus:ring-brand"
          />
        </label>
        <label className="block">
          <span className="text-sm font-semibold text-foreground">Email or phone, if you&apos;d like a reply</span>
          <input
            value={contact}
            onChange={(e) => setContact(e.target.value)}
            maxLength={100}
            className="mt-1 h-11 w-full rounded-xl bg-surface-muted px-3 text-foreground ring-1 ring-line focus:outline-none focus:ring-brand"
          />
        </label>
      </div>

      <label className="hidden" aria-hidden="true">
        Website
        <input tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
      </label>

      <div>
        <button
          type="submit"
          disabled={!hasSomething || state === "sending"}
          className="flex h-14 w-full items-center justify-center gap-2 rounded-full bg-brand font-heading text-lg font-bold text-white shadow disabled:opacity-50"
        >
          <Send size={20} /> {state === "sending" ? "Sending…" : "Send feedback"}
        </button>
        {state === "error" && (
          <p className="mt-2 text-center text-sm font-semibold text-encourage">
            That didn&apos;t go through. Please try again in a minute.
          </p>
        )}
        <p className="mt-3 text-center text-xs text-muted">
          Used only to plan this app. Your name and contact are never shown to anyone else.
        </p>
      </div>
    </form>
  );
}
