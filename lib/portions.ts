// Turn pasted portions text (from the school's portions sheet, a message or a
// typed list) into the chapters of a test. Pure, no imports, tested in
// tests/portions.test.mjs.

export interface PortionChapter {
  id: string;
  subject: string;
  chapter: string;
  order: number;
}

const STOP = new Set([
  "the",
  "and",
  "of",
  "a",
  "an",
  "in",
  "to",
  "for",
  "on",
  "with",
  "its",
  "is",
  "chapter",
  "unit",
  "lesson",
  "ch",
]);

/** Distinct word stems: lower case, plural "s" dropped, first 6 letters ("Fractions" and "fraction" match). */
function words(text: string): string[] {
  const stems = text
    .toLowerCase()
    .replace(/[^a-z0-9ऀ-ॿ\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 1 && !STOP.has(w))
    .map((w) => (w.length > 3 ? w.replace(/s$/, "") : w).slice(0, 6));
  return Array.from(new Set(stems));
}

/** "chapter 3", "ch. 3", "ch-3", "unit 3", "lesson 3", "L3" → 3 */
function chapterNumbers(text: string): Set<number> {
  const out = new Set<number>();
  const re = /\b(?:chapter|chap|ch|unit|lesson|l)\s*[.\-:#]?\s*(\d{1,2})\b/gi;
  for (const m of Array.from(text.matchAll(re))) out.add(Number(m[1]));
  // Ranges: "chapters 2-4", "ch 2 to 4"
  const range =
    /\b(?:chapters?|chs?|units?|lessons?)\s*(\d{1,2})\s*(?:-|to|–)\s*(\d{1,2})\b/gi;
  for (const m of Array.from(text.matchAll(range))) {
    const [a, b] = [Number(m[1]), Number(m[2])];
    for (
      let n = Math.min(a, b);
      n <= Math.max(a, b) && n - Math.min(a, b) < 30;
      n++
    )
      out.add(n);
  }
  return out;
}

/**
 * Chapters of one subject that the text mentions, by name (most of the
 * chapter's words appear in one line) or by number ("Ch 3", "Units 2-4").
 * Lines are checked separately so words from different lines don't combine.
 */
export function matchPortions(
  text: string,
  chapters: PortionChapter[],
): string[] {
  const lines = text
    .split(/[\n;,]+/)
    .map((l) => l.trim())
    .filter(Boolean);
  const nums = chapterNumbers(text);
  const hit = new Set<string>();
  for (const c of chapters) {
    if (nums.has(c.order)) {
      hit.add(c.id);
      continue;
    }
    const need = words(c.chapter);
    if (need.length === 0) continue;
    for (const line of lines) {
      const have = new Set(words(line));
      const found = need.filter((w) => have.has(w));
      if (found.length / need.length >= 0.6) {
        hit.add(c.id);
        break;
      }
    }
  }
  return chapters.filter((c) => hit.has(c.id)).map((c) => c.id);
}

/** The subject the text most likely means: the one with the most matched chapters. */
export function guessSubject(
  text: string,
  chapters: PortionChapter[],
): string | null {
  const lower = text.toLowerCase();
  const subjects = Array.from(new Set(chapters.map((c) => c.subject)));
  const named = subjects.find((s) => lower.includes(s.toLowerCase()));
  if (named) return named;
  let best: string | null = null;
  let bestCount = 0;
  for (const s of subjects) {
    const n = matchPortions(
      text,
      chapters.filter((c) => c.subject === s),
    ).length;
    if (n > bestCount) [best, bestCount] = [s, n];
  }
  return best;
}
