# User Guide

## Signing up and signing in

Open the family's app address (a `https://….vercel.app` link) in any browser, then **Sign in** with a username and password. First time? Tap **Create an account**.

- **Kids** pick a username and password (no email needed; letters and numbers, at least 3), then choose **I'm a student** and enter their name, grade and the **family code** from a parent. No code yet? Skip it, and enter it later on the Family page (heart icon at the top).
- **Parents** create an account the same way (a username, or your email so you can reset your own password) and choose **I'm a parent**. You get a family code to share with your kids.
- **Forgot the password?** Kids ask a parent: on the Family page, **Password** sets a new one. Parents who signed up with an email tap **Forgot password?** on the sign-in page.

Everything a kid does is saved to their own account, so they pick up where they left off on any phone, tablet or laptop.

## For parents: the Family page

Tap the heart icon in the dashboard header. It shows:

- your **family code** (copy it, or **Get a new code** if it was shared too widely; kids already linked stay linked);
- each linked kid's XP and streak, quizzes in the last 7 and 30 days, average score, topics that need practice, and recent quizzes;
- **Open dashboard** to see the app as that kid;
- under each kid, the **username they sign in with** (or "no login yet"), and the fixes:
  - **Password** sets a new password, or a new username, when a kid forgets. For a kid you added yourself it says **Make a login** and gives them their own.
  - **Rename** changes the name the app shows (the kid's username stays).
  - **Remove** deletes a kid added by mistake, with all their progress, after you type the kid's name back. Their login can sign up and join the family again later.
  - **Give to login** hands a profile, with all its progress, to a kid's own login in the same grade (that login's new, empty profile is deleted). Use it when the progress sits on a profile the kid can't sign in to. The kid signs in once with their own username first.

A kid without their own login can still have a profile under your account: choose **Add a profile** in the profile picker (people icon). Switch between profiles from the same icon.

## For parents: updating the school books

Practice questions come from your child's own school books. Update them at the start of each term, when the school adds books, or before a test. The same steps are on the app's Help page (`/help#school-books`).

1. **Open Claude on the family Mac**, in the "My Projects" folder. Everything below is typed to Claude in plain words.
2. **Ask for the books:** "Update my child's school books." For only some subjects: "Update the Maths and Science books."
3. **Sign in to the school portal, if asked.** A browser window may open on the portal. Sign in there with your child's school account. Never type the password into the chat. When you see your child's portal home page, go back to Claude and type "done".
4. **Wait while the books are saved.** Each book is saved as a PDF and every page is read. The first time for a grade takes about 20–40 minutes; later updates only fetch new books. Keep the Mac awake and on Wi-Fi.
5. **Check the summary.** Claude lists new or changed books. "No pages yet" means the school hasn't uploaded that book. Try again in a few days.
6. **Make practice questions for the test:** easiest is to add the test in the app first (**My tests › Add a test**, tick its chapters), then type "Make practice questions for the upcoming test." Or name the chapters: "Make practice questions for Grade 3 Maths: Fractions, Time and Money." A photo of the portions sheet works too. Claude adds them to the app, under "My school books".

- **Where are the books?** Documents › Lighthouse Curriculum › Grade N › Subject, on the Mac.
- **Two children, or a different grade?** "Switch the school portal to my other child." In the window, sign out of the portal, sign in with the other child's account, type "done", then follow the steps. Each grade has its own folder.
- **New school year?** Same steps. The new grade gets a new folder; last year's stays.
- **Privacy:** the books stay on the Mac and are for your own children's study only. Don't copy or share the folder.

How it works underneath: `docs/curriculum-sources.md`.

## My school books (practice)

Tap **My school books** on the dashboard (or the books icon at the top). Pick a subject, then a chapter.

- Each round is up to 10 questions from the child's own book, at three levels: **Warm-up**, **Core** and **Challenge**.
- Two right in a row moves up a level; two wrong in a row moves back down and shows how to solve it. The next round starts where the last one ended.
- Every answer says which chapter page to re-read. The end screen lists the skills to read again.
- Chapter cards show **New**, **Practising** or **Strong** (finished at Challenge with 80% or more). Harder questions earn more XP (10, 15 or 20).
- Parents see the rounds on the Family page with the rest of the quizzes.

## My tests (assessment portions)

From the dashboard's **My tests** card (or the link on My school books), tap **Add a test**: a name, the date, the subject, and tick the chapters in the portions. A test can span several chapters. Easiest: paste the portions (the school's message or the sheet's text) into **Paste the portions** and tap **Find the chapters**: it picks the subject and ticks every chapter it names, by title or number ("Ch 2", "Units 3-5"). Check the ticks and fix any by hand. Notes from the portions sheet (pages, tables) are optional.

- The dashboard counts down to the next test.
- Each test shows a **Ready** bar (from the level reached and the last score on each chapter) and each chapter's New / Practising / Strong.
- **Practise for this test** mixes questions from just those chapters, starting at the lowest level among them. A chapter only moves up when it's answered right at the new level.
- Chapters marked "no questions yet" need a parent to make them (step 6 of "updating the school books" above).
- **Timed mock test (optional, off by default).** Practice is the normal way to prepare. If the child or a parent wants a final dress rehearsal, tap **Want a timed mock test? Add one** on the test and choose the number of questions (10–30) and the minutes. The start screen lets the child change the size (10, 15, 20 or 30 questions) each time, to match the real paper. Questions come from all the test's chapters, mostly Core with some Warm-up and Challenge. **Retries** get questions not used in earlier attempts (until the chapters run out) with the options in a new order, and every attempt is kept: the test card shows "N attempts: review them". The test then shows **Timed mock test**: a clock, a question map to jump back and change answers, no hints until it's handed in, and it hands itself in when time runs out. The end screen shows the score, time used, each chapter's result, and every wrong answer with its explanation and page. It doesn't change chapter levels (practice does that); the result appears on the Family page as "Mock test: <name>". If the page reloads mid-test, it carries on with the same questions and clock on that device.

