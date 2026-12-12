# Notes for AI coding assistants

Any assistant working in this repo (Claude Code, Antigravity, Gemini, Copilot, Cursor and others):

- **Read `CLAUDE.md` first.** It is the source of truth for the architecture, the rules and the code standards, whatever the tool's name.
- **The plan** is `docs/ROADMAP.md`; start at **"Resume here"**. Record finished work in `docs/CHANGELOG.md`.
- **Moving the app to the Windows laptop:** `docs/laptop-move.md`, step by step.
- **Never commit** `.env.local`, secrets, school-book files (PDFs, `_bank/`, `_rag/`), the kids' data or `fl-progress.json`.
- **The home laptop uses the real Firestore** (`NEXT_PUBLIC_USE_FIREBASE_EMULATORS=false`); the Mac uses the emulator. Never point the Mac at real Firestore, and never switch the laptop to the emulator.
- **Keep it simple for parents:** no flows that need a cloud console, OAuth registration or extra sync tools (ROADMAP P8a explains why).
- **Commits go straight to `main`** (no feature branches), with the author identity already configured in the repo.
- **Before committing:** `npx tsc --noEmit`, `npm run lint`, `npm test`.
