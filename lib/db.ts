import {
  collection,
  doc,
  addDoc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  serverTimestamp,
  increment,
  type Timestamp,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { DEFAULT_SUBJECTS } from "@/lib/subjects";
import type { MockSettings } from "@/lib/mock";

export type Grade = "Grade 3 CBSE" | "Grade 6 IGCSE";
// "Social Studies" is kept for backward-compat with profiles seeded before
// subjects became grade-specific (see DEFAULT_SUBJECTS) — no longer issued
// to new profiles.
export type SubjectName = "Math" | "Science" | "English" | "Social Studies" | "EVS" | "Global Perspectives";

export type UserRole = "guardian" | "learner";

/** users/{uid} — written only by server routes (see lib/family-server.ts). */
export interface AppUser {
  id: string;
  role: UserRole;
  display_name: string;
  family_id: string | null;
}

/** families/{id} — written only by server routes. */
export interface Family {
  id: string;
  guardian_user_ids: string[];
  join_code: string;
}

export interface Profile {
  id: string;
  name: string;
  grade: Grade;
  xp_points: number;
  streak_days: number;
  /** The user whose learner profile this is (a kid's own account, or the guardian for a profile they manage). */
  owner_user_id: string;
  /** Everyone who may read/write this profile: the owner plus the family's guardians. Firestore rules key on this. */
  member_user_ids: string[];
  family_id: string | null;
  /** Legacy (before 2026-11-29): migrated to owner/member fields by GET /api/me. */
  parent_user_id?: string;
  created_at: Timestamp;
}

export interface Subject {
  id: string;
  profile_id: string;
  name: SubjectName;
  icon: string;
}

export interface StudyMaterial {
  id: string;
  subject_id: string;
  profile_id: string;
  title: string;
  volume_tag: string;
  /** Only on materials created before photos stopped being stored (2026-11-29). */
  image_url?: string;
  extracted_text: string;
  created_at: Timestamp;
}

export interface QuizResult {
  id: string;
  profile_id: string;
  subject_id: string;
  topic: string;
  score: number;
  total_questions: number;
  weak_concepts: string[];
  /** Set for school-book practice sessions (curriculum_chapters id). */
  chapter_id?: string;
  /** Per-question detail for school-book practice and mocks, in the order asked; `given` is what was answered (since 2026-12-06). */
  answers?: { question_id: string; level: number; correct: boolean; given?: string }[];
  /** "mock" for a timed mock test (lib/mock.ts); absent for practice. */
  mode?: "mock";
  /** The test a mock belongs to. */
  assessment_id?: string;
  /** Mock tests: seconds used, and the time limit in seconds. */
  seconds_used?: number;
  seconds_allowed?: number;
  created_at: Timestamp;
}

// ---------- school-book curriculum (docs/curriculum-sources.md) ----------
// Written only by scripts/curriculum/import-bank.mjs (Admin SDK); readable by
// members of the owning family. One chapter of one book per document, keyed
// `${family_id}__${content_id}` so re-importing replaces it.

export interface ChapterSkill {
  id: string;
  name: string;
  pages: number[];
}

/** curriculum_chapters/{id}: what the chapter list needs, without the questions. */
export interface CurriculumChapter {
  id: string;
  family_id: string;
  grade_number: number;
  grade_label: string;
  subject: string;
  chapter: string;
  title: string;
  /** Position in the book's subject list (the NN in "NN - Title"). */
  order: number;
  content_id: number;
  source: string;
  source_hash: string;
  summary: string;
  skills: ChapterSkill[];
  question_count: number;
  level_counts: Record<"1" | "2" | "3", number>;
  reviewed: boolean;
  generated_by: string;
}

export interface BankQuestion {
  id: string;
  skill_id: string;
  level: number;
  type: "mcq" | "short_answer";
  question: string;
  options: string[];
  correctAnswer: string;
  acceptableKeywords: string[];
  explanation: string;
  /** Pages within the chapter to re-read. */
  pages: number[];
}

/** curriculum_banks/{same id as the chapter}: the chapter's questions. */
export interface CurriculumBank {
  id: string;
  family_id: string;
  questions: BankQuestion[];
}

/** chapter_progress/{profile_id}__{chapter_id}: one student's progress on one chapter. */
export interface ChapterProgress {
  id: string;
  profile_id: string;
  chapter_id: string;
  /** Level the next session starts at (1 Warm-up, 2 Core, 3 Challenge). */
  level: number;
  best_level: number;
  sessions: number;
  answered: number;
  correct: number;
  last_score_pct: number;
  /** How many times each question has been answered. */
  seen: Record<string, number>;
  skill_stats: Record<string, { answered: number; correct: number }>;
  updated_at?: Timestamp;
}

/**
 * assessments/{id}: an upcoming school test and its portions, for one profile.
 * Created in the app by the student or a guardian (/dashboard/assessments).
 */
export interface Assessment {
  id: string;
  profile_id: string;
  title: string;
  subject: string;
  /** Test day, "YYYY-MM-DD" (a calendar date, no time zone). */
  date: string;
  /** curriculum_chapters ids in the portions. */
  chapter_ids: string[];
  /** Free text from the portions sheet, e.g. "pages 40-55, tables 2-9". */
  notes: string;
  created_by: string;
  /** Timed mock test, only when the student or a parent adds one (off by default). */
  mock?: MockSettings | null;
  created_at?: Timestamp;
}

export async function setAssessmentMock(id: string, mock: MockSettings | null): Promise<void> {
  await updateDoc(doc(db, "assessments", id), { mock });
}

export async function listAssessments(profileId: string): Promise<Assessment[]> {
  const q = query(collection(db, "assessments"), where("profile_id", "==", profileId));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Assessment).sort((a, b) => a.date.localeCompare(b.date));
}

