// Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { normalizeQuestions, toStringArray } from "../lib/quizNormalize.ts";

test("options given as one string become a list", () => {
  assert.deepEqual(toStringArray("Paris\nLondon\nRome"), ["Paris", "London", "Rome"]);
  assert.deepEqual(toStringArray("It melts. It boils. 3 states."), ["It melts.", "It boils.", "3 states."]);
  assert.deepEqual(toStringArray(["a", 2]), ["a", "2"]);
  assert.deepEqual(toStringArray("   "), []);
  assert.deepEqual(toStringArray(undefined), []);
});

test("a malformed question degrades to safe defaults instead of crashing", () => {
  const [q] = normalizeQuestions([{ question: "2+2?", options: "3\n4", correctAnswer: 4, type: "weird" }]);
  assert.equal(q.type, "mcq");
  assert.deepEqual(q.options, ["3", "4"]);
  assert.equal(q.correctAnswer, "4");
  assert.deepEqual(q.acceptableKeywords, []);
  assert.equal(q.explanation, "");
  const [empty] = normalizeQuestions([{}]);
  assert.equal(empty.question, "");
});

test("short answers keep their type and keywords", () => {
  const [q] = normalizeQuestions([{ question: "Capital?", type: "short_answer", acceptableKeywords: ["nairobi"] }]);
  assert.equal(q.type, "short_answer");
  assert.deepEqual(q.acceptableKeywords, ["nairobi"]);
});
