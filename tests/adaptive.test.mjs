// Run with: npm test   (Node's built-in runner; Node strips the .ts types itself)
import { test } from "node:test";
import assert from "node:assert/strict";
import { startSession, recordAnswer, pickNext, masteryOf, clampLevel, xpFor, readinessOf } from "../lib/adaptive.ts";

const pool = [
  { id: "a1", level: 1, skill_id: "s1" },
  { id: "a2", level: 1, skill_id: "s2" },
  { id: "b1", level: 2, skill_id: "s1" },
  { id: "b2", level: 2, skill_id: "s2" },
  { id: "c1", level: 3, skill_id: "s1" },
];
const first = () => 0;

test("starts at a clamped level", () => {
  assert.equal(startSession(0).level, 1);
  assert.equal(startSession(2).level, 2);
  assert.equal(startSession(9).level, 3);
  assert.equal(clampLevel(2.4), 2);
});

test("two right in a row moves up, and resets the streak", () => {
  let s = startSession(1);
  let r = recordAnswer(s, "a1", true);
  assert.equal(r.change, null);
  r = recordAnswer(r.state, "a2", true);
  assert.equal(r.change, "up");
  assert.equal(r.state.level, 2);
  assert.equal(r.state.rightInARow, 0);
});

test("two wrong in a row moves down; a right answer in between resets it", () => {
  let r = recordAnswer(startSession(3), "c1", false);
  r = recordAnswer(r.state, "b1", true);
  r = recordAnswer(r.state, "b2", false);
  assert.equal(r.change, null);
  r = recordAnswer(r.state, "a1", false);
  assert.equal(r.change, "down");
  assert.equal(r.state.level, 2);
});

test("never goes above Challenge or below Warm-up", () => {
  let r = recordAnswer(startSession(3), "x", true);
  r = recordAnswer(r.state, "y", true);
  assert.equal(r.state.level, 3);
  assert.equal(r.change, null);
  r = recordAnswer(startSession(1), "x", false);
  r = recordAnswer(r.state, "y", false);
  assert.equal(r.state.level, 1);
  assert.equal(r.change, null);
});

test("picks at the current level and never repeats in a session", () => {
  const s = { ...startSession(2), asked: ["b1"] };
  assert.equal(pickNext(pool, s, {}, first)?.id, "b2");
});

test("prefers questions seen least often in earlier sessions", () => {
  const s = startSession(1);
  assert.equal(pickNext(pool, s, { a1: 3, a2: 1 }, first)?.id, "a2");
});

test("avoids the same skill twice in a row when it can", () => {
  const s = { ...startSession(2), asked: ["a1"] }; // last skill s1
  assert.equal(pickNext(pool, s, {}, first)?.id, "b2");
});

test("falls back to the nearest level, lower first", () => {
  const s = { ...startSession(3), asked: ["c1"] };
  assert.equal(pickNext(pool, s, {}, first)?.level, 2);
});

test("returns null when everything has been asked", () => {
  const s = { ...startSession(1), asked: pool.map((q) => q.id) };
  assert.equal(pickNext(pool, s), null);
});

test("mastery and XP", () => {
  assert.equal(masteryOf(null), "new");
  assert.equal(masteryOf({ sessions: 2, level: 2, last_score_pct: 90 }), "practising");
  assert.equal(masteryOf({ sessions: 2, level: 3, last_score_pct: 80 }), "strong");
  assert.deepEqual([xpFor(1), xpFor(2), xpFor(3)], [10, 15, 20]);
});

test("readiness blends level and last score", () => {
  assert.equal(readinessOf(null), 0);
  assert.equal(readinessOf({ sessions: 0, level: 3, last_score_pct: 100 }), 0);
  assert.equal(readinessOf({ sessions: 1, level: 1, last_score_pct: 40 }), 20);
  assert.equal(readinessOf({ sessions: 3, level: 2, last_score_pct: 80 }), 65);
  assert.equal(readinessOf({ sessions: 5, level: 3, last_score_pct: 100 }), 100);
});