export async function getAssessment(id: string): Promise<Assessment | null> {
  const snap = await getDoc(doc(db, "assessments", id));
  return snap.exists() ? ({ id: snap.id, ...snap.data() } as Assessment) : null;
}

export async function createAssessment(input: Omit<Assessment, "id" | "created_at">): Promise<string> {
  const ref = await addDoc(collection(db, "assessments"), { ...input, created_at: serverTimestamp() });
  return ref.id;
}

export async function deleteAssessment(id: string): Promise<void> {
  await deleteDoc(doc(db, "assessments", id));
}

/** Whole days from today (local) to a "YYYY-MM-DD" date; negative once it has passed. */
export function daysUntil(date: string, today = new Date()): number {
  const [y, m, d] = date.split("-").map(Number);
  const target = new Date(y, m - 1, d).getTime();
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
  return Math.round((target - start) / 86_400_000);
}

/** "Grade 3 CBSE" → 3. School-book chapters are keyed by grade number, not board. */
export function gradeNumber(grade: string): number {
  const m = grade.match(/\d+/);
  return m ? Number(m[0]) : 0;
}

export async function listCurriculumChapters(familyId: string, grade: number): Promise<CurriculumChapter[]> {
  const q = query(
    collection(db, "curriculum_chapters"),
    where("family_id", "==", familyId),
    where("grade_number", "==", grade),
  );
  const snap = await getDocs(q);
  return snap.docs
    .map((d) => ({ id: d.id, ...d.data() }) as CurriculumChapter)
    .sort((a, b) => a.subject.localeCompare(b.subject) || a.order - b.order);
}

export async function getCurriculumChapter(chapterId: string): Promise<CurriculumChapter | null> {
  const snap = await getDoc(doc(db, "curriculum_chapters", chapterId));
  return snap.exists() ? ({ id: snap.id, ...snap.data() } as CurriculumChapter) : null;
}

export async function getCurriculumBank(chapterId: string): Promise<CurriculumBank | null> {
  const snap = await getDoc(doc(db, "curriculum_banks", chapterId));
  return snap.exists() ? ({ id: snap.id, ...snap.data() } as CurriculumBank) : null;
}

const progressId = (profileId: string, chapterId: string) => `${profileId}__${chapterId}`;

export async function listChapterProgress(profileId: string): Promise<ChapterProgress[]> {
  const q = query(collection(db, "chapter_progress"), where("profile_id", "==", profileId));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as ChapterProgress);
}

export async function getChapterProgress(profileId: string, chapterId: string): Promise<ChapterProgress | null> {
  const snap = await getDoc(doc(db, "chapter_progress", progressId(profileId, chapterId)));
  return snap.exists() ? ({ id: snap.id, ...snap.data() } as ChapterProgress) : null;
}

export async function saveChapterProgress(progress: Omit<ChapterProgress, "id" | "updated_at">): Promise<void> {
  await setDoc(doc(db, "chapter_progress", progressId(progress.profile_id, progress.chapter_id)), {
    ...progress,
    updated_at: serverTimestamp(),
  });
}

// ---------- profiles ----------

