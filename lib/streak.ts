"use client";

import { setProfileStreak, type Profile } from "@/lib/db";

const STREAK_KEY_PREFIX = "streakDate:";

/** Count today towards the profile's streak, once per day per device. */
export async function bumpDailyStreak(profile: Profile): Promise<void> {
  if (typeof window === "undefined") return;
  const key = `${STREAK_KEY_PREFIX}${profile.id}`;
  const today = new Date().toDateString();
  if (window.localStorage.getItem(key) === today) return;
  await setProfileStreak(profile.id, profile.streak_days + 1);
  window.localStorage.setItem(key, today);
}
