"use client";

import { useState } from "react";
import { GraduationCap, HeartHandshake, Loader2, ArrowLeft, PartyPopper } from "lucide-react";
import type { Grade } from "@/lib/db";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import GradePicker from "@/components/GradePicker";

type Step = "choose" | "learner" | "guardian" | "guardian-done";

const inputClass =
  "mt-1 min-h-[56px] w-full rounded-2xl border-2 border-line-strong bg-background px-4 text-lg text-foreground placeholder:text-muted focus:border-brand focus:outline-none";

// First sign-in for a new account. Kids pick "student" (name, grade and an
// optional family code from a parent); parents pick "parent" and get the code
// to share. Everything is written server-side by /api/onboarding.
export default function OnboardingModal({ defaultName, onDone }: { defaultName: string; onDone: () => Promise<void> }) {
  const [step, setStep] = useState<Step>("choose");
  const [name, setName] = useState(defaultName.split(" ")[0] ?? "");
  const [grade, setGrade] = useState<Grade | null>(null);
  const [code, setCode] = useState("");
  const [joinCode, setJoinCode] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (body: Record<string, unknown>) => {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "That didn't work. Please try again.");
      return data as { join_code: string | null };
    } catch (err) {
      setError(err instanceof Error ? err.message : "That didn't work. Please try again.");
      return null;
    } finally {
      setSaving(false);
    }
  };

  const finishLearner = async () => {
    if (!name.trim() || !grade) return;
    const result = await submit({ role: "learner", name: name.trim(), grade, code: code.trim() || undefined });
    if (result) await onDone();
  };

  const finishGuardian = async () => {
    const result = await submit({ role: "guardian" });
    if (result) {
      setJoinCode(result.join_code);
      setStep("guardian-done");
    }
  };

  const back = (
    <Button variant="ghost" className="flex items-center gap-1" onClick={() => setStep("choose")} disabled={saving}>
      <ArrowLeft size={18} /> Back
    </Button>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4">
      <Card className="w-full max-w-lg">
        {step === "choose" && (
          <>
            <h2 className="font-heading text-2xl font-bold text-foreground">Welcome to Fun Learning!</h2>
            <p className="mt-1 text-muted">Who&apos;s using this account?</p>
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <button
                onClick={() => setStep("learner")}
                className="flex min-h-[120px] flex-col items-center justify-center gap-2 rounded-2xl border-2 border-line px-4 py-5 text-center transition hover:border-brand active:scale-[0.98]"
              >
                <GraduationCap className="text-brand" size={36} />
                <span className="font-heading text-lg font-semibold text-foreground">I&apos;m a student</span>
                <span className="text-xs text-muted">I want to learn and play quizzes</span>
              </button>
              <button
                onClick={() => setStep("guardian")}
                className="flex min-h-[120px] flex-col items-center justify-center gap-2 rounded-2xl border-2 border-line px-4 py-5 text-center transition hover:border-brand active:scale-[0.98]"
              >
                <HeartHandshake className="text-encourage" size={36} />
                <span className="font-heading text-lg font-semibold text-foreground">I&apos;m a parent</span>
                <span className="text-xs text-muted">I want to follow my kids&apos; progress</span>
              </button>
            </div>
          </>
        )}

        {step === "learner" && (
          <>
            <h2 className="font-heading text-2xl font-bold text-foreground">Let&apos;s set you up!</h2>
            <label className="mt-4 block text-sm font-semibold text-muted" htmlFor="onb-name">
              What&apos;s your name?
            </label>
            <input
              id="onb-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Type your name"
              maxLength={40}
              className={inputClass}
            />
            <p className="mt-5 text-sm font-semibold text-muted">Pick your grade</p>
            <GradePicker value={grade} onChange={setGrade} />
            <label className="mt-5 block text-sm font-semibold text-muted" htmlFor="onb-code">
              Family code <span className="font-normal">(ask your parent; you can add it later)</span>
            </label>
            <input
              id="onb-code"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="ABC-234"
              autoCapitalize="characters"
              autoComplete="off"
              maxLength={8}
              className={`${inputClass} font-mono tracking-widest`}
            />
            {error && <p className="mt-3 text-sm font-semibold text-red-500 dark:text-red-400">{error}</p>}
            <div className="mt-6 flex gap-3">
              {back}
              <Button
                className="flex flex-1 items-center justify-center gap-2"
                disabled={!name.trim() || !grade || saving}
                onClick={finishLearner}
              >
                {saving ? <Loader2 className="animate-spin" size={20} /> : "Start learning!"}
              </Button>
            </div>
          </>
        )}

        {step === "guardian" && (
          <>
            <h2 className="font-heading text-2xl font-bold text-foreground">Set up your family</h2>
            <p className="mt-2 text-muted">
              We&apos;ll make a family code for you. Each kid creates their own account and enters the code, and then
              you can see their progress here.
            </p>
            {error && <p className="mt-3 text-sm font-semibold text-red-500 dark:text-red-400">{error}</p>}
            <div className="mt-6 flex gap-3">
              {back}
              <Button className="flex flex-1 items-center justify-center gap-2" disabled={saving} onClick={finishGuardian}>
                {saving ? <Loader2 className="animate-spin" size={20} /> : "Create my family"}
              </Button>
            </div>
          </>
        )}

        {step === "guardian-done" && (
          <>
            <div className="flex items-center gap-2 text-xp">
              <PartyPopper size={24} />
              <h2 className="font-heading text-2xl font-bold text-foreground">Your family is ready</h2>
            </div>
            <p className="mt-3 text-muted">Share this code with your kids:</p>
            <p className="mt-2 rounded-2xl bg-surface-muted py-4 text-center font-mono text-3xl font-bold tracking-[0.3em] text-foreground ring-1 ring-line">
              {joinCode}
            </p>
            <p className="mt-3 text-sm text-muted">
              On their phone or laptop: open this site, tap <strong>Create an account</strong>, choose{" "}
              <strong>I&apos;m a student</strong>, and type the code. You can find it again on the Family page.
            </p>
            <Button className="mt-6 w-full" onClick={onDone}>
              Continue
            </Button>
          </>
        )}
      </Card>
    </div>
  );
}