/** A profile managed by the signed-in user (e.g. a guardian adding a kid who has no login of their own). */
export async function createProfile(input: {
  name: string;
  grade: Grade;
  user_id: string;
  family_id: string | null;
}): Promise<string> {
  const ref = await addDoc(collection(db, "profiles"), {
    name: input.name,
    grade: input.grade,
    xp_points: 0,
    streak_days: 0,
    owner_user_id: input.user_id,
    member_user_ids: [input.user_id],
    family_id: input.family_id,
    created_at: serverTimestamp(),
  });
  return ref.id;
}

export async function getProfile(profileId: string): Promise<Profile | null> {
  const snap = await getDoc(doc(db, "profiles", profileId));
  return snap.exists() ? ({ id: snap.id, ...snap.data() } as Profile) : null;
}

/** Every profile the user may access: their own, plus (for guardians) their family's kids. */
export async function listProfiles(userId: string): Promise<Profile[]> {
  const q = query(collection(db, "profiles"), where("member_user_ids", "array-contains", userId));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Profile);
}

export async function addProfileXp(profileId: string, xpDelta: number): Promise<void> {
  await updateDoc(doc(db, "profiles", profileId), {
    xp_points: increment(xpDelta),
  });
}

export async function setProfileStreak(profileId: string, streakDays: number): Promise<void> {
  await updateDoc(doc(db, "profiles", profileId), {
    streak_days: streakDays,
  });
}

// ---------- subjects ----------

export async function createSubject(input: {
  profile_id: string;
  name: SubjectName;
  icon: string;
}): Promise<string> {
  const ref = await addDoc(collection(db, "subjects"), input);
  return ref.id;
}

export async function listSubjects(profileId: string): Promise<Subject[]> {
  const q = query(collection(db, "subjects"), where("profile_id", "==", profileId));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Subject);
}

export async function deleteSubject(subjectId: string): Promise<void> {
  await deleteDoc(doc(db, "subjects", subjectId));
}

export { DEFAULT_SUBJECTS };

export async function seedDefaultSubjects(profileId: string, grade: Grade): Promise<void> {
  await Promise.all(
    DEFAULT_SUBJECTS[grade].map((subject) => createSubject({ profile_id: profileId, ...subject }))
  );
}

// ---------- study_materials ----------

export async function createStudyMaterial(input: {
  subject_id: string;
  profile_id: string;
  title: string;
  volume_tag: string;
  extracted_text: string;
}): Promise<string> {
  const ref = await addDoc(collection(db, "study_materials"), {
    ...input,
    created_at: serverTimestamp(),
  });
  return ref.id;
}

export async function getStudyMaterial(materialId: string): Promise<StudyMaterial | null> {
  const snap = await getDoc(doc(db, "study_materials", materialId));
  return snap.exists() ? ({ id: snap.id, ...snap.data() } as StudyMaterial) : null;
}

export async function listStudyMaterials(profileId: string, subjectId?: string): Promise<StudyMaterial[]> {
  const constraints = subjectId
    ? [where("profile_id", "==", profileId), where("subject_id", "==", subjectId)]
    : [where("profile_id", "==", profileId)];
  const q = query(collection(db, "study_materials"), ...constraints, orderBy("created_at", "desc"));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as StudyMaterial);
}

// ---------- quiz_results ----------

export async function createQuizResult(input: {
  profile_id: string;
  subject_id: string;
  topic: string;
  score: number;
  total_questions: number;
  weak_concepts: string[];
  chapter_id?: string;
  answers?: QuizResult["answers"];
  mode?: QuizResult["mode"];
  assessment_id?: string;
  seconds_used?: number;
  seconds_allowed?: number;
}): Promise<string> {
  const ref = await addDoc(collection(db, "quiz_results"), {
    ...input,
    created_at: serverTimestamp(),
  });
  return ref.id;
}

export async function getQuizResult(id: string): Promise<QuizResult | null> {
  const snap = await getDoc(doc(db, "quiz_results", id));
  return snap.exists() ? ({ id: snap.id, ...snap.data() } as QuizResult) : null;
}

export async function listQuizResults(profileId: string, subjectId?: string): Promise<QuizResult[]> {
  const constraints = subjectId
    ? [where("profile_id", "==", profileId), where("subject_id", "==", subjectId)]
    : [where("profile_id", "==", profileId)];
  const q = query(collection(db, "quiz_results"), ...constraints, orderBy("created_at", "desc"));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as QuizResult);
}
