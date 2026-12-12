import "server-only";
import { randomInt } from "node:crypto";
import { FieldValue, type DocumentData, type DocumentReference, type Firestore } from "firebase-admin/firestore";
import { getAdminAuth, getAdminDb } from "@/lib/firebase-admin";
import { loginEmail, loginName, loginProblem } from "@/lib/login";
import { DEFAULT_SUBJECTS } from "@/lib/subjects";
import type { AppUser, Grade, UserRole } from "@/lib/db";

// Families, join codes and user records are written only here (Admin SDK),
// never from the browser — firestore.rules denies client writes to users,
// families and family_codes. That keeps roles and family membership out of
// reach of a curious kid with devtools.
//
// Trust model of a join code: entering a code makes the JOINER's profile
// readable by that family's guardians. It never grants the joiner access to
// anyone else's data, so a leaked code can only cause a stranger to share
// their own data with you — not the other way round.

export const GRADES: Grade[] = ["Grade 3 CBSE", "Grade 6 IGCSE"];

// No 0/O, 1/I/L — codes are read aloud and typed by kids.
const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

export class FamilyError extends Error {
  constructor(
    message: string,
    public status: number
  ) {
    super(message);
  }
}

/** "abc 234" / "ABC-234" → "ABC234" (the family_codes doc id). */
export function normalizeCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

/** "ABC234" → "ABC-234" for display. */
export function formatCode(code: string): string {
  return code.length === 6 ? `${code.slice(0, 3)}-${code.slice(3)}` : code;
}

