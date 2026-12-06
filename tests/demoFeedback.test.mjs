import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanFeedback } from "../lib/demoFeedback.ts";

const rules = { editions: ["e1"], roles: ["parent", "other"], pays: ["free-only"], topics: ["phone-apps", "ai-help"] };

test("keeps known values and trims text", () => {
  const out = cleanFeedback(
    { edition: "e1", role: "parent", rating: 4, votes: { "phone-apps": "yes", "ai-help": "no" }, pay: "free-only", liked: "  nice  ", name: " A " },
    rules,
  );
  assert.deepEqual(out, {
    edition: "e1", role: "parent", rating: 4, votes: { "phone-apps": "yes", "ai-help": "no" },
    pay: "free-only", liked: "nice", missing: "", name: "A", contact: "",
  });
});

test("drops unknown roles, topics, votes and out-of-range ratings", () => {
  const out = cleanFeedback({ edition: "old", role: "admin", rating: 9, votes: { hack: "yes", "ai-help": "maybe" }, missing: "x" }, rules);
  assert.equal(out.edition, "unknown");
  assert.equal(out.role, null);
  assert.equal(out.rating, null);
  assert.deepEqual(out.votes, {});
  assert.equal(out.missing, "x");
});

test("caps long text", () => {
  const out = cleanFeedback({ liked: "a".repeat(5000), contact: "b".repeat(500) }, rules);
  assert.equal(out.liked.length, 1000);
  assert.equal(out.contact.length, 100);
});

test("flags the honeypot and empty submissions", () => {
  assert.equal(cleanFeedback({ website: "http://spam", liked: "hi" }, rules), "spam");
  assert.equal(cleanFeedback({ name: "only a name" }, rules), "empty");
  assert.equal(cleanFeedback(null, rules), "empty");
});
