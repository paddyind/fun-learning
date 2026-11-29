"use client";

import { useState } from "react";
import Link from "next/link";
import { Plus, Loader2, HeartHandshake } from "lucide-react";
import type { Profile, Grade } from "@/lib/db";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import GradePicker from "@/components/GradePicker";

// Guardians pick which kid's profile to open. Kids with their own login skip
// this entirely (ProfileProvider selects their one profile automatically),
// so an empty list here is normal for a new parent: kids show up once they
// sign up with the family code.
export default function ProfileSwitcherModal({
  profiles,
  isGuardian,
  familyCode,
  onSelect,
  onCreate,
}: {
  profiles: Profile[];
  isGuardian: boolean;
  familyCode: string | null;
  onSelect: (profileId: string) => void;
  onCreate: (input: { name: string; grade: Grade }) => Promise<void>;
}) {
  const [creating, setCreating] = useState(profiles.length === 0 && !isGuardian);
  const [name, setName] = useState("");
  const [grade, setGrade] = useState<Grade | null>(null);
  const [saving, setSaving] = useState(false);

  const handleCreate = async () => {
    if (!name.trim() || !grade) return;
    setSaving(true);
    await onCreate({ name: name.trim(), grade });
    setSaving(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
      <Card className="w-full max-w-lg">
        {!creating ? (
          <>
            <h2 className="font-heading text-2xl font-bold text-foreground">Who&apos;s learning today?</h2>
            {profiles.length === 0 && (
              <p className="mt-2 text-muted">
                No kids linked yet. Each kid can create their own account and enter your family code
                {familyCode && (
                  <>
                    {" "}
                    <span className="font-mono font-bold tracking-widest text-foreground">{familyCode}</span>
                  </>
                )}
                . Or add a profile here for a kid who doesn&apos;t have their own login.
              </p>
            )}
            <div className="mt-4 grid gap-3">
              {profiles.map((p) => (
                <button
                  key={p.id}
                  onClick={() => onSelect(p.id)}
                  className="flex min-h-[64px] items-center justify-between rounded-2xl border-2 border-line px-5 py-3 text-left transition hover:border-brand active:scale-[0.98]"
                >
                  <div>
                    <p className="font-heading text-lg font-semibold text-foreground">{p.name}</p>
                    <p className="text-sm text-muted">{p.grade}</p>
                  </div>
                  <span className="rounded-full bg-xp/10 px-3 py-1 text-sm font-semibold text-xp dark:bg-xp/20">
                    {p.xp_points} XP
                  </span>
                </button>
              ))}
            </div>
            <Button variant="secondary" className="mt-4 flex w-full items-center justify-center gap-2" onClick={() => setCreating(true)}>
              <Plus size={20} /> Add a profile
            </Button>
            {isGuardian && (
              <Link
                href="/dashboard/family"
                className="mt-3 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl text-sm font-semibold text-brand hover:underline"
              >
                <HeartHandshake size={18} /> Family page: code and progress
              </Link>
            )}
          </>
        ) : (
          <>
            <h2 className="font-heading text-2xl font-bold text-foreground">Let&apos;s set you up!</h2>
            <label className="mt-4 block text-sm font-semibold text-muted" htmlFor="kid-name">
              What&apos;s your name?
            </label>
            <input
              id="kid-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Type your name"
              className="mt-1 min-h-[56px] w-full rounded-2xl border-2 border-line-strong bg-background px-4 text-lg text-foreground placeholder:text-muted focus:border-brand focus:outline-none"
            />
            <p className="mt-5 text-sm font-semibold text-muted">Pick your grade</p>
            <GradePicker value={grade} onChange={setGrade} />
            <div className="mt-6 flex gap-3">
              {(profiles.length > 0 || isGuardian) && (
                <Button variant="ghost" onClick={() => setCreating(false)}>
                  Back
                </Button>
              )}
              <Button
                className="flex flex-1 items-center justify-center gap-2"
                disabled={!name.trim() || !grade || saving}
                onClick={handleCreate}
              >
                {saving ? <Loader2 className="animate-spin" size={20} /> : "Start learning!"}
              </Button>
            </div>
          </>
        )}
      </Card>
    </div>
  );
}
