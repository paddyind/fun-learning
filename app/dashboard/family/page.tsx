"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Copy, Check, RefreshCw, HeartHandshake, Loader2, Flame, Trophy, Target, CalendarClock, Library, ChevronRight, Pencil, Trash2, KeyRound, Lock } from "lucide-react";
import { useActiveProfile } from "@/lib/useActiveProfile";
import { listQuizResults, type Profile, type QuizResult } from "@/lib/db";
import Card from "@/components/ui/Card";
import Button from "@/components/ui/Button";

const DAY = 24 * 60 * 60 * 1000;

function summarize(results: QuizResult[]) {
  const now = Date.now();
  const at = (r: QuizResult) => r.created_at?.toDate?.().getTime() ?? 0;
  const last7 = results.filter((r) => now - at(r) <= 7 * DAY);
  const last30 = results.filter((r) => now - at(r) <= 30 * DAY);
  const pct = (rs: QuizResult[]) => {
    const total = rs.reduce((n, r) => n + r.total_questions, 0);
    return total ? Math.round((100 * rs.reduce((n, r) => n + r.score, 0)) / total) : null;
  };
  const weak = new Map<string, number>();
  for (const r of last30) for (const c of r.weak_concepts ?? []) weak.set(c, (weak.get(c) ?? 0) + 1);
  return {
    quizzes7: last7.length,
    quizzes30: last30.length,
    score30: pct(last30),
    weakTop: Array.from(weak.entries()).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([c]) => c),
    lastActive: results.length ? new Date(Math.max(...results.map(at))) : null,
    recent: results.slice(0, 3),
  };
}

