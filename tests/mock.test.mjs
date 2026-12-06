// Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  pickMockQuestions,
  isAnswerCorrect,
  scoreMock,
  secondsLeft,
  formatClock,
  suggestedMinutes,
} from "../lib/mock.ts";

function pool(chapters, perLevel) {
  const out = [];
  for (const c of chapters)
    for (const level of [1, 2, 3])
      for (let i = 0; i < perLevel; i++) out.push({ id: `${c}-${level}-${i}`, level, chapter_id: c });
  return out;
}

test("picks the requested number, no repeats, 30/40/30 by level", () => {
  const qs = pickMockQuestions(pool(["A", "B"], 10), 20, 42);
  assert.equal(qs.length, 20);
  assert.equal(new Set(qs.map((q) => q.id)).size, 20);
  const byLevel = [1, 2, 3].map((l) => qs.filter((q) => q.level === l).length);
  assert.deepEqual(byLevel, [6, 8, 6]);
});

test("spreads questions evenly over chapters", () => {
  const qs = pickMockQuestions(pool(["A", "B", "C"], 10), 30, 7);
  for (const c of ["A", "B", "C"]) assert.equal(qs.filter((q) => q.chapter_id === c).length, 10);
});

test("is easiest first and the same for the same seed", () => {
  const p = pool(["A", "B"], 10);
  const a = pickMockQuestions(p, 15, 99);
  const b = pickMockQuestions(p, 15, 99);
  assert.deepEqual(a.map((q) => q.id), b.map((q) => q.id));
  const levels = a.map((q) => q.level);
  assert.deepEqual(levels, [...levels].sort());
});

test("tops up when a level runs short, and caps at the pool size", () => {
  const p = pool(["A"], 2).filter((q) => q.level !== 3); // only 4 questions, none at Challenge
  const qs = pickMockQuestions(p, 10, 1);
  assert.equal(qs.length, 4);
  const small = pickMockQuestions(pool(["A"], 3).filter((q) => q.level !== 3), 5, 3);
  assert.equal(small.length, 5);
});

test("grades MCQ exactly and short answers by keyword", () => {
  const mcq = { type: "mcq", correctAnswer: "Nairobi", acceptableKeywords: [] };
  assert.equal(isAnswerCorrect(mcq, " nairobi "), true);
  assert.equal(isAnswerCorrect(mcq, "Mombasa"), false);
  assert.equal(isAnswerCorrect(mcq, ""), false);
  const sa = { type: "short_answer", correctAnswer: "Richard II", acceptableKeywords: ["richard ii", "richard 2"] };
  assert.equal(isAnswerCorrect(sa, "It was Richard 2"), true);
  assert.equal(isAnswerCorrect(sa, "Henry"), false);
});

test("scores overall, per chapter and unanswered", () => {
  const qs = [
    { id: "1", level: 1, chapter_id: "A", type: "mcq", correctAnswer: "x", acceptableKeywords: [] },
    { id: "2", level: 2, chapter_id: "A", type: "mcq", correctAnswer: "y", acceptableKeywords: [] },
    { id: "3", level: 3, chapter_id: "B", type: "mcq", correctAnswer: "z", acceptableKeywords: [] },
  ];
  const s = scoreMock(qs, { 1: "x", 2: "n" });
  assert.equal(s.right, 1);
  assert.equal(s.total, 3);
  assert.equal(s.pct, 33);
  assert.equal(s.unanswered, 1);
  assert.deepEqual(s.byChapter, { A: { right: 1, total: 2 }, B: { right: 0, total: 1 } });
});

test("timer counts down to zero and formats", () => {
  assert.equal(secondsLeft(0, 30, 0), 1800);
  assert.equal(secondsLeft(0, 30, 1_799_500), 1);
  assert.equal(secondsLeft(0, 30, 2_000_000), 0);
  assert.equal(formatClock(1800), "30:00");
  assert.equal(formatClock(65), "01:05");
  assert.equal(formatClock(3725), "1:02:05");
  assert.equal(suggestedMinutes(20), 30);
  assert.equal(suggestedMinutes(10), 15);
});

test("a retry avoids questions from earlier attempts while fresh ones last", async () => {
  const { pickMockQuestions: pick, shuffleOptions } = await import("../lib/mock.ts");
  const p = pool(["A", "B"], 10); // 60 questions
  const first = pick(p, 20, 1);
  const second = pick(p, 20, 2, first.map((q) => q.id));
  const overlap = second.filter((q) => first.some((f) => f.id === q.id));
  assert.equal(overlap.length, 0);
  const third = pick(p, 30, 3, [...first, ...second].map((q) => q.id)); // only 20 fresh left
  assert.equal(third.length, 30);
  assert.equal(third.filter((q) => ![...first, ...second].some((f) => f.id === q.id)).length, 20);
  const opts = ["a", "b", "c", "d"];
  assert.deepEqual(shuffleOptions(opts, 5, "q1"), shuffleOptions(opts, 5, "q1"));
  assert.deepEqual([...shuffleOptions(opts, 5, "q1")].sort(), opts);
});
