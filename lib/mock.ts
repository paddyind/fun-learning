// Timed mock tests (ROADMAP P7). Off by default: a test only gets a mock when a
// student or parent adds one on the My tests page. Pure functions, no imports,
// so tests/mock.test.mjs can run them directly.

export interface MockSettings {
  /** How many questions the mock has. */
  questions: number;
  /** Time limit in minutes. */
  minutes: number;
}

export const MOCK_QUESTION_CHOICES = [10, 15, 20, 30];
export const MOCK_MINUTE_CHOICES = [10, 15, 20, 30, 45, 60];

/** A sensible default: about a minute and a half per question, rounded to a choice. */
export function suggestedMinutes(questions: number): number {
  const want = questions * 1.5;
  return MOCK_MINUTE_CHOICES.reduce((best, m) =>
    Math.abs(m - want) < Math.abs(best - want) ? m : best,
  );
}

export interface MockPoolQuestion {
  id: string;
  level: number;
  chapter_id: string;
}

/** Share of each level in a mock: like a school test, mostly Core. */
const LEVEL_SHARE: Record<number, number> = { 1: 0.3, 2: 0.4, 3: 0.3 };

/** Small seeded random generator (mulberry32), so a mock can be rebuilt after a reload. */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffled<T>(items: T[], rand: () => number): T[] {
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * Pick `count` questions: about 30% Warm-up, 40% Core, 30% Challenge, spread
 * evenly over the chapters (taking turns), topped up from whatever is left if a
 * level runs short. Questions in `avoid` (used in earlier attempts) are only
 * taken once the fresh ones run out, so a retry gets different questions.
 * Returned easiest first, like a paper.
 */
export function pickMockQuestions<Q extends MockPoolQuestion>(
  pool: Q[],
  count: number,
  seed: number,
  avoid: Iterable<string> = [],
): Q[] {
  const rand = seededRandom(seed);
  const used = new Set(avoid);
  // Fresh questions first in every list; earlier ones go to the back.
  const freshFirst = (qs: Q[]) => {
    const mixed = shuffled(qs, rand);
    return mixed
      .filter((q) => !used.has(q.id))
      .concat(mixed.filter((q) => used.has(q.id)));
  };
  const n = Math.min(count, pool.length);
  const chapters = Array.from(new Set(pool.map((q) => q.chapter_id)));
  const chosen = new Set<string>();
  const picked: Q[] = [];

  const targets: Record<number, number> = {
    1: Math.round(n * LEVEL_SHARE[1]),
    3: Math.round(n * LEVEL_SHARE[3]),
  };
  targets[2] = n - targets[1] - targets[3];

  for (const level of [1, 2, 3]) {
    const lists = chapters.map((c) =>
      freshFirst(pool.filter((q) => q.chapter_id === c && q.level === level)),
    );
    let taken = 0;
    let turn = 0;
    while (taken < targets[level] && lists.some((l) => l.length > 0)) {
      const list = lists[turn % lists.length];
      const q = list.shift();
      if (q) {
        picked.push(q);
        chosen.add(q.id);
        taken++;
      }
      turn++;
    }
  }
  // A level ran short: top up from the rest.
  for (const q of freshFirst(pool)) {
    if (picked.length >= n) break;
    if (!chosen.has(q.id)) {
      picked.push(q);
      chosen.add(q.id);
    }
  }
  // Easiest first; within a level, a mixed order.
  return [1, 2, 3]
    .flatMap((level) =>
      shuffled(
        picked.filter((q) => q.level === level),
        rand,
      ),
    )
    .concat(picked.filter((q) => ![1, 2, 3].includes(q.level)));
}

/** Options in a fresh order for each attempt (same order again after a reload). */
export function shuffleOptions(
  options: string[],
  seed: number,
  questionId: string,
): string[] {
  let h = seed >>> 0;
  for (let i = 0; i < questionId.length; i++)
    h = Math.imul(h ^ questionId.charCodeAt(i), 2654435761) >>> 0;
  return shuffled(options, seededRandom(h));
}

export interface Gradable {
  type: "mcq" | "short_answer";
  correctAnswer: string;
  acceptableKeywords: string[];
}

/** Same rules as practice: MCQ must match; short answers match the answer or contain a keyword. */
export function isAnswerCorrect(question: Gradable, answer: string): boolean {
  const normalized = answer.trim().toLowerCase();
  if (!normalized) return false;
  if (normalized === question.correctAnswer.trim().toLowerCase()) return true;
  if (question.type === "mcq") return false;
  return question.acceptableKeywords.some(
    (kw) => kw.trim() !== "" && normalized.includes(kw.trim().toLowerCase()),
  );
}

export interface MockScore {
  right: number;
  total: number;
  pct: number;
  unanswered: number;
  byChapter: Record<string, { right: number; total: number }>;
}

export function scoreMock(
  questions: (MockPoolQuestion & Gradable)[],
  answers: Record<string, string>,
): MockScore {
  const byChapter: MockScore["byChapter"] = {};
  let right = 0;
  let unanswered = 0;
  for (const q of questions) {
    const given = answers[q.id] ?? "";
    const ok = isAnswerCorrect(q, given);
    if (!given.trim()) unanswered++;
    if (ok) right++;
    const c = (byChapter[q.chapter_id] ??= { right: 0, total: 0 });
    c.total++;
    if (ok) c.right++;
  }
  const total = questions.length;
  return {
    right,
    total,
    pct: total ? Math.round((right / total) * 100) : 0,
    unanswered,
    byChapter,
  };
}

/** Seconds left, never below zero. */
export function secondsLeft(
  startedAtMs: number,
  minutes: number,
  nowMs: number,
): number {
  return Math.max(
    0,
    Math.ceil((startedAtMs + minutes * 60_000 - nowMs) / 1000),
  );
}

/** "mm:ss" (or "h:mm:ss" past an hour). */
export function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, "0");
  return h > 0
    ? `${h}:${String(m).padStart(2, "0")}:${sec}`
    : `${String(m).padStart(2, "0")}:${sec}`;
}
