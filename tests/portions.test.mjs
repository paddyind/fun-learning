// Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { matchPortions, guessSubject } from "../lib/portions.ts";

const ch = [
  { id: "m1", subject: "Mathematics", chapter: "Numbers and the number system", order: 1 },
  { id: "m2", subject: "Mathematics", chapter: "Fractions, decimals and percentages", order: 2 },
  { id: "m3", subject: "Mathematics", chapter: "Ratio and proportion", order: 3 },
  { id: "m4", subject: "Mathematics", chapter: "Shapes, Area and Volume", order: 4 },
  { id: "b1", subject: "Biology", chapter: "Cell", order: 1 },
  { id: "b2", subject: "Biology", chapter: "Microorganism in environment", order: 2 },
];
const maths = ch.filter((c) => c.subject === "Mathematics");

test("matches chapter names line by line", () => {
  assert.deepEqual(matchPortions("Portions:\nFractions and decimals, percentages\nRatio & proportion", maths), ["m2", "m3"]);
});

test("matches chapter numbers and ranges", () => {
  assert.deepEqual(matchPortions("Ch 1 and Ch-4", maths), ["m1", "m4"]);
  assert.deepEqual(matchPortions("Chapters 2-4, pages 10-30", maths), ["m2", "m3", "m4"]);
});

test("doesn't match on a single shared word", () => {
  assert.deepEqual(matchPortions("Number line practice", maths), []);
});

test("handles plurals and short titles", () => {
  assert.deepEqual(matchPortions("Cells and microorganisms in the environment", ch.filter((c) => c.subject === "Biology")), ["b1", "b2"]);
});

test("guesses the subject by name or by matches", () => {
  assert.equal(guessSubject("Biology test: Cell", ch), "Biology");
  assert.equal(guessSubject("ratio and proportion; shapes, area and volume", ch), "Mathematics");
  assert.equal(guessSubject("nothing here", ch), null);
});