## My history

Tap the clock icon in the dashboard header. Every practice round and mock test from the school books is listed, newest first; filter by **Mock tests** or **Practice**, or open it from a test card to see just that test's attempts. Tap one to review it question by question: the answer given, the right answer, the explanation and the page to read again. Rounds from before 2026-12-06 show right or wrong only (the answer given wasn't saved then).

## The dashboard

The header shows the active child's name/grade, an **XP badge**, and a **streak flame** (days in a row with at least one completed quiz). Below that is a grid of subject cards, each with three actions:

- **Upload Notes** — turn a textbook photo into study material.
- **Take Challenge** — a 5-question AI quiz for that subject.
- **Quarterly Review** — jump into that subject's slice of the Revision Hub.

## Uploading notes

1. From a subject card, **Upload Notes**.
2. Confirm the subject, add a chapter title and a volume/term tag (e.g. "Term 1 Vol 1").
3. Take a photo or drag one in. It's compressed in the browser before upload to keep things fast.
4. **Upload & extract** — the photo is sent to the AI, which turns it into clean study notes (concepts, formulas, vocabulary). You'll see the extracted text once it's done, with a shortcut straight into a quiz on that material.

## Taking a challenge (quiz)

- 5 questions, one at a time, tailored to the child's grade:
  - **Grade 3** — simple multiple choice, high-energy encouragement.
  - **Grade 6** — a mix of multiple choice and short-answer, more conceptual/scenario-based.
- Correct answers trigger confetti and add XP. Incorrect answers show the right answer plus a short, friendly explanation — never phrased as "wrong."
- Finishing 5/5 gives a bonus XP boost. The first quiz completed each calendar day advances the streak by one.

## Exam Revision Hub

Aggregates quiz history over time into:

- **Superpower Topics** — subjects where average accuracy is 75%+.
- **Need Extra Practice** — subjects under 60% accuracy, plus a list of specific concepts flagged as weak from past quizzes.
- **Quick Flash Card Revision** — generates a short flashcard deck (front/back, tap to flip) from the weak-concept list, framed as a 5-minute session with an on-screen countdown.

## Installing as an app (PWA)

On desktop Chrome/Edge or Android, an install banner appears automatically (or use the browser's install option) — installs Fun Learning as a standalone app. On iOS Safari, use Share → **Add to Home Screen**.

## Dark mode

Follows your system/browser preference automatically. Override it anytime with the sun/moon icon in the header (landing page, Help, Contact, and the dashboard header all have it) — your choice is remembered.

## Product tour and feedback

**Take the 1-minute tour** on the home page (also under Help, Contact, and "About & tour" in the footer) opens `/demo`: a short walk-through with sample data, where the app is heading, and a feedback form. No sign-in needed, so it's fine to show visitors. Their thumbs up/down on planned features and their comments help decide what gets built next (`docs/demo.md`).

## Trying it out: a test plan for the family

### Round 1: on the Mac (now)

Open `http://localhost:3000` in the Mac's browser. Data here is the Mac's own test copy: it survives restarts but doesn't move to the laptop.

Ready-made test accounts are on the Help page (dev machines only): the parent `parent1@example.com`, the Grade 3 kid `e2ekid1795917279` (Kiddo, already practising) and the Grade 6 kid `e2ekid21795917664` (Sunny, who sees the Grade 6 books), all in one family. Use them to skip steps 1–2, or create fresh ones to test sign-up.

1. **Parent:** sign in, choose **I'm a parent**, and note the family code on the Family page (heart icon).
2. **Kid:** sign out, tap **Create an account**, pick a username and password, choose **I'm a student**, Grade 3, and enter the family code.
3. **My school books:** every subject's chapters are there. Pick a chapter and finish a round of 10 questions. Check that wrong answers show the explanation and the page to read again, and that two right in a row moves the level up.
4. **My tests:** add a test (paste the portions and tap **Find the chapters**, or tick 3–4 chapters), then **Practise for this test**. The countdown and readiness bars change as chapters are practised. Optionally add a timed mock, take it twice and check that the second attempt has different questions.
4b. **History:** the clock icon lists every round; open one and check each answer, the right one and the page.
5. **Parent again:** sign in as the parent; the Family page shows the kid's rounds, XP, streak and weak topics.
6. **Next day:** practise again. The chapter starts at the level where it ended, avoids recently seen questions, and the streak goes up.
7. **Restart check:** quit Docker Desktop (or `cm stop`), start it again (`cm up fun-learning`), sign in as the kid: everything is still there.
8. Note anything odd (a wrong answer, a confusing question, a slow page): which chapter and what it said. Wrong questions get fixed in the bank and re-imported.

### Round 2: on the Windows laptop (once it's set up)

The laptop has its own accounts, because it uses the real database and its own sign-in (`docs/home-host.md`). Create them again there; the kids' Mac progress is then moved onto the new accounts (ROADMAP A7), so nothing is lost.

1. Repeat steps 1–5 there (the parent account first, then the kid joins with the laptop's family code).
2. **Same progress everywhere:** open `http://<home-host>:3000` on a phone, a tablet and the Mac's browser, and sign in as the kid on each. A round finished on one device shows on the others. This is the progress that counts from now on.
3. Later, the Android/iPhone apps (ROADMAP Phase M) open the same address, so they show the same progress too.

## Getting help

The `/help` page has an FAQ and sign-in help. `/contact` has a support email and a link to give feedback.
