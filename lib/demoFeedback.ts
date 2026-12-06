/**
 * Cleans a demo feedback submission (/api/demo-feedback) into what gets
 * stored. Pure and import-free on purpose, so `npm test` can run it directly
 * (tests/demoFeedback.test.mjs); the allowed values come from lib/demo.ts.
 */

export interface FeedbackRules {
  editions: readonly string[];
  roles: readonly string[];
  pays: readonly string[];
  topics: readonly string[];
}

export interface CleanFeedback {
  edition: string;
  role: string | null;
  rating: number | null;
  votes: Record<string, "yes" | "no">;
  pay: string | null;
  liked: string;
  missing: string;
  name: string;
  contact: string;
}

const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const oneOf = (v: unknown, allowed: readonly string[]) =>
  typeof v === "string" && allowed.includes(v) ? v : null;

/**
 * Returns the cleaned feedback, `"spam"` when the hidden honeypot field was
 * filled, or `"empty"` when nothing useful was given.
 */
export function cleanFeedback(body: unknown, rules: FeedbackRules): CleanFeedback | "spam" | "empty" {
  const b = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  if (text(b.website, 200)) return "spam";

  const votes: Record<string, "yes" | "no"> = {};
  if (b.votes && typeof b.votes === "object") {
    for (const [id, v] of Object.entries(b.votes as Record<string, unknown>)) {
      if (rules.topics.includes(id) && (v === "yes" || v === "no")) votes[id] = v;
    }
  }
  const rating = typeof b.rating === "number" && Number.isInteger(b.rating) && b.rating >= 1 && b.rating <= 5 ? b.rating : null;

  const out: CleanFeedback = {
    edition: oneOf(b.edition, rules.editions) ?? "unknown",
    role: oneOf(b.role, rules.roles),
    rating,
    votes,
    pay: oneOf(b.pay, rules.pays),
    liked: text(b.liked, 1000),
    missing: text(b.missing, 1000),
    name: text(b.name, 100),
    contact: text(b.contact, 100),
  };
  const useful = out.role || out.rating || Object.keys(out.votes).length || out.pay || out.liked || out.missing;
  return useful ? out : "empty";
}
