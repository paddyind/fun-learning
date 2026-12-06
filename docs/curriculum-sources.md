# Curriculum sources and question banks

How a student's own school books become chapter lists and leveled practice questions in Fun Learning, without any book content entering git.

## Why

The built-in chapter list (`lib/curriculum.ts`) is generic NCERT and Cambridge titles. Real schools use their own books. For example, a Lighthouse Learning school uses its own Learner's Book and Home Connect books, at a higher level than the generic list (Grade 3 Maths adds and subtracts 4-digit numbers with regrouping). Questions written without the book come out too easy. So the source of truth for a student is **their own books**, turned into a **content pack** on the parent's machine.

## The pieces

```
Source adapter          Content pack (outside git)               Bank builder (in repo)         App
──────────────          ──────────────────────────               ──────────────────────         ───
lighthouse-curriculum   $CURRICULUM_DIR/<Grade N>/               scripts/curriculum/            imports banks
skill (portal login,    ├── index.json                           build-bank.mjs                 (next step)
on demand)        ───►  ├── <Subject>/NN - Title.pdf     ───►    (Gemini, one-off      ───►
PDF upload (future)     ├── _rag/pages/<Subject> - NN - Title.md  per chapter)
photo upload (today)    ├── _rag/chunks.jsonl                    
                        └── _bank/<Subject>/NN - Title.json  ◄── writes here
```

- **Source adapters** produce a content pack. They are personal tools and are not part of this repo. Today there is one: the `lighthouse-curriculum` Claude skill (`~/.claude/skills/lighthouse-curriculum`). The parent signs in to the school portal in a browser window the skill opens, and the session stays in `~/.lighthouse-curriculum/`. Other schools need another adapter, or the in-app PDF upload planned in the roadmap.
- **The content pack** is a folder per grade, by default `~/Documents/Lighthouse Curriculum/<Grade N>/`. Set `CURRICULUM_DIR` in `.env.local` to the parent folder.
- **The bank builder** (`scripts/curriculum/build-bank.mjs`) reads each chapter's text and writes a question bank next to it. It refuses to run if `CURRICULUM_DIR` is inside this repo.

## Content pack contract

Any adapter must produce these two things. Everything else (PDFs, `chunks.jsonl`) is optional.

**`index.json`**: one entry per book or chapter:

```json
{ "grade": "Grade 3", "subject": "Mathematics", "title": "Addition and Subtraction",
  "chapter": "Addition and Subtraction", "contentId": 39210,
  "file": "Mathematics/02 - Addition and Subtraction.pdf" }
```

`contentId` must be a number that stays stable across re-downloads; it becomes part of each question id. `file`'s name without `.pdf` (the *stem*, here `02 - Addition and Subtraction`) links the entry to its text.

**`_rag/pages/<subject> - <stem>.md`**: the chapter's text, split by `## Page N` headings, where N is the page within the chapter. Questions cite these page numbers so a kid can go back and re-read.

`_rag/chunks.jsonl` (about 1,000-character chunks with metadata) is for a future "ask the book" search feature. The bank builder doesn't need it, because a whole chapter (at most about 15k tokens) fits in one Gemini request. That is more accurate than retrieving fragments.

## Building question banks

Two ways to write a bank; both produce the same file and go through the same checks.

- **Claude in Claude Code (what this family uses).** No API key. Ask "Make practice questions for Grade 3 Maths: …" in Claude Code; the personal `fun-learning-question-bank` skill (outside git) reads each chapter, writes the bank (maths answers computed by a script, never typed), then runs the check and the import below. This uses the parent's own Claude subscription, so it's for their own family only (see ROADMAP Phase F for other families).
- **Gemini, with `build-bank.mjs`.** Needs a real `GEMINI_API_KEY` in `.env.local`. Described below.

Either way, quizzes are then served from the stored banks without calling AI.

### Checking and importing

```bash
npm run bank:check -- --grade "Grade 3"     # validate every bank; flags stale ones (book text changed)
npm run bank:import -- --grade "Grade 3"    # into the local emulator, for the only family there
npm run bank:import -- --grade "Grade 3" --family-code ABC-234   # if there are several families
npm run bank:import -- --grade "Grade 3" --real                  # on the home host (real Firestore)
```

The import lists **every** chapter of the grade (so any can be picked for a test), adds questions where a bank passes the check, and never touches real Firestore from a dev machine. In the app, chapters appear under **My school books** for every member of that family; chapters without questions show as "coming soon".

### On demand from tests entered in the app

```bash
npm run -s tests:pending    # upcoming tests from "My tests", with has_questions per chapter (JSON)
```

So the loop is: the child or parent adds a test and ticks its chapters in the app → the parent asks Claude Code to "make practice questions for the upcoming test" → the skill reads this list, writes the missing banks, checks and imports them.

### With Gemini

```bash
# What would be built, without calling Gemini
node --env-file=.env.local scripts/curriculum/build-bank.mjs --grade "Grade 3" --dry-run

# Just the chapters in an upcoming assessment
node --env-file=.env.local scripts/curriculum/build-bank.mjs --grade "Grade 3" \
  --subjects Mathematics --chapters "Addition and Subtraction,Multiplication"

# Everything in the default subjects (Mathematics, English, Science, Global Perspectives, Hindi, Technology, Physics, Chemistry, Biology, History, Geography, Computing, French)
node --env-file=.env.local scripts/curriculum/build-bank.mjs --grade "Grade 3"
```

