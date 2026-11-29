"use client";

import { createContext, useContext } from "react";
import type { AppUser, Profile, Grade } from "@/lib/db";

export interface FamilyInfo {
  id: string;
  /** Display form, e.g. "ABC-234". Only sent to guardians. */
  join_code: string;
}

export interface ProfileContextValue {
  /** null until onboarding is finished (or while loading). */
  appUser: AppUser | null;
  /** The guardian's family and join code; null for learners. */
  family: FamilyInfo | null;
  activeProfile: Profile | null;
  profiles: Profile[];
  loading: boolean;
  error: string | null;
  selectProfile: (profileId: string) => void;
  createAndSelectProfile: (input: { name: string; grade: Grade }) => Promise<void>;
  clearActiveProfile: () => void;
  refreshActiveProfile: () => Promise<void>;
  /** Re-fetch the user, family and profiles (after onboarding, joining, a new code). */
  refresh: () => Promise<void>;
}

export const ProfileContext = createContext<ProfileContextValue | null>(null);

export function useActiveProfile(): ProfileContextValue {
  const ctx = useContext(ProfileContext);
  if (!ctx) {
    throw new Error("useActiveProfile must be used within a ProfileProvider");
  }
  return ctx;
}
