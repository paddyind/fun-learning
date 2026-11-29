import type { DocumentData } from "firebase-admin/firestore";

/**
 * Server-side equivalent of firestore.rules' profile check, for routes that
 * use the Admin SDK (which bypasses rules). Keep the two in sync.
 */
export function canAccessProfile(profile: DocumentData | undefined, uid: string): boolean {
  return Array.isArray(profile?.member_user_ids) && profile.member_user_ids.includes(uid);
}