function KidCard({
  profile,
  others,
  parentId,
  username,
  onOpen,
  onChanged,
}: {
  profile: Profile;
  others: Profile[];
  parentId: string;
  /** How this kid signs in; null = no login of their own; undefined = still loading. */
  username: string | null | undefined;
  onOpen: () => void;
  onChanged: () => Promise<void>;
}) {
  const [giving, setGiving] = useState(false);
  // Logins this profile can be given to: other kids' own accounts in the same grade.
  const logins = others.filter((o) => o.owner_user_id !== parentId && o.grade === profile.grade);
  const giveTo = (target: Profile) => {
    if (
      !window.confirm(
        `Give ${profile.name}'s progress (${profile.xp_points} XP) to the login that now opens "${target.name}" (${target.xp_points} XP)?\n\n` +
          `After this, that login opens ${profile.name} with all the progress. The empty "${target.name}" profile is deleted.`
      )
    )
      return;
    setGiving(false);
    change("PATCH", { give_to: target.id });
  };
  const [results, setResults] = useState<QuizResult[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  const change = async (method: "PATCH" | "DELETE", body?: object) => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/family/kids/${profile.id}`, {
        method,
        headers: body ? { "Content-Type": "application/json" } : undefined,
        body: body ? JSON.stringify(body) : undefined,
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? "That didn't work");
      await onChanged();
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : "That didn't work");
      return false;
    } finally {
      setBusy(false);
    }
  };

  const setLogin = async () => {
    const name = window.prompt(
      username
        ? `${profile.name} signs in as "${username}". Keep it, or type a new username:`
        : `Pick a username for ${profile.name} (letters and numbers, at least 3):`,
      username ?? profile.name.toLowerCase().replace(/[^a-z0-9]/g, "")
    )?.trim();
    if (!name) return;
    const password = window.prompt(`New password for ${profile.name} (at least 6 characters). Tell ${profile.name} what it is:`);
    if (!password) return;
    setNote(null);
    if (await change("PATCH", { login: { username: name, password } })) setNote(`${profile.name} signs in as "${name.toLowerCase()}" with the new password.`);
  };

  const rename = () => {
    const name = window.prompt(`New name for ${profile.name}:`, profile.name)?.trim();
    if (name && name !== profile.name) change("PATCH", { name });
  };

  const remove = () => {
    const typed = window.prompt(
      `Remove ${profile.name} (${profile.grade})?\n\nThis deletes ${profile.name}'s XP, quizzes, chapter progress and tests from the app. ` +
        `If ${profile.name} has their own login, it can sign up and join the family again later.\n\nType the name ${profile.name} to confirm:`
    );
    if (typed === null) return;
    if (typed.trim() !== profile.name) {
      setError("The name didn't match, nothing was removed.");
      return;
    }
    change("DELETE");
  };

  useEffect(() => {
    listQuizResults(profile.id)
      .then(setResults)
      .catch((err) => setError(err instanceof Error ? err.message : "Couldn't load results"));
  }, [profile.id]);

  const s = useMemo(() => (results ? summarize(results) : null), [results]);

  return (
    <Card>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="font-heading text-xl font-bold text-foreground">{profile.name}</h3>
          <p className="text-sm text-muted">
            {profile.grade} ·{" "}
            {username ? (
              <>
                signs in as <strong className="text-foreground">{username}</strong>
              </>
            ) : username === null ? (
              profile.owner_user_id === parentId ? "added by you, no login yet" : "no login yet"
            ) : (
              "…"
            )}
          </p>
        </div>
        <div className="flex items-center gap-2 text-sm font-semibold">
          <span className="rounded-full bg-xp/10 px-3 py-1 text-xp dark:bg-xp/20">{profile.xp_points} XP</span>
          <span className="flex items-center gap-1 rounded-full bg-streak/10 px-3 py-1 text-streak dark:bg-streak/20">
            <Flame size={14} /> {profile.streak_days}
          </span>
        </div>
      </div>

      {error && <p className="mt-3 text-sm text-red-500 dark:text-red-400">{error}</p>}
      {!s && !error && <Loader2 className="mt-4 animate-spin text-muted" size={20} />}
      {s && (
        <>
          <dl className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
            <div className="rounded-2xl bg-surface-muted p-3 ring-1 ring-line">
              <dt className="flex items-center gap-1 text-muted">
                <Target size={14} /> Quizzes, 7 days
              </dt>
              <dd className="mt-1 font-heading text-2xl font-bold text-foreground">{s.quizzes7}</dd>
            </div>
            <div className="rounded-2xl bg-surface-muted p-3 ring-1 ring-line">
              <dt className="flex items-center gap-1 text-muted">
                <Target size={14} /> Quizzes, 30 days
              </dt>
              <dd className="mt-1 font-heading text-2xl font-bold text-foreground">{s.quizzes30}</dd>
            </div>
            <div className="rounded-2xl bg-surface-muted p-3 ring-1 ring-line">
              <dt className="flex items-center gap-1 text-muted">
                <Trophy size={14} /> Score, 30 days
              </dt>
              <dd className="mt-1 font-heading text-2xl font-bold text-foreground">
                {s.score30 === null ? "–" : `${s.score30}%`}
              </dd>
            </div>
            <div className="rounded-2xl bg-surface-muted p-3 ring-1 ring-line">
              <dt className="flex items-center gap-1 text-muted">
                <CalendarClock size={14} /> Last active
              </dt>
              <dd className="mt-1 font-heading text-lg font-bold text-foreground">
                {s.lastActive ? s.lastActive.toLocaleDateString(undefined, { day: "numeric", month: "short" }) : "Not yet"}
              </dd>
            </div>
          </dl>

          {s.weakTop.length > 0 && (
            <div className="mt-4">
              <p className="text-sm font-semibold text-muted">Needs practice</p>
              <div className="mt-1 flex flex-wrap gap-2">
                {s.weakTop.map((c) => (
                  <span key={c} className="rounded-full bg-encourage/10 px-3 py-1 text-sm text-encourage dark:bg-encourage/20">
                    {c}
                  </span>
                ))}
              </div>
            </div>
          )}

          {s.recent.length > 0 && (
            <ul className="mt-4 space-y-1 text-sm">
              {s.recent.map((r) => (
                <li key={r.id} className="flex justify-between gap-3 text-muted">
                  <span className="truncate text-foreground">{r.topic}</span>
                  <span>
                    {r.score}/{r.total_questions}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      <Button variant="secondary" className="mt-4 w-full" onClick={onOpen}>
        Open {profile.name}&apos;s dashboard
      </Button>
      <div className="mt-3 flex justify-end gap-4 text-sm font-semibold">
        {(logins.length > 0 || profile.owner_user_id === parentId) && (
          <button onClick={() => setGiving((g) => !g)} disabled={busy} className="flex min-h-[44px] items-center gap-1.5 text-muted hover:text-brand disabled:opacity-50">
            <KeyRound size={14} /> Give to login
          </button>
        )}
        <button onClick={setLogin} disabled={busy} className="flex min-h-[44px] items-center gap-1.5 text-muted hover:text-brand disabled:opacity-50">
          <Lock size={14} /> {username ? "Password" : "Make a login"}
        </button>
        <button onClick={rename} disabled={busy} className="flex min-h-[44px] items-center gap-1.5 text-muted hover:text-brand disabled:opacity-50">
          <Pencil size={14} /> Rename
        </button>
        <button onClick={remove} disabled={busy} className="flex min-h-[44px] items-center gap-1.5 text-muted hover:text-red-500 disabled:opacity-50">
          {busy ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />} Remove
        </button>
      </div>
      {note && <p className="mt-2 text-sm font-semibold text-xp">{note}</p>}
      {giving && (
        <div className="mt-2 rounded-2xl bg-surface-muted p-3 text-sm ring-1 ring-line">
          {logins.length === 0 ? (
            <p className="text-muted">
              No kid login in {profile.grade} to give it to yet. Ask {profile.name} to sign in once with their own username
              (if it asks, choose <strong>I&apos;m a student</strong>, type the family code and pick {profile.grade}), then
              reload this page.
            </p>
          ) : (
            <p className="text-muted">Which login should open {profile.name} from now on?</p>
          )}
          <div className="mt-2 flex flex-wrap gap-2">
            {logins.map((o) => (
              <Button key={o.id} variant="secondary" onClick={() => giveTo(o)}>
                {o.name} ({o.xp_points} XP)
              </Button>
            ))}
          </div>
        </div>
      )}
    </Card>
  );
}

function GuardianView() {
  const { appUser, family, profiles, selectProfile, refresh } = useActiveProfile();
  const router = useRouter();
  const [copied, setCopied] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const copy = async () => {
    if (!family) return;
    try {
      await navigator.clipboard.writeText(family.join_code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard needs a secure context (https or localhost); on plain-http
      // LAN the code is still visible to read out.
    }
  };

  const regenerate = async () => {
    if (!window.confirm("Make a new family code? The old one stops working right away. Kids already linked stay linked.")) return;
    setRegenerating(true);
    setError(null);
    try {
      const res = await fetch("/api/family/code", { method: "POST" });
      if (!res.ok) throw new Error((await res.json()).error ?? "Couldn't make a new code");
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't make a new code");
    } finally {
      setRegenerating(false);
    }
  };

  const kids = profiles;
  const [logins, setLogins] = useState<Record<string, string | null>>({});
  const loadLogins = useCallback(async () => {
    const res = await fetch("/api/family/logins");
    if (res.ok) setLogins((await res.json()).logins ?? {});
  }, []);
  useEffect(() => {
    loadLogins();
  }, [loadLogins, profiles]);

  return (
    <>
      <Card className="mt-6">
        <h2 className="font-heading text-lg font-bold text-foreground">Your family code</h2>
        {family ? (
          <>
            <div className="mt-3 flex items-center gap-3">
              <p className="flex-1 rounded-2xl bg-surface-muted py-3 text-center font-mono text-3xl font-bold tracking-[0.3em] text-foreground ring-1 ring-line">
                {family.join_code}
              </p>
              <button
                onClick={copy}
                title="Copy code"
                className="flex h-14 w-14 items-center justify-center rounded-2xl bg-surface-muted text-muted ring-1 ring-line transition hover:bg-line active:scale-95"
              >
                {copied ? <Check size={22} className="text-xp" /> : <Copy size={22} />}
              </button>
            </div>
            <p className="mt-3 text-sm text-muted">
              Each kid opens this site on their phone or laptop, taps <strong>Create an account</strong>, chooses{" "}
              <strong>I&apos;m a student</strong> and types this code. Already signed up without one? They can enter it on
              their own Family page.
            </p>
            <button
              onClick={regenerate}
              disabled={regenerating}
              className="mt-3 flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-brand disabled:opacity-50"
            >
              <RefreshCw size={14} className={regenerating ? "animate-spin" : ""} /> Get a new code
            </button>
            {error && <p className="mt-2 text-sm text-red-500 dark:text-red-400">{error}</p>}
          </>
        ) : (
          <p className="mt-2 text-sm text-muted">No family found for {appUser?.display_name || "this account"}.</p>
        )}
      </Card>

      <Link href="/dashboard/family/books" className="mt-6 block">
        <Card className="flex items-center justify-between gap-3 transition hover:ring-brand">
          <span className="flex items-center gap-3">
            <Library className="text-brand" size={26} />
            <span>
              <span className="block font-heading text-lg font-bold text-foreground">Books</span>
              <span className="block text-sm text-muted">Grades and subjects in the app, new questions to import, pages the kids added</span>
            </span>
          </span>
          <ChevronRight className="text-muted" size={22} />
        </Card>
      </Link>

      <h2 className="mt-8 font-heading text-xl font-bold text-foreground">Progress</h2>
      {kids.length === 0 ? (
        <p className="mt-2 text-muted">No kids linked yet. Share the code above to get started.</p>
      ) : (
        <div className="mt-3 grid gap-4 lg:grid-cols-2">
          {kids.map((p) => (
            <KidCard
              key={p.id}
              profile={p}
              others={kids.filter((o) => o.id !== p.id)}
              parentId={appUser?.id ?? ""}
              username={p.id in logins ? logins[p.id] : undefined}
              onChanged={async () => {
                await refresh();
                await loadLogins();
              }}
              onOpen={() => {
                selectProfile(p.id);
                router.push("/dashboard");
              }}
            />
          ))}
        </div>
      )}
    </>
  );
}

function LearnerView() {
  const { appUser, refresh } = useActiveProfile();
  const [code, setCode] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (appUser?.family_id) {
    return (
      <Card className="mt-6">
        <div className="flex items-center gap-2 text-xp">
          <Check size={22} />
          <h2 className="font-heading text-lg font-bold text-foreground">You&apos;re linked to your family</h2>
        </div>
        <p className="mt-2 text-muted">Your parent can see your quizzes and progress. Keep it up!</p>
      </Card>
    );
  }

  const join = async () => {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/family/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });
      if (!res.ok) throw new Error((await res.json()).error ?? "That didn't work");
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "That didn't work");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card className="mt-6">
      <h2 className="font-heading text-lg font-bold text-foreground">Link to your parent</h2>
      <p className="mt-1 text-muted">Ask your parent for the family code so they can cheer on your progress.</p>
      <input
        value={code}
        onChange={(e) => setCode(e.target.value.toUpperCase())}
        placeholder="ABC-234"
        autoCapitalize="characters"
        autoComplete="off"
        maxLength={8}
        className="mt-4 min-h-[56px] w-full rounded-2xl border-2 border-line-strong bg-background px-4 font-mono text-lg tracking-widest text-foreground placeholder:text-muted focus:border-brand focus:outline-none"
      />
      {error && <p className="mt-3 text-sm font-semibold text-red-500 dark:text-red-400">{error}</p>}
      <Button className="mt-4 flex w-full items-center justify-center gap-2" disabled={!code.trim() || saving} onClick={join}>
        {saving ? <Loader2 className="animate-spin" size={20} /> : "Link my account"}
      </Button>
    </Card>
  );
}

export default function FamilyPage() {
  const { appUser, loading } = useActiveProfile();

  return (
    <main className="mx-auto max-w-4xl">
      <div className="flex items-center gap-2">
        <HeartHandshake className="text-encourage" size={28} />
        <h1 className="font-heading text-2xl font-bold text-foreground">Family</h1>
      </div>
      {loading || !appUser ? (
        <Loader2 className="mt-6 animate-spin text-muted" size={24} />
      ) : appUser.role === "guardian" ? (
        <GuardianView />
      ) : (
        <LearnerView />
      )}
    </main>
  );
}
