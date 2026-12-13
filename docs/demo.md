# Product tour, demo video and feedback

A one-minute, public walk-through of what Fun Learning does, what's next, and a form that turns viewers' opinions into roadmap discussion points. Each phase ends with an updated tour (ROADMAP → "How a phase ends").

## What's where

| Piece | Where | Notes |
|---|---|---|
| Live tour | `/demo` in the app (no sign-in) | `/demo?play=1` starts playing on load. Linked from the home page ("Take the 1-minute tour"), Help, Contact and the footer ("About & tour", "Feedback"). |
| Tour content | `lib/demo.ts` | Phases, the seven scenes, the planned items people vote on, and "You asked, we planned". **Sample data only**: made-up children and generic questions, never a real family or school book, so it's safe to show anyone. |
| Mock screens | `components/demo/DemoScreens.tsx` | Look like the real app, built from the same design tokens. |
| Video | `docs/demo/fun-learning-tour.webm` (+ `.png` poster) | About 1 minute, 1280×720. Opens in any browser (drag it in) or VLC. For sharing outside the home Wi-Fi. |
| Feedback form | `/demo#feedback` | Role, 1–5 usefulness, thumbs up/down per planned item, willingness to pay, likes, gaps, optional name and contact. |
| Feedback store | Firestore `demo_feedback` | Written by `/api/demo-feedback` (rate-limited, honeypot against bots). Clients can't read it. Names and contacts stay here, **never in git**. |
| How it's built | `/architecture` (no sign-in) | The high-level diagram (`public/architecture/hld.svg`), the four ways to run it, and customers' usual questions (security, privacy, residency, uptime, monitoring, cost). Linked from the tour and the footer. Full detail: `docs/solution-architecture.md`. |
| Feedback summary | `npm run -s feedback:list` | Markdown: counts, average rating, votes per planned item (sorted), comments. Names and contacts only with `--contacts`. |

## Showing the demo

- **For a technical audience,** follow the tour with `/architecture` (or the diagram full screen at `/architecture/hld.svg`).
- **On the Mac:** open `http://localhost:3000/demo` and press **Play tour**, or open `/demo?play=1`. Feedback goes into the Mac's emulator (kept across restarts).
- **On the home host** (once it's up): `http://<home-host>:3000/demo` from any phone or laptop on the home Wi-Fi. Feedback goes into real Firestore, so it's there for good. Prefer this for showing other people.
- **Away from home:** send the video. Anyone can open the `.webm` file in a browser.
- **Let someone try it for real:** the **demo family** on the family's site (https://fun-learning-khaki.vercel.app): parent `demo_parent`, kid `demo_kid` (Grade 3), both with password `demo12345`. Three sample chapters written for the demo (`scripts/demo/sample-grade3.json`, no school content), and a round already played so the Family page has something to show. It's a family of its own, so the rules keep it apart from ours. Anyone with the password can change it; to refresh it, or to make it on the Mac's emulator, run `npm run -s demo:family` (add `-- --real --url <site>` for the real site, with the parent's OK). Another parent who wants their own space presses **Create an account** instead and gets a new, empty family.

Run `npm run -s feedback:list` on the machine whose app collected the feedback (add `-- --real` on the home host).

## Ending a phase: updating the tour

The tour and its video are refreshed at a major milestone or the end of a phase, not for every commit. Between phases, `lib/demo.ts` wording may be corrected, but the video is left as is.

1. **Collect and triage feedback** from the last tour:
   ```bash
   npm run -s feedback:list -- --edition <current DEMO_EDITION.id>     # add --real on the home host
   ```
   Copy the points (not names or contacts) into ROADMAP → "Feedback to discuss" and record a decision for each: include (which phase), not now, or no.
2. **Update `lib/demo.ts`:**
   - `DEMO_EDITION`: new id (for example `2027-01-phase-p6`) and label. Old feedback keeps its old id, so rounds stay separate.
   - `DEMO_PHASES`: move statuses along (done / now / next / later), update highlights. Keep it in step with ROADMAP.
   - `DEMO_SCENES` and `DemoScreens.tsx`: add a scene for what the phase shipped. If the number of scenes changes, update `SCENES` in `scripts/demo/record-tour.mjs`.
   - `FEEDBACK_HIGHLIGHTS`: two to four "You asked → we planned" items from the triage. Paraphrase; don't quote anyone identifiably.
   - `DEMO_TOPICS`: add new planned items; **don't rename or reuse ids** (old votes refer to them). Remove an item once it's built.
3. **Re-record the video** with the app running the new code (`docker compose --env-file .env.local up -d --build` on the Mac):
   ```bash
   npm i --no-save playwright && npx playwright install ffmpeg      # once per machine
   node scripts/demo/record-tour.mjs                               # writes docs/demo/fun-learning-tour.webm + .png
   ```
   To keep earlier videos, pass `--name fun-learning-tour-<edition>`; otherwise the file is replaced and git history keeps the old one. Keep it short: GitHub doesn't play `.webm` inline, and every version stays in the repo history (about 6 MB per minute at 1280×720), so replace the file rather than adding one per phase unless an old one is worth keeping.
4. **Refresh the architecture view:** move statuses in `scripts/architecture/build-hld.py` (live / next / planned) and the badges in `app/architecture/page.tsx`, then `python3 scripts/architecture/build-hld.py public/architecture/hld.svg`. Update `docs/solution-architecture.md` where a "Planned" became real.
5. Commit, push, and update the home host (`docs/home-host.md` → "Updating the home host").

## Privacy

- The tour shows only sample data. Don't put real names, photos, school names or book pages into `lib/demo.ts` or the mock screens.
- Feedback can include a name and a phone number or email. It stays in Firestore; the summary leaves them out unless `--contacts` is given, and that output must not be committed.
- The feedback route needs no sign-in, so it limits each address to 5 submissions per 10 minutes and ignores bot-filled forms. That's enough on the home Wi-Fi; a public deployment needs a stronger limit (ROADMAP C7, F8).
