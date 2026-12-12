# Data Model

Firestore, native mode. All types are defined once in `lib/db.ts` — treat that file as the source of truth; this document explains the *why*, not a duplicate schema that can drift.

## Collections

All user ids below are the Firebase Authentication user id (== `session.user.id` in API routes == `request.auth.uid` in the rules). Accounts made before 2026-12-13 kept their Keycloak id as their Firebase id (`npm run -s accounts`).

### `users/{uid}`

```ts
{ role: "guardian" | "learner"; display_name: string; family_id: string | null; created_at: Timestamp }
```

Created once, at onboarding (`/api/onboarding`), or automatically for a pre-2026-11-29 parent by `/api/me`. **Server-written only**; a user can read their own doc. No doc = signed in but not onboarded yet (the app shows the onboarding modal).

### `families/{id}` and `family_codes/{code}`

```ts
families:     { guardian_user_ids: string[]; join_code: string /* "ABC234" */; created_at: Timestamp }
family_codes: { family_id: string; created_at: Timestamp }   // doc id = the code, for lookup
```

Created when a parent onboards. A kid entering the code (at onboarding, or later on the Family page) gets the family's guardians added to their profile's `member_user_ids`. "Get a new code" replaces `join_code` and deletes the old `family_codes` doc; already-linked kids stay linked. **Server-written only**; guardians can read their family, nobody can read `family_codes`. Codes use 6 characters from an alphabet without 0/O/1/I/L.

### `profiles`

```ts
{
  id: string;
  name: string;
  grade: "Grade 3 CBSE" | "Grade 6 IGCSE";
  xp_points: number;
  streak_days: number;
  owner_user_id: string;      // whose profile it is: the kid's own account, or the guardian for a managed profile
  member_user_ids: string[];  // who may use it: owner + the family's guardians. Rules and listProfiles() key on this.
  family_id: string | null;
  parent_user_id?: string;    // legacy (before 2026-11-29); /api/me migrates these to the fields above
  created_at: Timestamp;
}
```

The access root of the whole data model — every other collection is authorized by walking back to the `profiles` doc it belongs to (see `firestore.rules`). A kid's own profile is created server-side at onboarding; a guardian can also create a **managed** profile client-side (owner = members = themselves) for a kid without a login.

### `subjects`

```ts
{ id: string; profile_id: string; name: "Math" | "Science" | "English" | "Social Studies"; icon: string; }
```

Seeded automatically when a profile is created, from `lib/subjects.ts`'s grade-specific `DEFAULT_SUBJECTS` (client-side via `seedDefaultSubjects` for managed profiles, server-side in `/api/onboarding` for kids' own). `icon` is a string key looked up in `lib/icons.ts`'s `ICONS` map, not a stored component reference.

### `study_materials`

```ts
{
  id: string;
  subject_id: string;
  profile_id: string;
  title: string;          // chapter title, user-entered
  volume_tag: string;     // e.g. "Term 1 Vol 1"
  image_url?: string;     // legacy only: photos stopped being stored on 2026-11-29
  extracted_text: string; // Gemini's markdown extraction
  created_at: Timestamp;
}
```

Written server-side (`app/api/ocr/route.ts`, admin SDK) immediately after a successful Gemini extraction — never written client-side. On a computer with a books folder, the same route also keeps the photo and text as `Kids pages/<kid>/<YYYY-MM-DD HHMMSS> - <subject> - <title>.md` (front matter carries `study_material_id`), outside Firestore (`lib/books.ts`, `docs/curriculum-sources.md` → "Books").

### `quiz_results`

```ts
{
  id: string;
  profile_id: string;
  subject_id: string;
  topic: string;              // currently the subject name at time of the attempt
  score: number;
  total_questions: number;
  weak_concepts: string[];    // per-question topic labels for questions answered incorrectly
  created_at: Timestamp;
}
```

