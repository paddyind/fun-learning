# Fun Learning — Documentation

Living documentation, updated alongside the code as the app evolves. If you change something these docs describe, update the doc in the same change — see `docs/CHANGELOG.md` for the running history of what's changed and why.

- **[setup-guide.md](./setup-guide.md)** — what to configure (Firebase and sign-in, AI, and the free Vercel deployment in §6) before the app is actually testable, not just buildable.
- **[solution-architecture.md](./solution-architecture.md)** — the high-level design: architecture diagram (`public/architecture/hld.svg`), principles, quality targets, C4 context and containers, key flows, deployment tiers (home → hosted → regional → dedicated), data classification, security and threat model, privacy and data residency, availability and DR, observability, operational readiness, cost, risks, and the questions customers ask. Summarised for visitors at `/architecture`.
- **[architecture.md](./architecture.md)** — low-level design: an overview diagram (today and target), the stack, Firebase sign-in (username, session cookie, recovery by a parent), request flows for upload/OCR and quiz generation, directory map.
- **[data-model.md](./data-model.md)** — Firestore collections, relationships, indexes, security rules summary.
- **[user-guide.md](./user-guide.md)** — how to actually use the app (sign in, profiles, upload, quizzes, revision hub, dark mode).
- **[home-host.md](./home-host.md)** — setting up the Windows laptop the family uses: real Firestore, LAN access from phones, Add to Home Screen.
- **[curriculum-sources.md](./curriculum-sources.md)** — turning a student's own school books into a content pack and leveled question banks; what stays out of git.
- **[backup.md](./backup.md)** — manual Firestore export & restore commands.
- **[ci-cd.md](./ci-cd.md)** — the cloud CI workflow and the self-hosted-runner deploy-to-local-Docker-Desktop workflow, including the security reasoning behind how each is scoped.
- **[mobile.md](./mobile.md)** — Capacitor scaffolding, why it's a thin-wrapper (not static export), what's built vs. deliberately not.
- **[CHANGELOG.md](./CHANGELOG.md)** — dated history of what changed and why.
- **[ROADMAP.md](./ROADMAP.md)** — phased plan for what comes next; items move to the changelog as they ship.
- **[demo.md](./demo.md)** — the public product tour (`/demo`), the demo video in `demo/`, the feedback form and how each phase updates them.

See also, at the repo root: **`CLAUDE.md`** (stack summary, code standards, child-friendly design system — written for whoever/whatever is editing the code next) and **`README.md`** (quickstart).
- [`laptop-move.md`](./laptop-move.md): one-evening checklist to move the kids' app onto the Windows laptop (Release 1), copy-paste, for any AI assistant or none.
