/**
 * Firestore documents <-> plain JSON, keeping Timestamps (as {"__ts": ISO}).
 * Used by the backup/restore scripts and the Mac-to-laptop progress move
 * (ROADMAP A6, A7). Snapshots hold family data: never commit them.
 */
import { Timestamp } from "firebase-admin/firestore";

export const SNAPSHOT_VERSION = 1;

export function toPlain(value) {
  if (value instanceof Timestamp) return { __ts: value.toDate().toISOString() };
  if (Array.isArray(value)) return value.map(toPlain);
  if (value && typeof value === "object") {
    if (typeof value.toDate === "function") return { __ts: value.toDate().toISOString() };
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, toPlain(v)]));
  }
  return value;
}

export function fromPlain(value) {
  if (Array.isArray(value)) return value.map(fromPlain);
  if (value && typeof value === "object") {
    if (typeof value.__ts === "string" && Object.keys(value).length === 1)
      return Timestamp.fromDate(new Date(value.__ts));
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, fromPlain(v)]));
  }
  return value;
}

/** Every top-level collection: { name: { docId: data } }. */
export async function dumpAll(db) {
  const out = {};
  for (const col of await db.listCollections()) {
    const snap = await col.get();
    out[col.id] = Object.fromEntries(snap.docs.map((d) => [d.id, toPlain(d.data())]));
  }
  return out;
}

/** Writes in batches of 400 (Firestore's limit is 500 per batch). */
export async function writeDocs(db, writes) {
  for (let i = 0; i < writes.length; i += 400) {
    const batch = db.batch();
    for (const [path, data] of writes.slice(i, i + 400)) batch.set(db.doc(path), fromPlain(data));
    await batch.commit();
  }
}