Written client-side (`lib/db.ts`'s `createQuizResult`) once a run completes. For AI quizzes (`/dashboard/quiz`) the questions aren't stored; they're regenerated on every attempt via `/api/generate-quiz`.

School-book practice (`/dashboard/practice`) writes here too, so the Family page counts it: `subject_id` is `school:<Subject>`, `topic` is `<Subject>: <Chapter>`, `weak_concepts` are the names of the skills missed, plus `chapter_id` and `answers: [{question_id, level, correct, given}]` (`given`, the answer typed or picked, is stored from 2026-12-06; older entries lack it). A round started from a test ("Practise for this test") has no `chapter_id` but carries `assessment_id`. A timed mock test (`/dashboard/mock`) adds `mode: "mock"`, `assessment_id`, `seconds_used` and `seconds_allowed`, with `topic` `Mock test: <test name>` and no `chapter_id`. The history page (`/dashboard/history`) reads these entries back and finds each question in its chapter bank from the question id (`<contentId>-<n>`).

### `curriculum_chapters` and `curriculum_banks`

A family's school-book chapters, imported by `scripts/curriculum/import-bank.mjs` from the parent's content pack (`docs/curriculum-sources.md`). Every chapter in the grade is listed (so any can go into a test's portions); only chapters with a bank have `question_count > 0` and a `curriculum_banks` doc. Both use the id `{family_id}__{content_id}`, so re-importing replaces a chapter.

```ts
// curriculum_chapters: what the chapter list needs
{ family_id, grade_number, grade_label, subject, chapter, title, order, content_id,
  source, source_hash, summary, skills: [{id, name, pages}], question_count,
  level_counts: {"1","2","3"}, reviewed, generated_by, imported_at }
// curriculum_banks: the questions, loaded only when a chapter is opened
{ family_id, questions: [{ id, skill_id, level: 1|2|3, type, question, options,
  correctAnswer, acceptableKeywords, explanation, pages }] }
```

Read by any signed-in user whose `users/{uid}.family_id` matches; never written by clients.

### `assessments`

```ts
{ profile_id, title, subject, date /* "YYYY-MM-DD" */, chapter_ids: string[] /* curriculum_chapters ids */,
  notes, created_by, created_at,
  mock?: { questions, minutes } | null /* timed mock test, only when added (off by default) */ }
```

An upcoming school test and its portions, created in the app (`/dashboard/assessments`) by the student or a guardian. Access follows the profile. `npm run tests:pending` lists upcoming tests and which chapters still need questions.

### `chapter_progress/{profile_id}__{chapter_id}`

```ts
{ profile_id, chapter_id, level /* where the next session starts */, best_level, sessions,
  answered, correct, last_score_pct, seen: {question_id: count},
  skill_stats: {skill_id: {answered, correct}}, updated_at }
```

Written client-side at the end of each practice session; access follows the profile, like `quiz_results`. The level rules live in `lib/adaptive.ts`.

### `demo_feedback`

```ts
{ edition /* DEMO_EDITION.id, or "unknown" */, role /* parent|teacher|student|other|null */,
  rating /* 1–5 or null */, votes: {topic_id: "yes" | "no"}, pay /* DEMO_PAY id or null */,
  liked, missing /* ≤1000 chars */, name, contact /* optional, ≤100 chars */, created_at }
```

Feedback from the public product tour (`/demo`), written only by `/api/demo-feedback` (Admin SDK, after `lib/demoFeedback.ts` cleans it). Not tied to any family or account. Clients can neither read nor write it (explicit deny in `firestore.rules`); `npm run -s feedback:list` summarises it without names or contacts. Topic and pay ids come from `lib/demo.ts` and must not be renamed once used.

## Relationships

```
families (1) ──< users (guardians + linked kids, via family_id)
users (1)    ──< profiles (via owner_user_id; one for a kid's own account)
profiles (1) ──< subjects (3–4, seeded per grade)
profiles (1) ──< study_materials (N)
profiles (1) ──< quiz_results (N)
profiles (1) ──< chapter_progress (one per chapter practised)
profiles (1) ──< assessments (N)
families (1) ──< curriculum_chapters / curriculum_banks (one per book chapter)
subjects (1) ──< study_materials (N)
subjects (1) ──< quiz_results (N)
```

No collection references a Firebase Auth user directly — user ids are the NextAuth session id, and the Firebase custom-token bridge (see `docs/architecture.md`) is what lets Firestore rules verify it via `request.auth.uid`.

## Indexes

Defined in `firestore.indexes.json`:

- `quiz_results`: `(profile_id, created_at desc)` and `(profile_id, subject_id, created_at desc)` — the Revision Hub's history/aggregation queries.
- `study_materials`: same two composites — the "most recent material for a subject" lookup in `/api/generate-quiz` and the upload history list.

If a new query needs a composite index, Firestore's own runtime error gives you the exact definition to add here — don't guess it by hand.

## Security rules summary

`firestore.rules`: `profiles` are readable/updatable by anyone in `member_user_ids`; updates may only touch `xp_points`, `streak_days`, `name`, `grade` (never membership); only the owner can delete. Every other app collection is authorized by a `get()` on its `profiles` doc with the same membership check, except `curriculum_chapters` and `curriculum_banks`, which are read-only to members of the owning family (`inFamily`: a `get()` on the requester's `users` doc). `users` (own doc only) and `families` (guardians only) are read-only to clients; `family_codes` and `demo_feedback` are closed. Server routes using the Admin SDK mirror the profile check in `lib/profileAccess.ts`. See `docs/architecture.md` for why `request.auth` is populated at all (the custom-token bridge) — without it these rules are unsatisfiable by design (deny-by-default).

Cloud Storage isn't used (photos are sent straight to `/api/ocr` and discarded), so there are no Storage rules.

## Backup & restore

See `docs/backup.md`.