Flags: `--subjects` and `--chapters` (comma lists; chapters match the index's `title` or `chapter`), `--force` (rebuild even if up to date), `--no-verify` (skip the checking pass), `--dry-run`. `GEMINI_BANK_MODEL` overrides `GEMINI_MODEL` for bank building only.

For each chapter the builder:

1. Sends the full chapter text and asks for a parent-facing **summary**, the 4–8 **skills** the chapter teaches (with pages), and **10 questions at each of three levels**:
   - **Warm-up**: one step, the easiest examples the book uses.
   - **Core**: the standard of the book's own exercises.
   - **Challenge**: test-style: word problems, two steps, reasoning, spotting mistakes.
2. Runs **structural checks**: an MCQ has exactly 4 different options that include the answer, a short answer has keywords, there are no duplicates, and nothing depends on a picture.
3. Runs a **checking pass**: Gemini solves every question blind, and any question where it disagrees or finds the question unclear is dropped.
4. Writes `_bank/<Subject>/<stem>.json` with `reviewed: false` and the sha256 of the page text. Re-running skips chapters whose text hasn't changed.

Expect about 20–28 of the 30 questions to survive. A parent can open the JSON, delete bad questions and set `"reviewed": true`.

### Bank file shape

```json
{
  "version": 1, "grade": "Grade 3", "subject": "Mathematics",
  "chapter": "Addition and Subtraction", "title": "Addition and Subtraction",
  "content_id": 39210, "source_hash": "…", "model": "gemini-2.5-flash",
  "generated_at": "2026-12-05T…Z", "reviewed": false,
  "summary": "…",
  "skills": [{ "id": "s1", "name": "Add 4-digit numbers with regrouping", "pages": [4, 5] }],
  "questions": [{
    "id": "39210-1", "skill_id": "s1", "level": 2, "type": "mcq",
    "question": "…", "options": ["…", "…", "…", "…"], "correctAnswer": "…",
    "acceptableKeywords": [], "explanation": "…", "pages": [5]
  }]
}
```

## Keeping the content pack in Google Drive

The scripts read whatever folder `CURRICULUM_DIR` points at (default `~/Documents/Lighthouse Curriculum`), with the same `Grade N/` layout. To avoid copying between machines, keep that folder in the family's own Google Drive and let Google Drive for desktop sync it (ROADMAP P8a). The in-app "Connect Google Drive" is planned (P8b).

**On the Mac (where the books are downloaded and banks written):**
1. Install Google Drive for desktop and sign in with the family's Google account.
2. Move `~/Documents/Lighthouse Curriculum` into `My Drive`, then link the old path to it so the skills keep working unchanged:
   ```bash
   mv ~/Documents/"Lighthouse Curriculum" ~/Library/CloudStorage/GoogleDrive-<account>/"My Drive"/
   ln -s ~/Library/CloudStorage/GoogleDrive-<account>/"My Drive"/"Lighthouse Curriculum" ~/Documents/"Lighthouse Curriculum"
   ```
3. In Drive for desktop, set the folder to **Available offline** (mirror), so the scripts never wait on a download.

**On the Windows home host:**
1. Install Google Drive for desktop, sign in with the same account, and set the folder to **Available offline**. It appears as a drive letter, usually `G:`.
2. WSL doesn't mount that virtual drive by itself. Mount it, then point the scripts at it in `fun-learning/.env.local`:
   ```bash
   sudo mkdir -p /mnt/g && sudo mount -t drvfs G: /mnt/g
   # .env.local
   CURRICULUM_DIR="/mnt/g/My Drive/Lighthouse Curriculum"
   ```
   To mount it at every start, add `G: /mnt/g drvfs defaults 0 0` to `/etc/fstab` in WSL.
3. Then `bank:check` and `bank:import --real` as usual (`docs/home-host.md`).

Keep the folder private: don't share it with anyone outside the family. The books are copyrighted and for your own children's study.

## Privacy rules

- School books are copyrighted and for the family's personal study only. PDFs, page text, chunks and banks stay in `CURRICULUM_DIR` on the parent's machine (or the family's own private Google Drive folder, synced to it) and are never committed. `.gitignore` also blocks `_rag/`, `_bank/` and `curriculum-data/` in case someone copies a pack into the repo by mistake.
- Portal sign-in sessions stay in the adapter's own private folder (`~/.lighthouse-curriculum/`, mode 700). Neither the app nor this repo reads them.
- In the app, bank questions are stored per family (`curriculum_chapters` / `curriculum_banks`, readable only by that family), never in a collection shared with other families.
- Building banks sends chapter text to Google's Gemini API. On the free tier Google may use what you send to improve its products, so prefer a paid-tier key (the cost for a whole grade is cents).

## Adding a grade or another school

1. Produce a content pack for the grade: run the `lighthouse-curriculum` skill after the student moves up (it reads the current grade from the portal), or write an adapter that meets the contract above.
2. `--dry-run` to check every chapter is found, then build the chapters you need.
3. Write the banks (Claude or Gemini), `npm run bank:check`, then `npm run bank:import`.
