# Notes for AI coding assistants

Any assistant working in this repo (Claude Code, Antigravity, Gemini, Copilot, Cursor and others):

- **Read `CLAUDE.md` first.** It is the source of truth for the architecture, the rules and the code standards, whatever the tool's name.
- **The plan** is `docs/ROADMAP.md`; start at the current release's section (Release 1.5, the family cloud). Record finished work in `docs/CHANGELOG.md`.
- **Where it runs:** the family uses the Vercel address (real Firestore, Firebase sign-in); the Mac is for development (emulators). A push to `main` deploys the family's site, so `main` must stay green.
- **The Windows laptop runs the older Keycloak version** on the same real Firestore, for exam practice. **Don't rebuild or restart it with new code** (`cm up fun-learning --build`, `docker compose up --build`) until the parent moves it over (ROADMAP). Editing code there and pushing is fine: the running app keeps its current image.
- **Never commit** `.env.local`, secrets, the Vercel settings file, school-book files (PDFs, `_bank/`, `_rag/`), the kids' data or `fl-progress.json`.
- **Never point the Mac at real Firestore.** Scripts refuse unless given `--real` on a machine set up for it; account changes on real data (`npm run -s accounts -- --real`) are the parent's decision.
- **Keep it simple for parents:** no flows that need a cloud console, OAuth registration, a card or extra sync tools. Parents fix kids' sign-in on the Family page.
- **Commits go straight to `main`** (no feature branches), with the author identity already configured in the repo.
- **Before committing:** `npx tsc --noEmit`, `npm run lint`, `npm test`.