function randomCode(): string {
  return Array.from({ length: 6 }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join("");
}

async function allocateCode(db: Firestore, familyId: string): Promise<string> {
  for (let attempt = 0; attempt < 5; attempt++) {
    const code = randomCode();
    const ref = db.collection("family_codes").doc(code);
    try {
      await ref.create({ family_id: familyId, created_at: FieldValue.serverTimestamp() });
      return code;
    } catch {
      // Collision (doc already exists) — try another code.
    }
  }
  throw new FamilyError("Couldn't generate a family code, please try again.", 500);
}

function toAppUser(id: string, data: DocumentData): AppUser {
  return { id, role: data.role, display_name: data.display_name ?? "", family_id: data.family_id ?? null };
}

export async function getAppUser(uid: string): Promise<AppUser | null> {
  const snap = await getAdminDb().collection("users").doc(uid).get();
  return snap.exists ? toAppUser(uid, snap.data()!) : null;
}

async function createFamily(db: Firestore, guardianUid: string): Promise<{ id: string; join_code: string }> {
  const familyRef = db.collection("families").doc();
  const code = await allocateCode(db, familyRef.id);
  await familyRef.set({
    guardian_user_ids: [guardianUid],
    join_code: code,
    created_at: FieldValue.serverTimestamp(),
  });
  return { id: familyRef.id, join_code: code };
}

/**
 * Profiles created before 2026-11-29 only have parent_user_id. Give them the
 * owner/member fields that firestore.rules and listProfiles() now use. A
 * parent who already has such profiles is clearly a guardian, so they get a
 * user record and a family without going through onboarding.
 */
export async function migrateLegacyProfiles(uid: string, displayName: string): Promise<AppUser | null> {
  const db = getAdminDb();
  const legacy = await db.collection("profiles").where("parent_user_id", "==", uid).get();
  const unmigrated = legacy.docs.filter((d) => !Array.isArray(d.data().member_user_ids));
  let user = await getAppUser(uid);
  if (unmigrated.length === 0) return user;

  if (!user) {
    const family = await createFamily(db, uid);
    await db.collection("users").doc(uid).set({
      role: "guardian",
      display_name: displayName,
      family_id: family.id,
      created_at: FieldValue.serverTimestamp(),
    });
    user = { id: uid, role: "guardian", display_name: displayName, family_id: family.id };
  }

  const batch = db.batch();
  for (const d of unmigrated) {
    batch.update(d.ref, { owner_user_id: uid, member_user_ids: [uid], family_id: user.family_id });
  }
  await batch.commit();
  return user;
}

export async function getFamilyForGuardian(user: AppUser): Promise<{ id: string; join_code: string } | null> {
  if (user.role !== "guardian" || !user.family_id) return null;
  const snap = await getAdminDb().collection("families").doc(user.family_id).get();
  return snap.exists ? { id: snap.id, join_code: formatCode(snap.data()!.join_code) } : null;
}

async function familyByCode(db: Firestore, rawCode: string): Promise<{ id: string; guardian_user_ids: string[] }> {
  const code = normalizeCode(rawCode);
  if (code.length !== 6) throw new FamilyError("Family codes have 6 letters and numbers, like ABC-234.", 400);
  const codeSnap = await db.collection("family_codes").doc(code).get();
  const familyId = codeSnap.data()?.family_id as string | undefined;
  const familySnap = familyId ? await db.collection("families").doc(familyId).get() : null;
  if (!familySnap?.exists || familySnap.data()!.join_code !== code) {
    throw new FamilyError("We couldn't find that family code. Check it with your parent and try again.", 404);
  }
  return { id: familySnap.id, guardian_user_ids: familySnap.data()!.guardian_user_ids ?? [] };
}

export interface OnboardingInput {
  role: UserRole;
  displayName: string;
  name?: string;
  grade?: Grade;
  code?: string;
}

export async function onboardUser(
  uid: string,
  input: OnboardingInput
): Promise<{ user: AppUser; profile_id: string | null; join_code: string | null }> {
  const db = getAdminDb();
  if (await getAppUser(uid)) throw new FamilyError("This account is already set up.", 409);

  if (input.role === "guardian") {
    const family = await createFamily(db, uid);
    const user: AppUser = { id: uid, role: "guardian", display_name: input.displayName, family_id: family.id };
    await db.collection("users").doc(uid).create({
      role: user.role,
      display_name: user.display_name,
      family_id: user.family_id,
      created_at: FieldValue.serverTimestamp(),
    });
    return { user, profile_id: null, join_code: formatCode(family.join_code) };
  }

  const name = input.name?.trim();
  if (!name) throw new FamilyError("Please tell us your name.", 400);
  if (!input.grade || !GRADES.includes(input.grade)) throw new FamilyError("Please pick your grade.", 400);
  const family = input.code?.trim() ? await familyByCode(db, input.code) : null;

  const profileRef = db.collection("profiles").doc();
  const batch = db.batch();
  // create(), not set(): if a double-tapped submit races this, the second
  // batch fails as a whole instead of making a second profile.
  batch.create(db.collection("users").doc(uid), {
    role: "learner",
    display_name: input.displayName || name,
    family_id: family?.id ?? null,
    created_at: FieldValue.serverTimestamp(),
  });
  batch.set(profileRef, {
    name,
    grade: input.grade,
    xp_points: 0,
    streak_days: 0,
    owner_user_id: uid,
    member_user_ids: [uid, ...(family?.guardian_user_ids ?? []).filter((g) => g !== uid)],
    family_id: family?.id ?? null,
    created_at: FieldValue.serverTimestamp(),
  });
  for (const subject of DEFAULT_SUBJECTS[input.grade]) {
    batch.set(db.collection("subjects").doc(), { profile_id: profileRef.id, ...subject });
  }
  await batch.commit();

  return {
    user: { id: uid, role: "learner", display_name: input.displayName || name, family_id: family?.id ?? null },
    profile_id: profileRef.id,
    join_code: null,
  };
}

/** A learner who skipped the code at sign-up links to a family later. */
export async function joinFamily(uid: string, rawCode: string): Promise<AppUser> {
  const db = getAdminDb();
  const user = await getAppUser(uid);
  if (!user) throw new FamilyError("Finish setting up your account first.", 409);
  if (user.role !== "learner") throw new FamilyError("Only student accounts join a family with a code.", 400);
  if (user.family_id) throw new FamilyError("You're already linked to a family.", 409);
  const family = await familyByCode(db, rawCode);

  const owned = await db.collection("profiles").where("owner_user_id", "==", uid).get();
  const batch = db.batch();
  batch.update(db.collection("users").doc(uid), { family_id: family.id });
  for (const d of owned.docs) {
    batch.update(d.ref, {
      family_id: family.id,
      member_user_ids: FieldValue.arrayUnion(...family.guardian_user_ids),
    });
  }
  await batch.commit();
  return { ...user, family_id: family.id };
}

/** Replace the family's code (e.g. after sharing it too widely). Old code stops working immediately. */
export async function regenerateCode(user: AppUser): Promise<string> {
  if (user.role !== "guardian" || !user.family_id) throw new FamilyError("Only parents have a family code.", 403);
  const db = getAdminDb();
  const familyRef = db.collection("families").doc(user.family_id);
  const old = (await familyRef.get()).data()?.join_code as string | undefined;
  const code = await allocateCode(db, user.family_id);
  await familyRef.update({ join_code: code });
  if (old) await db.collection("family_codes").doc(old).delete();
  return formatCode(code);
}

// Everything that belongs to one kid's profile (same list as
// scripts/data/move-progress.mjs).
const PER_PROFILE = ["subjects", "study_materials", "quiz_results", "chapter_progress", "assessments"];

async function guardianKid(user: AppUser, profileId: string) {
  if (user.role !== "guardian" || !user.family_id) throw new FamilyError("Only parents can change kids.", 403);
  const ref = getAdminDb().collection("profiles").doc(profileId);
  const snap = await ref.get();
  if (!snap.exists || snap.data()!.family_id !== user.family_id) throw new FamilyError("That kid isn't in your family.", 404);
  return { ref, data: snap.data()! };
}

/** A parent fixes a kid's name (what the app shows; the kid's sign-in name stays). */
export async function renameKid(user: AppUser, profileId: string, rawName: string): Promise<void> {
  const name = rawName.trim();
  if (!name || name.length > 40) throw new FamilyError("Names need 1 to 40 letters.", 400);
  const { ref } = await guardianKid(user, profileId);
  await ref.update({ name });
}

/**
 * A parent removes a kid added by mistake: the profile and all its progress
 * go. If the kid had their own login, its user record goes too, so that login
 * can sign up and join the family again later. The login itself (Firebase sign-in)
 * stays. Pages saved on disk (Kids pages/) are kept.
 */
async function profileDocRefs(profileId: string) {
  const db = getAdminDb();
  const refs: DocumentReference[] = [];
  for (const c of PER_PROFILE) {
    const snap = await db.collection(c).where("profile_id", "==", profileId).get();
    refs.push(...snap.docs.map((d) => d.ref));
  }
  return refs;
}

/** The kid login's user record, if that login owns no profile but `exceptProfileId`. */
async function orphanedLoginRef(owner: string | undefined, guardianId: string, exceptProfileId: string) {
  if (!owner || owner === guardianId) return null;
  const db = getAdminDb();
  const others = await db.collection("profiles").where("owner_user_id", "==", owner).get();
  const ownerUser = await getAppUser(owner);
  return ownerUser?.role === "learner" && others.docs.every((d) => d.id === exceptProfileId)
    ? db.collection("users").doc(owner)
    : null;
}

async function deleteAll(refs: DocumentReference[]) {
  const db = getAdminDb();
  for (let i = 0; i < refs.length; i += 400) {
    const batch = db.batch();
    for (const r of refs.slice(i, i + 400)) batch.delete(r);
    await batch.commit();
  }
}

export async function removeKid(user: AppUser, profileId: string): Promise<{ deleted: number }> {
  const { ref, data } = await guardianKid(user, profileId);
  const refs = await profileDocRefs(profileId);
  const login = await orphanedLoginRef(data.owner_user_id, user.id, profileId);
  if (login) refs.push(login);
  // Profile last, so a half-finished removal still shows the kid to retry.
  refs.push(ref);
  await deleteAll(refs);
  return { deleted: refs.length };
}

/**
 * Give a kid's profile (with its progress) to another kid's own login: that
 * login's new, empty profile is deleted and the login opens this one instead.
 * For "progress is on Kiddo, but the kid signs in with their real login".
 * Nothing is copied, so every quiz, chapter and test keeps its id.
 */
export async function handOverKid(user: AppUser, fromId: string, toId: string): Promise<void> {
  if (fromId === toId) throw new FamilyError("Pick a different login.", 400);
  const db = getAdminDb();
  const from = await guardianKid(user, fromId);
  const to = await guardianKid(user, toId);
  const newOwner = to.data.owner_user_id as string;
  if ((await getAppUser(newOwner))?.role !== "learner") throw new FamilyError("Pick a kid who signs in with their own login.", 400);
  if (newOwner === from.data.owner_user_id) throw new FamilyError("That login already opens this profile.", 400);
  if (from.data.grade !== to.data.grade) throw new FamilyError(`Grades differ (${from.data.grade} and ${to.data.grade}).`, 400);
  for (const c of ["quiz_results", "chapter_progress"]) {
    const used = await db.collection(c).where("profile_id", "==", toId).limit(1).get();
    if (!used.empty) throw new FamilyError(`${to.data.name}'s login already has progress of its own. Remove that profile first, or ask for help.`, 409);
  }
  const family = await db.collection("families").doc(user.family_id!).get();
  const guardians: string[] = family.data()?.guardian_user_ids ?? [];
  const oldLogin = await orphanedLoginRef(from.data.owner_user_id, user.id, fromId);

  // Hand over first: if the cleanup below fails, the kid can already practise.
  await from.ref.update({
    owner_user_id: newOwner,
    member_user_ids: [newOwner, ...guardians.filter((g) => g !== newOwner)],
    handed_over_from: from.data.owner_user_id ?? null,
    handed_over_at: FieldValue.serverTimestamp(),
  });
  const refs = await profileDocRefs(toId);
  if (oldLogin) refs.push(oldLogin);
  refs.push(to.ref);
  await deleteAll(refs);
}

/** How each kid in the family signs in: profile id -> username (null: no login of their own). */
export async function kidLogins(user: AppUser): Promise<Record<string, string | null>> {
  if (user.role !== "guardian" || !user.family_id) throw new FamilyError("Only parents can see this.", 403);
  const profiles = await getAdminDb().collection("profiles").where("family_id", "==", user.family_id).get();
  const owners = Array.from(new Set(profiles.docs.map((d) => d.data().owner_user_id as string).filter((o) => o && o !== user.id)));
  const found = owners.length ? (await getAdminAuth().getUsers(owners.map((uid) => ({ uid })))).users : [];
  const names = new Map(found.filter((u) => u.email).map((u) => [u.uid, loginName(u.email)]));
  return Object.fromEntries(profiles.docs.map((d) => [d.id, names.get(d.data().owner_user_id) ?? null]));
}

/**
 * A parent sets how a kid signs in: a forgotten password, a new username, or
 * a first login for a profile the parent added. The kid's progress stays on
 * the same profile either way.
 */
export async function setKidLogin(user: AppUser, profileId: string, username: string, password: string): Promise<string> {
  const email = loginEmail(username);
  if (!email) throw new FamilyError(loginProblem(username) ?? "That username can't be used.", 400);
  if (password.length < 6) throw new FamilyError("Passwords need at least 6 characters.", 400);
  const { ref, data } = await guardianKid(user, profileId);
  const auth = getAdminAuth();
  const owner = data.owner_user_id as string;
  try {
    if (owner && owner !== user.id) {
      const existing = await auth.getUser(owner).catch(() => null);
      if (existing) await auth.updateUser(owner, { email, password });
      else await auth.createUser({ uid: owner, email, password });
      return loginName(email);
    }
    // A profile the parent added: give it a login of its own.
    const created = await auth.createUser({ email, password });
    const db = getAdminDb();
    const family = await db.collection("families").doc(user.family_id!).get();
    const guardians: string[] = family.data()?.guardian_user_ids ?? [];
    const batch = db.batch();
    batch.create(db.collection("users").doc(created.uid), {
      role: "learner",
      display_name: data.name ?? "",
      family_id: user.family_id,
      created_at: FieldValue.serverTimestamp(),
    });
    batch.update(ref, { owner_user_id: created.uid, member_user_ids: [created.uid, ...guardians.filter((g) => g !== created.uid)] });
    await batch.commit();
    return loginName(email);
  } catch (err) {
    if ((err as { code?: string }).code === "auth/email-already-exists") throw new FamilyError("That username is taken. Try another.", 409);
    throw err;
  }
}
