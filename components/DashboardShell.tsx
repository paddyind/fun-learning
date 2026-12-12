"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { Sparkles, LogOut, Users, HelpCircle, HeartHandshake, Library, History } from "lucide-react";
import ProfileProvider from "@/components/ProfileProvider";
import XpBadge from "@/components/XpBadge";
import StreakFlame from "@/components/StreakFlame";
import ThemeToggle from "@/components/ThemeToggle";
import { useActiveProfile } from "@/lib/useActiveProfile";
import { signOutEverywhere } from "@/components/AuthProvider";

function DashboardHeader() {
  const { activeProfile, clearActiveProfile, appUser } = useActiveProfile();
  const isGuardian = appUser?.role === "guardian";

  return (
    <header className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-3 bg-surface/90 px-4 py-3 shadow-sm ring-1 ring-line backdrop-blur sm:px-8">
      <Link href="/dashboard" className="flex items-center gap-2 text-brand">
        <Sparkles size={26} />
        <span className="font-heading text-xl font-bold text-foreground">Fun Learning</span>
      </Link>

      <div className="flex flex-wrap items-center gap-2 sm:gap-3">
        {activeProfile && (
          <>
            <div className="hidden text-right sm:block">
              <p className="font-heading text-sm font-bold text-foreground">{activeProfile.name}</p>
              <p className="text-xs text-muted">{activeProfile.grade}</p>
            </div>
            <XpBadge xp={activeProfile.xp_points} />
            <StreakFlame days={activeProfile.streak_days} />
            {/* Kids with their own login have one profile, nothing to switch to. */}
            {isGuardian && (
              <button
                onClick={clearActiveProfile}
                title="Switch profile"
                className="flex h-11 w-11 items-center justify-center rounded-full bg-surface-muted text-muted ring-1 ring-line transition hover:bg-line active:scale-95"
              >
                <Users size={20} />
              </button>
            )}
          </>
        )}
        {appUser && (
          <Link
            href="/dashboard/books"
            title="My school books"
            className="flex h-11 w-11 items-center justify-center rounded-full bg-surface-muted text-muted ring-1 ring-line transition hover:bg-line active:scale-95"
          >
            <Library size={20} />
          </Link>
        )}
        {appUser && (
          <Link
            href="/dashboard/history"
            title="My history"
            className="flex h-11 w-11 items-center justify-center rounded-full bg-surface-muted text-muted ring-1 ring-line transition hover:bg-line active:scale-95"
          >
            <History size={20} />
          </Link>
        )}
        {appUser && (
          <Link
            href="/dashboard/family"
            title="Family"
            className="flex h-11 w-11 items-center justify-center rounded-full bg-surface-muted text-muted ring-1 ring-line transition hover:bg-line active:scale-95"
          >
            <HeartHandshake size={20} />
          </Link>
        )}
        <Link
          href="/help"
          title="Help"
          className="flex h-11 w-11 items-center justify-center rounded-full bg-surface-muted text-muted ring-1 ring-line transition hover:bg-line active:scale-95"
        >
          <HelpCircle size={20} />
        </Link>
        <ThemeToggle />
        {/* Always visible, not just when a profile loaded — otherwise a
            broken Firebase bridge (see ProfileProvider's error card) leaves
            no way to sign out and start over. */}
        <button
          onClick={() => signOutEverywhere()}
          title="Sign out"
          className="flex h-11 w-11 items-center justify-center rounded-full bg-surface-muted text-muted ring-1 ring-line transition hover:bg-line active:scale-95"
        >
          <LogOut size={20} />
        </button>
      </div>
    </header>
  );
}

export default function DashboardShell({ children }: { children: ReactNode }) {
  return (
    <ProfileProvider>
      <div className="min-h-screen bg-background">
        <DashboardHeader />
        <div className="px-4 py-6 sm:px-8">{children}</div>
      </div>
    </ProfileProvider>
  );
}
