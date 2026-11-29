"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { useSession } from "next-auth/react";
import { usePathname } from "next/navigation";
import { onAuthStateChanged } from "firebase/auth";
import { AlertTriangle, LogOut, RotateCw } from "lucide-react";
import { ProfileContext, type FamilyInfo } from "@/lib/useActiveProfile";
import { listProfiles, getProfile, createProfile, seedDefaultSubjects, type AppUser, type Profile, type Grade } from "@/lib/db";
import ProfileSwitcherModal from "@/components/ProfileSwitcherModal";
import OnboardingModal from "@/components/OnboardingModal";
import Card from "@/components/ui/Card";
import Button from "@/components/ui/Button";
import { federatedSignOut } from "@/lib/federatedSignOut";
import { auth } from "@/lib/firebase";

const STORAGE_KEY = "activeProfileId";

function friendlyFirebaseError(err: unknown): string {
  const message = err instanceof Error ? err.message : String(err);
  if (/api-key|invalid-api-key|auth\/invalid/i.test(message)) {
    return "Firebase isn't configured yet — set real NEXT_PUBLIC_FIREBASE_* values in .env.local (see CLAUDE.md) to load profiles and data.";
  }
  // Real Firestore reports this as "permission-denied"; the emulator's raw
  // rules-evaluation error looks like `false for 'list' @ L16` instead —
  // both mean the same thing: request.auth was never populated, almost
  // always because /api/firebase-token failed (e.g. placeholder
  // FIREBASE_ADMIN_* creds) so the custom-token sign-in never completed.
  if (/permission-denied|insufficient|false for '/i.test(message)) {
    return "Firestore denied this request — this usually means the Firebase sign-in bridge (/api/firebase-token) failed, most often because FIREBASE_ADMIN_* in .env.local is still a placeholder. Check the browser console/Network tab for the firebase-token request, and see docs/setup-guide.md §1d.";
  }
  return `Couldn't load your profiles: ${message}`;
}

export default function ProfileProvider({ children }: { children: ReactNode }) {
  const { data: session, status } = useSession();
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [activeProfile, setActiveProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [firebaseReady, setFirebaseReady] = useState(false);
  // undefined = not fetched yet; user null = signed in but not onboarded.
  const [me, setMe] = useState<{ user: AppUser | null; family: FamilyInfo | null } | undefined>(undefined);
  const pathname = usePathname();

  const userId = session?.user?.id;

  // FirebaseAuthBridge exchanges the NextAuth session for a Firebase custom
  // token asynchronously, in a sibling component. Firestore calls made before
  // that exchange finishes get request.auth == null and are denied even
  // though the parent is genuinely signed in — wait for a real Firebase user,
  // not just NextAuth's session status, before reading anything.
  useEffect(() => {
    return onAuthStateChanged(auth, (user) => setFirebaseReady(!!user));
  }, []);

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
    if (status !== "authenticated" || !userId || !firebaseReady) return;
    setLoading(true);
    refresh();
  }, [status, userId, firebaseReady, refresh]);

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
              <Button variant="ghost" className="flex items-center justify-center gap-2" onClick={() => federatedSignOut()}>
                <LogOut size={18} /> Sign out
              </Button>
            </div>
          </Card>
        </div>
      )}
      {ready && !appUser && <OnboardingModal defaultName={session?.user?.name ?? ""} onDone={refresh} />}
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
