# Backup & Restore

There's no automated backup job configured yet (out of scope for the MVP) — this documents the manual process using the Firebase/Google Cloud CLI, so it's ready to script into a scheduled job later.

## Firestore

## Firestore on the free Spark plan (what we use, 2026-12-07)

`gcloud firestore export` needs billing (Blaze), so the project dumps Firestore itself with the Admin SDK (ROADMAP A6):

```bash
npm run -s backup:firestore -- --real --out ~/fl-firestore-$(date +%F).json   # home host
npm run -s backup:firestore -- --out ~/fl-emulator.json                       # dev machine (emulator)
```

- **Automatic with `cm backup`:** cm-infra's stack entry runs `backup:firestore -- --auto --stdout` (real Firestore on the home host, the emulator on the Mac) and puts the JSON in the encrypted bundle. Sign-in accounts live in Firebase Authentication, not in the backup; after a restore, `npm run -s accounts` shows who needs a login.
- **Restore** only goes into an **empty** database and stops if any collection already has documents: `npm run -s restore:firestore -- <file> --real`. `cm restore` puts the JSON next to the bundle and prints this command; it never loads it on its own.
- **Testing a restore on the Mac:** `--database scratch1` writes to a separate emulator database; clear it afterwards with `curl -X DELETE "localhost:8080/emulator/v1/projects/fun-learning-dev/databases/scratch1/documents"`.
- A full backup reads every document once (about 300 today). Spark allows 50,000 reads a day, so daily or weekly is fine.
- The JSON holds family data: keep it outside the repo (the script refuses a path inside it) and off shared folders.

## Firestore with billing (Blaze, later)

Firestore export/import uses Google Cloud Storage as the intermediate location.

**Export (backup):**

```bash
gcloud firestore export gs://<your-backup-bucket>/firestore-backups/$(date +%Y%m%d-%H%M%S) \
  --project=<your-firebase-project-id>
```

**Import (restore)** — restores into the *same* project; restoring into a different project requires that project to have an empty Firestore database of the same edition (Native mode):

```bash
gcloud firestore import gs://<your-backup-bucket>/firestore-backups/<TIMESTAMP> \
  --project=<your-firebase-project-id>
```

Notes:
- Requires the Cloud Firestore Admin API enabled and a service account (or user) with `datastore.import`/`datastore.export` permission — the same service account used for `FIREBASE_ADMIN_*` typically already has this if it was granted the "Cloud Datastore Import Export Admin" or "Editor" role.
- Export is a point-in-time snapshot of the whole database (or a specific collection with `--collection-ids=profiles,quiz_results`); it does not capture continuous changes.
- For a scheduled backup, wrap the export command in a Cloud Scheduler job + Cloud Function, or a cron job wherever you're running CI — not set up yet, see `docs/ci-cd.md` for what *is* automated today.

## Photos

Photos aren't stored (they go straight to `/api/ocr`), so there's nothing to back up beyond Firestore.

## Restoring security rules and indexes

`firestore.rules` and `firestore.indexes.json` are checked into this repo (source of truth), not something to "back up" separately — redeploy them with:

```bash
npx firebase-tools deploy --only firestore:rules,firestore:indexes --project fun-learning-dev
```

## What's not covered here

- Point-in-time recovery (Firestore supports it as a paid feature — not evaluated/enabled for this project).
- Cross-region replication.
- Automated/scheduled backups — manual only, for now.
