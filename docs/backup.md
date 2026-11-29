# Backup & Restore

There's no automated backup job configured yet (out of scope for the MVP) — this documents the manual process using the Firebase/Google Cloud CLI, so it's ready to script into a scheduled job later.

## Firestore

> **Spark plan caveat (2026-11-29):** the project now runs on the free Spark plan, and `gcloud firestore export` needs billing enabled (it writes to a Cloud Storage bucket). Until a JSON-dump script exists (`ROADMAP.md` A6), the commands below only work after upgrading to Blaze. Dev machines' emulator data is backed up separately by `cm backup` (`emulator-data/`).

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
