/**
 * Adaptive practice: which question comes next, and when the level changes.
 *
 * Pure functions with no imports, so they run in the browser, on the server
 * and under `node --test` (tests/adaptive.test.mjs) without a build step.
 * Keep it that way: erasable TypeScript only (no enums, no path aliases).
 *
 * Rules (docs/ROADMAP.md P4):
 * - Three levels: 1 Warm-up, 2 Core, 3 Challenge.
 * - 2 right in a row → up a level; 2 wrong in a row → down a level.
 * - Within a level, prefer questions the student has never seen, then the
 *   ones seen least often; never repeat a question within one session.
 * - If the current level has nothing left, use the nearest level that does.
 */

export type Level = 1 | 2 | 3;

export const LEVEL_NAMES: Record<Level, string> = { 1: "Warm-up", 2: "Core", 3: "Challenge" };
export const SESSION_LENGTH = 10;
export const STREAK_TO_MOVE = 2;

export interface PoolQuestion {
  id: string;
  level: number;
  skill_id: string;
}

export interface SessionState {
  level: Level;
  rightInARow: number;
  wrongInARow: number;
  /** Question ids already asked this session, in order. */
  asked: string[];
}

export type LevelChange = "up" | "down" | null;

export function clampLevel(n: number): Level {
  return (n >= 3 ? 3 : n <= 1 ? 1 : 2) as Level;
}

export function startSession(startLevel: number): SessionState {
  return { level: clampLevel(startLevel), rightInARow: 0, wrongInARow: 0, asked: [] };
}

/** Apply one answer. Returns the new state and whether the level moved. */
export function recordAnswer(
  state: SessionState,
  questionId: string,
  correct: boolean,
): { state: SessionState; change: LevelChange } {
  const asked = [...state.asked, questionId];
  if (correct) {
    const right = state.rightInARow + 1;
    if (right >= STREAK_TO_MOVE && state.level < 3) {
      return { state: { level: clampLevel(state.level + 1), rightInARow: 0, wrongInARow: 0, asked }, change: "up" };
    }
    return { state: { ...state, rightInARow: right, wrongInARow: 0, asked }, change: null };
  }
  const wrong = state.wrongInARow + 1;
  if (wrong >= STREAK_TO_MOVE && state.level > 1) {
    return { state: { level: clampLevel(state.level - 1), rightInARow: 0, wrongInARow: 0, asked }, change: "down" };
  }
  return { state: { ...state, rightInARow: 0, wrongInARow: wrong, asked }, change: null };
}

/**
 * The next question, or null when the pool has nothing left to ask.
 * `seenCounts` is how often each question was answered in earlier sessions.
 * `random` is injectable so tests are deterministic.
 */
export function pickNext<Q extends PoolQuestion>(
  pool: Q[],
  state: SessionState,
  seenCounts: Record<string, number> = {},
  random: () => number = Math.random,
): Q | null {
  const asked = new Set(state.asked);
  const available = pool.filter((q) => !asked.has(q.id));
  if (available.length === 0) return null;

  // Nearest level with something left: current, then one away (down first,
  // so a struggling student isn't pushed up), then two away.
  const order = [state.level, state.level - 1, state.level + 1, state.level - 2, state.level + 2];
  for (const level of order) {
    const atLevel = available.filter((q) => q.level === level);
    if (atLevel.length === 0) continue;
    const fewest = Math.min(...atLevel.map((q) => seenCounts[q.id] ?? 0));
    const freshest = atLevel.filter((q) => (seenCounts[q.id] ?? 0) === fewest);
    // Avoid asking the same skill twice in a row when there's a choice.
    const lastSkill = pool.find((q) => q.id === state.asked[state.asked.length - 1])?.skill_id;
    const varied = freshest.filter((q) => q.skill_id !== lastSkill);
    const choices = varied.length > 0 ? varied : freshest;
    return choices[Math.floor(random() * choices.length)];
  }
  return null;
}

export type Mastery = "new" | "practising" | "strong";

export const MASTERY_LABELS: Record<Mastery, string> = { new: "New", practising: "Practising", strong: "Strong" };

/** Strong = finished the last session at Challenge level with at least 80% right. */
export function masteryOf(progress: { sessions: number; level: number; last_score_pct: number } | null): Mastery {
  if (!progress || progress.sessions === 0) return "new";
  return progress.level >= 3 && progress.last_score_pct >= 80 ? "strong" : "practising";
}

/** XP for a correct answer: harder levels are worth more. */
export function xpFor(level: number): number {
  return clampLevel(level) === 3 ? 20 : clampLevel(level) === 2 ? 15 : 10;
}

/**
 * How ready a student is on a chapter, 0–100: half from the level reached
 * (Warm-up 0, Core 25, Challenge 50), half from the last round's score.
 * Not started = 0. Used for assessment readiness bars.
 */
export function readinessOf(progress: { sessions: number; level: number; last_score_pct: number } | null): number {
  if (!progress || progress.sessions === 0) return 0;
  return Math.round(((clampLevel(progress.level) - 1) / 2) * 50 + progress.last_score_pct * 0.5);
}
