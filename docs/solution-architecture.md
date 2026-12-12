# Fun Learning: Solution Architecture

| | |
|---|---|
| **Document** | Solution architecture: high-level design (HLD) and non-functional design |
| **Version** | 1.1, 2026-12-13 (Firebase sign-in everywhere; the family cloud on Vercel's free plan) |
| **Status** | Baseline. Reviewed at the end of every phase together with the product tour (`docs/demo.md`) |
| **Audience** | Engineers, reviewers, partners and schools evaluating the product |
| **Related** | Low-level design: `architecture.md` · Data model: `data-model.md` · Plan: `ROADMAP.md` · Running it: `setup-guide.md` (§6 Vercel), `home-host.md`, `ci-cd.md`, `mobile.md` |

The structure follows arc42 and the C4 model (context → containers → components → deployment). Each section says **what is true today** and **the target design**, so status is never ambiguous. Statuses match the diagram: **Live** (running today), **Next** (in the current or next phase), **Planned** (designed, not scheduled).

---

## 1. Context and goals

**Problem.** Children practise from generic question sets that don't match the books their school actually uses, and parents can't see what needs work before a test.

**Product.** Fun Learning turns every chapter of a child's own school books into leveled practice (Warm-up, Core, Challenge), tracks readiness for upcoming tests, and shows parents progress per chapter. It works on any phone, tablet or laptop with the same account.

**Users.**

| Actor | Needs | Status |
|---|---|---|
| Student (Grade 3 to 12) | Sign up without email, practise any chapter, see what to re-read | Live |
| Parent / guardian | Link children by family code, follow progress, set up tests and (if wanted) timed mock tests | Live |
| Teacher / school admin | Class view, assign practice, roster sync with the school's sign-in | Planned |
| Operator | Deploy, monitor, back up, support families | Live (home host), Planned (hosted) |
| Visitor / prospective customer | See what it does and what's coming, give feedback | Live (`/demo`, `/architecture`) |

**Business goals.** (1) Real daily use by one family first. (2) Reach other families across boards (CBSE, ICSE, state boards, Cambridge/IGCSE, IB), cities and countries without re-architecture. (3) Keep the running cost close to zero per family when idle, and make AI cost visible and metered.

**Scope.** In: practice, tests, progress, family accounts, content pipeline, product tour. Out for now: live classes, chat between children, ads (never), selling data (never).

## 2. Architecture principles

| # | Principle | What it means in practice |
|---|---|---|
| P1 | **Privacy by design for children** | No email for children, no photos stored (OCR'd then discarded), no tracking or ads, minimum data per child, parent sees everything the child does. |
| P2 | **Deny by default** | Firestore rules deny anything not explicitly allowed. Every server route that bypasses rules re-checks ownership in code. Feedback and family codes are closed to clients. |
| P3 | **The family owns its content** | School books stay with the family (a local folder, or the family's own Google Drive synced to it; an in-app Drive connection later, P8). Nothing from a book is committed to git or shared across families without rights. |
| P4 | **No AI on the hot path** | Question banks are written once per chapter and checked; practice and tests make no AI calls, so they're fast, cheap and work when AI is down. |
| P5 | **Pluggable platform modules** | Identity, AI, observability and content source sit behind standard seams (OIDC, one AI facade/gateway, OpenTelemetry, a content-pack contract), so a customer can bring their own. |
| P6 | **One image, many tiers** | The same container runs on a family laptop, a cloud region or a dedicated school deployment. Differences are configuration only. |
| P7 | **Stateless app tier** | No session state on the server beyond the signed cookie, so it scales horizontally and fails over freely. |
| P8 | **Cost-aware** | Free tiers first, scale to zero where possible, AI metered per family, costs visible to parents. |
| P9 | **Open standards, portable** | Containers, OIDC/OAuth 2.0, OTLP, JSON content packs. No lock-in that can't be swapped later. |

## 3. Quality targets (non-functional requirements)

Targets per deployment tier (section 7). "Today" is the home host.

| Attribute | Today (Tier 0, home) | Tier 1 (hosted, one region) | Tier 2/3 (regional, dedicated) |
|---|---|---|---|
| Availability | Best effort, home hours | 99.5% monthly | 99.9% (dedicated by contract) |
| RPO (data loss) | Up to a week: `cm backup` (with the Firestore JSON export, A6) run weekly by hand | ≤ 1 min (point-in-time recovery) | ≤ 1 min |
| RTO (recovery) | Hours (manual) | ≤ 4 h | ≤ 1 h |
| Practice page latency | p95 < 1 s on home Wi-Fi | p95 < 800 ms | p95 < 800 ms in region |
| Scale | 1 family | ~1,000 families | 10,000+ families per region |
| Security | LAN only, OIDC, rules | + TLS, WAF, secrets manager, scans | + SSO federation, CMEK option, pen test |
| Support | The developer | Business hours, email | SLA-backed |

## 4. System context (C4 level 1)

```mermaid
flowchart LR
  student([Student]) -->|practise, tests| FL
  parent([Parent]) -->|family, tests, progress| FL
  teacher([Teacher / school<br/>planned]) -.-> FL
  visitor([Visitor]) -->|tour, feedback| FL
  FL[["Fun Learning<br/>web app + phone apps"]]
  FL -->|sign-in| IdP["Firebase Authentication<br/>usernames; school SSO later"]
  FL -->|documents| DB[("Firestore")]
  FL -->|on-demand AI| AI["AI providers<br/>Ollama local; Gemini, Claude via gateway"]
  FL -.->|telemetry OTLP| OBS["Observability stack<br/>bundled or customer's own"]
  parent -->|runs per grade| CP["Content pipeline<br/>books → banks"]
  CP -->|import| DB
  CP -.->|reads| SRC["School portal or<br/>family's Drive"]
```

## 5. Containers (C4 level 2)

![Fun Learning high-level architecture](../public/architecture/hld.svg)

The diagram is generated by `scripts/architecture/build-hld.py`. It's also shown to visitors on `/architecture`.

| Container | Responsibility | Technology | State | Scaling | Status |
|---|---|---|---|---|---|
| Web app | Pages, API routes, session, practice engine, tests, family, tour | Next.js 14 (App Router, TypeScript) on Vercel (family) or as a standalone container image | Stateless (session cookie) | Horizontal | Live |
| Identity | Sign-up, sign-in, passwords, session cookies, abuse protection | Firebase Authentication (managed; emulator on dev machines). Keycloak until 2026-12-13 | Managed | Managed, automatic | Live |
| Document database | Accounts, families, profiles, progress, tests, chapters, banks, feedback | Cloud Firestore (emulator on dev machines) | Managed | Managed, automatic | Live |
| AI facade / gateway | OCR, quiz and flashcard generation today; model registry, limits and metering next | `lib/ai.ts` → Ollama (`llm-platform`) or Gemini | Usage ledger (planned) | Horizontal | Live (facade), Planned (gateway) |
| Content pipeline | Books → page text → leveled banks → checks → import | Node scripts + the parent's Claude Code skills | Content pack folder | Per family, offline | Live |
| Phone apps | Native shell that opens the app | Capacitor (Android, iOS) | None | n/a | Android Next, iOS Planned |
| Observability | Logs, metrics, traces, probes, dashboards, alerts | Sibling `observability-platform` (OTel Collector, Prometheus, Loki, Tempo, Grafana) | Its own volumes | Per host | Live (logs, probe), Next (traces) |

Component-level design of the web app (routes, the identity chain, the two Firestore access paths, request flows) is in `architecture.md`.

## 6. Key runtime flows

### 6.1 Sign-in

```mermaid
sequenceDiagram
  autonumber
  actor U as Student / parent
  participant B as Browser or app
  participant A as Firebase Authentication
  participant W as Web app
  participant F as Firestore
  U->>B: Username (or email) and password
  B->>A: Sign in (username becomes a hidden address)
  A-->>B: ID token (refreshed hourly)
  B->>W: POST /api/session with the ID token
  W-->>B: Session cookie (httpOnly, 14 days) for API routes
  B->>F: Reads and writes as that user id
  F-->>B: Allowed only if the rules see the id in the profile's members
```

One identity system: Firestore's rules and the web app trust the same Firebase sign-in. Kids have no email; a parent resets their password on the Family page. Until 2026-12-13 this was Keycloak with a custom-token bridge (`architecture.md` → "Before 2026-12-13").

### 6.2 A practice round (no AI involved)

```mermaid
sequenceDiagram
  autonumber
  participant B as Browser
  participant F as Firestore
  B->>F: Chapter list for the family (rules: same family)
  B->>F: Chapter bank (one document, about 30 questions)
  B->>F: Chapter progress (level, seen questions)
  Note over B: Adaptive engine runs in the browser:<br/>2 right → level up, 2 wrong → level down + explanation
  B->>F: Write quiz result + chapter progress + XP (rules: profile member)
```

About 5 reads and 3 writes per round plus the chapter list, which is why the free Firestore quota covers a family many times over (section 13).

### 6.3 Content pipeline (offline, per grade)

`School books (portal or Drive)` → `extract text, OCR for image-only pages` → `write a leveled bank per chapter (3 levels × 10)` → `bank:check` (4 distinct options, no duplicates, no picture-only questions) → `bank:import` (per family, replaces by id) → Firestore. Banks stay in the content pack outside git. Detail: `curriculum-sources.md`.

### 6.4 Tour feedback

Visitor → `/demo` form → `POST /api/demo-feedback` (rate limit 5 per 10 min per address, honeypot, validation) → `demo_feedback` (server-only) → `npm run -s feedback:list` → ROADMAP "Feedback to discuss" → the next tour's "You asked, we planned".

## 7. Deployment views

One image, four tiers. A customer picks a tier; nothing in the code changes.

| | Tier 0: Family (free) | Tier 1: Hosted, one region | Tier 2: Multi-region | Tier 3: Dedicated |
|---|---|---|---|---|
| Who | One family (today) | Families signing up online | Families in several countries | A school, chain or district |
| Where | Vercel's free Hobby plan (personal use, no card), functions in Mumbai; the Mac for development | One cloud region (e.g. Mumbai `asia-south1`) | One stack per region (India, EU, US); a family is pinned to one | The customer's own cloud project or region |
| App | Next.js on Vercel, built from GitHub `main` | Cloud Run (card on file; the same container image), or Vercel Pro | Same, per region | Same, isolated |
| Identity | Firebase Authentication (free) | Firebase Authentication; Identity Platform for MFA and school SSO when needed | Per region | Federated to the school's Google or Microsoft sign-in |
| Data | Firestore `fun-learning-dev` (free Spark plan) | Firestore regional, PITR, daily backups | Firestore per region (location fixed at creation) | Dedicated Firestore; customer-managed keys option |
| Edge | Vercel's HTTPS and CDN | + WAF, rate limits, custom domain | + regional routing | Customer's domain, allow-lists |
| Observability | Vercel's logs; `/api/health` | Cloud-native or bundled; alerts on-call | Per region, global dashboards | Exported to the customer's stack (OTLP) |
| Cost | $0 | Expected tens of dollars a month at small scale; AI metered per family | Per region | Per contract |
| Status | **Live** (Firebase sign-in everywhere 2026-12-13; Vercel being connected, Release 1.5) | Planned (Release 3: F8, Phase O) | Planned | Planned |

A home computer can still run the same app with Docker Compose (the Mac for development; the Windows laptop until it moves over), which is also the fully offline-from-the-cloud option for a school that wants one.

```mermaid
flowchart TB
  subgraph Family["Tier 0: the family, $0"]
    DEV["Devices<br/>browser, Add to Home screen,<br/>Android app = same site"] --> VER["Vercel Hobby<br/>Next.js, Mumbai"]
    VER --> FA["Firebase Authentication"]
    VER --> FS0[("Firestore<br/>free quotas")]
    DEV --> FA
    DEV --> FS0
  end
  subgraph Region["Tier 1: hosted, e.g. asia-south1 (Mumbai)"]
    DNS[DNS + managed TLS + WAF] --> RUN["App: Cloud Run<br/>min 0-1, multi-zone"]
    RUN --> FA1["Firebase Authentication /<br/>Identity Platform"]
    RUN --> FS[("Firestore regional<br/>PITR + daily backups")]
    RUN --> GW["AI gateway"]
    JOBS["Jobs + scheduler"] --> FS
    RUN --> SM["Secret Manager"]
  end
  GW --> LLM["AI providers<br/>(paid tiers or the family's own key)"]
  RUN -. OTLP .-> OBS["Observability<br/>(cloud-native or bundled)"]
```

Where each piece runs today is drawn in `architecture.md` → "Overview"; the Vercel steps are in `setup-guide.md` §6.

## 8. Data architecture

### 8.1 Classification

| Class | Examples | Sensitivity | Where | Retention |
|---|---|---|---|---|
| Child identity | Username, display name, grade | Personal data of a child | Firebase Authentication (username as a hidden address, hashed password), Firestore `users`, `profiles` | While the account exists; deleted on request |
| Learning records | Quiz results, chapter progress, tests, timed attempts | Personal data of a child | Firestore, per profile | While the account exists; export and delete on request (planned) |
| Family links | Families, codes, guardians | Personal | Firestore, server-written only | While the family exists |
| Book content | PDFs, page text | Third-party copyright | Content pack (family's machine or Drive), never in git | The family's choice |
| Question banks | Questions derived from books | Derived from copyrighted material | Content pack + Firestore per family | Replaced on re-import |
| Feedback | Ratings, votes, comments, optional name/contact | Personal if contact given | Firestore `demo_feedback`, server-only | Until triaged; then contacts can be deleted |
| Operational | Logs, metrics, traces | Must not contain child data | Observability stack | 7–30 days |
| Secrets | OIDC client secret, service-account key | Critical | `.env.local` per host (today), secret manager (target) | Rotated |

### 8.2 Tenancy

- **Today:** the family is the tenant. Every chapter and bank document id starts with the `family_id`; every learning record hangs off a profile whose `member_user_ids` lists who may see it. Rules enforce both.
- **Target:** add a `tenant` above the family (a school or a reseller) for Tier 3, and a `region` attribute that decides which regional stack holds a family (Tier 2). A family never spans regions.

### 8.3 Data flow boundaries

- Photos go to the OCR route and are discarded after text extraction (no object storage at all).
- AI calls send only the text needed for the task, never names or account ids.
- Logs carry request ids and route names, not child names, answers or tokens.

## 9. Security architecture

### 9.1 Controls

| Area | Control | Status |
|---|---|---|
| Authentication | Firebase Authentication (email/password; usernames for kids); Admin SDK session cookie, httpOnly, 14 days, verified on every API call; Firebase's own abuse protection | Live |
| Account protection | Password policy (8+ chars, not the username), brute-force lockout, no email needed for children | Live |
| Authorization (data) | Firestore rules: deny by default, membership checks on the profile, family checks on chapters and banks | Live |
| Authorization (server) | Every Admin-SDK route re-checks `canAccessProfile()` before acting | Live |
| Privilege separation | Users, families and codes written only by the server; clients can't change membership | Live |
| Input handling | Validation on every API body; feedback cleaned and capped; image type and size checks | Live |
| Abuse | Rate limit and honeypot on the public feedback form; per-account daily limits on AI routes | Live / Next (C7) |
| Transport | HTTPS with HSTS; LAN HTTP only at home | Planned (Tier 1) |
| Security headers | Content-Security-Policy, frame-ancestors, referrer policy | Planned (O4) |
| Secrets | One `.env.local` per host, never in git, moved with `cm secrets` (encrypted bundle) → secret manager | Live → Planned |
| Build | **Gap:** secrets are passed as Docker build args today, so they're visible in the image history. Move them to runtime-only env | Next (O4) |
| Supply chain | Lockfile, CI type-check, lint and tests → dependency scanning, image scanning, CodeQL | Partial |
| Identity federation | Schools sign in with Google Workspace or Microsoft Entra (Firebase / Identity Platform providers) | Planned |
| Audit | Who changed a test, a family link or a bank import | Planned |

### 9.2 Threat model (STRIDE summary)

| Threat | Example | Mitigation |
|---|---|---|
| Spoofing | Someone signs in as a child | OIDC, password policy, lockout; parent sees all activity |
| Tampering | A child edits their own XP or another child's progress | Rules allow only listed fields, only for members; membership is server-written |
| Repudiation | "I didn't change that test" | `created_by` on tests today; audit log planned |
| Information disclosure | Another family reads a child's data | Per-profile and per-family rules, server ownership checks, no cross-family queries |
| Denial of service | Feedback or AI routes flooded | Rate limits, honeypot, AI limits (C7), WAF at Tier 1 |
| Elevation of privilege | A child makes themselves a guardian | Roles and links written only by the server; join codes only share the joiner's data |

Known limitation, by design for family use: a chapter's bank (questions and answers) is readable by the family, so a determined child could look up answers. Timed mock tests (P7, opt-in) are graded in the browser for the same reason; proctored tests at Tier 1+ would grade on the server and never send answers before submission (Phase O).

## 10. Privacy, compliance and data residency

_Engineering notes, not legal advice; confirm with counsel before onboarding families outside the developer's own._

| Regime | Applies when | Key requirements | Design response |
|---|---|---|---|
| India: DPDP Act 2023 and its Rules | Indian families (all children under 18) | Verifiable parental consent; no tracking, behavioural monitoring or targeted ads aimed at children; purpose limitation; erasure on request; breach notice | Parent creates the family and links the child; no ads or tracking; consent capture and export/delete in Phase O (O8) |
| US: COPPA | Children under 13 in the US | Verifiable parental consent, parental review and deletion, data minimisation, security | Same parent-first model; no email for children |
| EU / UK: GDPR (Art. 8), UK Children's Code | Children in the EU or UK | Age of consent 13–16 by country; high-privacy defaults; DPIA | Regional stack in the EU (Tier 2); privacy-by-default settings; DPIA before launch |
| Copyright | Always | Book content belongs to the school or publisher | Content stays with the family; shared banks only with permission (Phase F gate) |

**Data residency.** Firestore's location is fixed when the database is created, so residency is decided per stack: an India stack in `asia-south1` (Mumbai), an EU stack in an EU region, a US stack in a US region. A family is created in one region and stays there (Tier 2). AI calls go through the gateway, which can be limited to providers and regions a customer approves; use paid API tiers whose terms exclude training on customer data (some free tiers allow it).

## 11. Availability, resilience and disaster recovery

| Failure | Impact today | Target behaviour |
|---|---|---|
| Home laptop off or asleep | No longer matters: the family uses Vercel (Tier 0) | Tier 1: Cloud Run across zones |
| Firebase Authentication down | No new sign-ins; signed-in devices keep working until their session or token expires | Managed by Google; nothing of ours to run |
| Firestore regional incident | App unavailable | Regional SLA (99.99%); multi-region location for Tier 2/3 if needed (99.999%) |
| AI provider down | OCR, AI quiz and flashcards fail; **practice and tests keep working** (P4) | Gateway fails over to a second provider |
| Bad release | Broken pages | Roll back to the previous image (keep the last 3 tags); health checks gate traffic |
| Data deleted by mistake | Lost | PITR (1-minute granularity, 7 days) + daily backups kept for weeks |

**Backups.** Today: an Admin-SDK JSON export of every collection (A6, `npm run backup:firestore`) inside the encrypted `cm backup` bundle on the parent's Mac (sign-in accounts live in Firebase Authentication and need no backup of ours); restore only into an empty database, round trip tested on the emulator. Run by hand for now. Tier 1: Firestore PITR and scheduled daily backups, plus a monthly restore drill.

## 12. Scalability and performance

- **App tier** is stateless and scales out; Cloud Run can scale to zero when idle.
- **Reads per round** are small and constant (section 6.2). The free Firestore quota (50,000 reads and 20,000 writes a day) fits roughly 300–500 practice rounds a day; paid usage is billed per 100,000 reads, so cost grows linearly with active children, not with content size.
- **Hot spots** are avoided: documents are keyed per family and per profile; no global counters.
- **Banks** load as one document per chapter (about 30 questions), cached in the browser for the round.
- **AI** is off the hot path; heavy work (bank writing) is batch and per grade.

## 13. Observability

**Design:** the app emits standard signals; where they go is a deployment choice. Plug in the bundled stack, a cloud-native one, or the customer's own, or leave it out entirely.

| Signal | Today | Target |
|---|---|---|
| Logs | Container stdout; collected automatically by Promtail → Loki when `observability-platform` runs on the same host | Structured JSON with request id, route, status, latency; no child data |
| Health | `GET /api/health` (liveness, no external calls) and `?ready=1` (Firestore) | Used by load balancer and probes |
| Probes | Blackbox → Prometheus (`fun-learning` target), with the `docker-compose.obs.yml` overlay | Synthetic sign-in and practice journey |
| Metrics | Container CPU and memory (cAdvisor) | Request rate, errors, duration per route (RED); rounds completed; AI tokens per family |
| Traces | None yet | OpenTelemetry SDK → OTLP → Tempo (or the customer's APM) |
| Alerts | None for this app yet | Availability and error-rate SLO burn, backup failures, AI spend per day |

**Proposed SLOs (Tier 1):** availability 99.5% of requests succeed (monthly); practice page p95 < 800 ms; AI routes p95 < 15 s; backup success daily.

**Plug in and out.** `docker compose -f docker-compose.yml -f docker-compose.obs.yml up -d` joins the shared `obs_net`; without the overlay the app runs the same. In the cloud, the OTel Collector exports to Cloud Monitoring, Grafana Cloud, Datadog or any OTLP endpoint.

## 14. Operational readiness

| Area | Today | Before hosting other families (Phase O) |
|---|---|---|
| Environments | Dev (Mac, emulators), home host (real Firestore) | + staging and production per region, infrastructure as code (Terraform) |
| Release | Push to `main`; CI lints, type-checks, tests and builds; home host pulls | Tagged images, staged rollout, automatic rollback on failed health checks |
| Config | `.env.local` per host | Secret manager; config per environment in IaC |
| Runbooks | `home-host.md` (bring-up, updates), `backup.md` | Incident response, restore, key rotation, account recovery, data-subject requests |
| On-call | The developer | Alert routing, escalation, status page |
| Testing | Unit tests (levels, mocks, portions, AI-answer clean-up, access checks) in CI; end-to-end smoke (sign up → practise → history) after each Mac deploy; manual family test plan | + smoke in hosted CI, rules tests in CI, load test, restore drill |
| Support | Help page, contact page, product tour | Support inbox, FAQ, parent consent flows |

## 15. Cost model

Order-of-magnitude estimates in USD, December 2026; check current price calculators before committing.

| Tier | Fixed per month | Variable | Notes |
|---|---|---|---|
| 0: Family (Vercel Hobby + Firebase Spark) | $0, no card | None within the free quotas | Personal, non-commercial use only. AI is local (Ollama at home) or off; the parent's own subscription writes the banks |
| 1: Hosted pilot (up to ~1,000 families) | ~$20–60: load balancer/WAF and monitoring; the app scales to zero; no identity server to run | Firestore reads/writes (cents per 100k), AI per use | About $0.10–0.30 per family per month at 1,000 families, before AI |
| 2: Per extra region | ~$100–250 | Same | Duplicates the base per region |
| 3: Dedicated | ~$300–1,000+ | By SLA and support | Priced per school or district |

**AI costs.** Writing a grade's banks is a one-off per book set: roughly $2–25 per grade depending on the model (about 65 chapters, a checking pass included), and shared across families when rights allow. On-demand AI (photo OCR, extra explanations) is metered per family through the gateway, with included credits or the family's own key (Phase F).

## 16. Integration and extensibility

| Module | Standard seam | Options |
|---|---|---|
| Identity | Firebase Authentication | Usernames and emails today; Google / Microsoft sign-in, MFA and school SSO (OIDC, SAML) through Identity Platform later. Keycloak was used until 2026-12-13 |
| AI | `lib/ai.ts` facade → gateway | Ollama (local), Gemini, Claude, OpenRouter; per-task model choice |
| Content source | Content-pack contract (`curriculum-sources.md`) | Dated question folders: moved by hand and imported on Family → Books (today), uploaded from the parent's browser (family cloud, C4); school portal adapter; publisher feed |
| Observability | OpenTelemetry, Prometheus, stdout logs | Bundled stack, cloud-native, customer's APM |
| Payments | Provider SDKs | Stripe (web), Apple and Google billing (apps) |
| Phone apps | Capacitor WebView over the hosted URL | Android, iOS; web deploys update the app at once, the APK is rebuilt only when the shell changes |
| Delivery | Git push to `main` | Vercel builds and deploys each push (family); GitHub Actions CI and the Mac's self-hosted runner; Cloud Run revisions gated by the smoke test for Tier 1 |

## 17. Architecture decisions

Recorded with date and consequence in `ROADMAP.md` → "Decisions". The ones that shape this design:

1. Firestore on the free plan, no Cloud Storage (photos are discarded after OCR).
2. Firebase Authentication everywhere (2026-12-13), the same identity Firestore's rules check; earlier accounts kept their user ids. (Keycloak with a custom-token bridge before that.)
3. Children sign up with a username and a family code; roles live in the database, not in the sign-in system.
4. Question banks are written once per chapter and checked; no AI during practice.
5. Book content stays with the family (local folder or the family's synced Drive now, an in-app Drive connection later).
6. One image for every tier; tiers differ only in configuration.
7. Observability through open standards, as an optional overlay.
8. Phone apps are thin Capacitor wrappers over the web app; Android first.

## 18. Risks and technical debt

| Risk / debt | Impact | Mitigation | Roadmap |
|---|---|---|---|
| Free plan limits | Vercel Hobby is personal and non-commercial; Firestore's free quotas | Fine for one family; Cloud Run or Vercel Pro for others | Release 3 |
| Backups are manual (weekly `cm backup`) | Up to a week of loss | A weekly reminder now; Firestore scheduled backups and PITR with Tier 1 (needs billing) | Release 1.5 (V7), O |
| Secrets in Docker build args | Leak via image history | Runtime-only env, secret manager | O4 |
| The smoke test runs only on the Mac | A broken build could still reach the laptop if the Mac runner is off | Smoke test against each Vercel preview before production | Release 1.5 (V7) |
| Content rights | Can't share banks across families | Permission from school or publisher before sharing | Phase F gate |
| Answers readable by the family | Not suitable for proctored tests | Server-side grading for timed tests | Phase O |
| AI provider terms | Children's data used for training on free tiers | Paid tiers only, gateway allow-list | F1 |
| One Firebase project holds the family's real data and is also the dev project's name | Confusing; a mistake could touch real data | Dev uses the emulator only; a separate production project for Tier 1 | Phase O |

## 19. Roadmap alignment

| Capability | Phase |
|---|---|
| Family accounts, school-book practice, tests from pasted portions, opt-in timed mock tests with fresh questions on retry, history of every attempt, Grade 3 and Grade 6 banks, tour and feedback (Release 0) | A in part, B, P (done) |
| Content packs from the family's Google Drive | P8 |
| Moving up a grade | D |
| Android app (then iPhone) | M |
| Review on a schedule, retries, per-skill insights | C |
| Production readiness: TLS, secrets, backups, SLOs, IaC, privacy flows | O |
| Other families: own books, AI options, billing, hosting | F |
| Play together, schools | E |

## Appendix A: Questions customers ask

**Is my child's data safe?** Children sign in with a username, not an email. Each child's records are visible only to that child and their linked parents; the database refuses everything else by default, and the server checks ownership again. Photos are never stored. There are no ads and no tracking.

**Where is the data stored?** In Google Cloud Firestore, encrypted at rest. Hosted stacks are created per region (India, EU, US) and a family's data stays in its region.

**Do you use children's data to train AI?** No. Practice runs without AI. When AI is used (reading a photo, writing a question bank), only the text needed is sent, without names, to paid provider tiers whose terms exclude training.

**What happens if the internet or a server goes down?** Hosted: the app runs across zones with automatic failover, point-in-time recovery for a week and daily backups. Practice keeps working if an AI provider is down.

**Can our school use its own sign-in?** Planned: Google Workspace and Microsoft accounts through the identity layer (OIDC/SAML federation).

**Can we host it ourselves or in our country?** Yes, by design: the same container runs on a home computer, a regional cloud stack, or a school's own cloud project.

**Can a parent export or delete everything?** Planned in Phase O; today the developer does it on request.

**How is it monitored?** Health checks, logs and probes today; metrics, traces and alerts with SLOs before hosting other families. It plugs into your own monitoring through OpenTelemetry.

**What does it cost?** Free while it's a family project. For hosting, the platform cost is cents per family per month; AI is metered and visible, with included credits or your own AI account.

**Who owns the book content?** The school or publisher. The family keeps the books; questions are shared beyond a family only with permission.

## Appendix B: Glossary

- **Content pack:** the folder of a grade's books, page text and question banks (`curriculum-sources.md`).
- **Bank:** about 30 checked questions for one chapter, at three levels.
- **Family code:** a 6-character code that links a child to their parents.
- **Home host:** the family's Windows laptop that serves the app on home Wi-Fi.
- **PITR:** point-in-time recovery.
- **RPO / RTO:** how much data / how much time can be lost in a recovery.
- **OTLP:** the OpenTelemetry protocol for sending logs, metrics and traces.
