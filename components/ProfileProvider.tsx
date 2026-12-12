"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { AlertTriangle, LogOut, RotateCw } from "lucide-react";
import { ProfileContext, type FamilyInfo } from "@/lib/useActiveProfile";
import { listProfiles, getProfile, createProfile, seedDefaultSubjects, type AppUser, type Profile, type Grade } from "@/lib/db";
import ProfileSwitcherModal from "@/components/ProfileSwitcherModal";
import OnboardingModal from "@/components/OnboardingModal";
import Card from "@/components/ui/Card";
import Button from "@/components/ui/Button";
import { signOutEverywhere, useAuth } from "@/components/AuthProvider";

const STORAGE_KEY = "activeProfileId";

function friendlyFirebaseError(err: unknown): string {
  const message = err instanceof Error ? err.message : String(err);
  if (/api-key|invalid-api-key|auth\/invalid/i.test(message)) {
    return "Firebase isn't configured yet — set real NEXT_PUBLIC_FIREBASE_* values in .env.local (see CLAUDE.md) to load profiles and data.";
  }
  // Real Firestore says "permission-denied"; the emulator says `false for
  // 'list' @ L16`. Either way the database didn't accept this sign-in.
  if (/permission-denied|insufficient|false for '/i.test(message)) {
    return "The database didn't accept this sign-in. Sign out and in again; if it keeps happening, the app's Firebase settings need checking (docs/setup-guide.md).";
  }
  return `Couldn't load your profiles: ${message}`;
}

export default function ProfileProvider({ children }: { children: ReactNode }) {
  const { user: authUser, status } = useAuth();
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [activeProfile, setActiveProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // undefined = not fetched yet; user null = signed in but not onboarded.
  const [me, setMe] = useState<{ user: AppUser | null; family: FamilyInfo | null } | undefined>(undefined);
  const pathname = usePathname();

  // "authenticated" means Firebase and the server session are both ready
  // (components/AuthProvider.tsx), so Firestore reads see this user.
  const userId = authUser?.id;

  const refresh = useCallback(async () => {
    if (!userId) return;
    try {
      setError(null);
      // /api/me first: it also migrates legacy parent-owned profiles, which
      // the member_user_ids query below wouldn't otherwise find.
      const res = await fetch("/api/me");
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? `HTTP ${res.status}`);
      const data = (await res.json()) as { user: AppUser | null; family: FamilyInfo | null };
      setMe(data);
      if (!data.user) {
        setProfiles([]);
        setActiveProfile(null);
        return;
      }

      const fetched = await listProfiles(userId);
      setProfiles(fetched);

      // A kid's own account has exactly one profile — theirs. No picker.
      if (data.user.role === "learner") {
        setActiveProfile(fetched.find((p) => p.owner_user_id === userId) ?? fetched[0] ?? null);
        return;
      }
      const storedId = typeof window !== "undefined" ? window.localStorage.getItem(STORAGE_KEY) : null;
      const stored = storedId ? (fetched.find((p) => p.id === storedId) ?? null) : null;
      setActiveProfile(stored);
    } catch (err) {
      setError(friendlyFirebaseError(err));
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    if (status !== "authenticated" || !userId) return;
    setLoading(true);
    refresh();
  }, [status, userId, refresh]);

  const refreshActiveProfile = useCallback(async () => {
    if (!activeProfile) return;
    const fresh = await getProfile(activeProfile.id);
    if (fresh) setActiveProfile(fresh);
  }, [activeProfile]);

  const selectProfile = useCallback(
    (profileId: string) => {
      const p = profiles.find((pr) => pr.id === profileId);
      if (!p) return;
      setActiveProfile(p);
      window.localStorage.setItem(STORAGE_KEY, profileId);
    },
    [profiles]
  );

  const clearActiveProfile = useCallback(() => {
    setActiveProfile(null);
    window.localStorage.removeItem(STORAGE_KEY);
  }, []);

  const createAndSelectProfile = useCallback(
    async (input: { name: string; grade: Grade }) => {
      if (!userId) return;
      try {
        setError(null);
        const id = await createProfile({ ...input, user_id: userId, family_id: me?.user?.family_id ?? null });
        await seedDefaultSubjects(id, input.grade);
        const created = await getProfile(id);
        if (created) {
          setProfiles((prev) => [...prev, created]);
          setActiveProfile(created);
          window.localStorage.setItem(STORAGE_KEY, id);
        }
      } catch (err) {
        setError(friendlyFirebaseError(err));
      }
    },
    [userId, me]
  );

  const appUser = me?.user ?? null;
  const ready = status === "authenticated" && !loading && !error && me !== undefined;
  // The Family page is useful without picking a profile (a guardian checking
  // on the kids), so the picker doesn't block it.
  const onFamilyPage = pathname?.startsWith("/dashboard/family") ?? false;

  return (
    <ProfileContext.Provider
      value={{
        appUser,
        family: me?.family ?? null,
        refresh,
        activeProfile,
        profiles,
        loading,
        error,
        selectProfile,
        createAndSelectProfile,
        clearActiveProfile,
        refreshActiveProfile,
      }}
    >
      {status === "authenticated" && !loading && error && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <Card className="w-full max-w-md">
            <div className="flex items-center gap-2 text-red-500 dark:text-red-400">
              <AlertTriangle size={22} />
              <h2 className="font-heading text-lg font-bold text-foreground">Something needs setting up</h2>
            </div>
            <p className="mt-2 text-sm text-muted">{error}</p>
            <div className="mt-4 flex gap-2">
              <Button variant="secondary" className="flex flex-1 items-center justify-center gap-2" onClick={refresh}>
                <RotateCw size={18} /> Try again
              </Button>
              <Button variant="ghost" className="flex items-center justify-center gap-2" onClick={() => signOutEverywhere()}>
                <LogOut size={18} /> Sign out
              </Button>
            </div>
          </Card>
        </div>
      )}
      {ready && !appUser && <OnboardingModal defaultName={authUser?.name.includes("@") ? "" : (authUser?.name ?? "")} onDone={refresh} />}
      {ready && appUser && !activeProfile && !onFamilyPage && (
        <ProfileSwitcherModal
          profiles={profiles}
          isGuardian={appUser.role === "guardian"}
          familyCode={me?.family?.join_code ?? null}
          onSelect={selectProfile}
          onCreate={createAndSelectProfile}
        />
      )}
      {children}
    </ProfileContext.Provider>
  );
}
