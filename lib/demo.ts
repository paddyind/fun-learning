/**
 * Content of the public product tour (/demo) and its feedback form.
 *
 * Everything here is made up for the demo: no real family, child or school
 * book appears in it, so the page is safe to show anyone. Update it at the
 * end of every phase (docs/demo.md): bump DEMO_EDITION, move phases along,
 * and add what feedback changed to FEEDBACK_HIGHLIGHTS.
 */

export const DEMO_EDITION = {
  id: "2026-12-release-1-prep",
  label: "December 2026: Release 1 under way (home computer, backups, Android)",
};

export type PhaseStatus = "done" | "now" | "next" | "later";

export interface DemoPhase {
  id: string;
  name: string;
  status: PhaseStatus;
  summary: string;
  highlights: string[];
}

/** Mirrors docs/ROADMAP.md; keep the two in step. */
export const DEMO_PHASES: DemoPhase[] = [
  {
    id: "A-B",
    name: "Family accounts",
    status: "done",
    summary:
      "Kids sign up with a username (no email) and link to a parent with a family code.",
    highlights: [
      "Own login for every child",
      "Parent sees each child's progress",
      "Works on phones and laptops",
    ],
  },
  {
    id: "P",
    name: "Practice from your own school books",
    status: "done",
    summary:
      "Every chapter of the child's own books becomes practice at three levels, for two grades.",
    highlights: [
      "3,210 questions across 107 chapters: Grade 3 (6 subjects) and Grade 6 (7 subjects)",
      "Difficulty adapts: two right moves up, two wrong moves down",
      "Every answer points to the page to read again",
      "Tests from the portions, with a countdown and readiness bars",
    ],
  },
  {
    id: "P7-P9",
    name: "Timed tests and history",
    status: "done",
    summary:
      "A dress rehearsal before the exam, when the child or parent wants one, and every attempt kept to look back on.",
    highlights: [
      "Timed mock tests: 10, 15, 20 or 30 questions, opt-in",
      "Retries get new questions, in a new order",
      "Paste the portions and the chapters are ticked for you",
      "History of every round and mock, answer by answer",
    ],
  },
  {
    id: "R1",
    name: "At home, on every device",
    status: "now",
    summary:
      "The app moves to the family's home computer, the books come from Google Drive, and an Android app joins.",
    highlights: [
      "Runs on the home computer for phones and tablets",
      "Progress from the pilot carries over",
      "Books from the family's Google Drive",
      "Encrypted backups, restore tested",
      "Checked end to end after every update",
    ],
  },
  {
    id: "M",
    name: "Phone apps",
    status: "now",
    summary:
      "An Android app first, on top of today's Add to Home Screen; iPhone after that.",
    highlights: [
      "Android app to install directly, updates in place",
      "Sign-in stays inside the app",
      "Same progress on every device",
      "iPhone app later",
    ],
  },
  {
    id: "C",
    name: "Learning beyond the book",
    status: "next",
    summary:
      "Review mistakes on a schedule, retry only the wrong answers, and go deeper with a photo or a typed topic.",
    highlights: [
      "Review cards after 1, 3 and 7 days",
      "Retry only the wrong answers",
      "Portions from a photo",
      "Per-skill view for parents",
    ],
  },
  {
    id: "D",
    name: "Moving up a grade",
    status: "next",
    summary:
      "One tap to the next grade before the new school year, with every past attempt still there.",
    highlights: ["Next grade's books ready in advance", "History carries over"],
  },
  {
    id: "F",
    name: "For other families",
    status: "later",
    summary:
      "Other families bring their own books and AI, with the costs kept visible.",
    highlights: [
      "Books stay in each family's own Google Drive",
      "Progress in the app's secure database",
      "Choose included AI credits or your own AI account",
    ],
  },
  {
    id: "E",
    name: "Play together",
    status: "later",
    summary: "Friendly competition, designed for children's safety first.",
    highlights: [
      "A bot challenger that adapts to you",
      "Class groups with parental consent",
      "Use outside home",
    ],
  },
];

/** The auto-playing story. `screen` picks a mock in components/demo/DemoScreens.tsx. */
export type DemoScreen =
  | "signup"
  | "books"
  | "practice"
  | "explain"
  | "tests"
  | "mock"
  | "history"
  | "family"
  | "roadmap";

export interface DemoScene {
  screen: DemoScreen;
  title: string;
  caption: string;
}

export const DEMO_SCENES: DemoScene[] = [
  {
    screen: "signup",
    title: "Sign up in a minute",
    caption:
      "Kids pick a username, no email needed. A family code links them to their parent.",
  },
  {
    screen: "books",
    title: "Their own school books",
    caption:
      "Every chapter from the child's own books, by subject, with how far they've got.",
  },
  {
    screen: "practice",
    title: "Practice that adapts",
    caption: "Warm-up, Core, Challenge. Two right in a row and they level up.",
  },
  {
    screen: "explain",
    title: "Mistakes become lessons",
    caption: "A friendly explanation, and the page in the book to read again.",
  },
  {
    screen: "tests",
    title: "Ready for the test",
    caption:
      "Paste the portions and the chapters are ticked. See the countdown and how ready each chapter is.",
  },
  {
    screen: "mock",
    title: "A dress rehearsal, if they want one",
    caption:
      "An optional timed mock test: 10 to 30 questions, no hints, and new questions on every retry.",
  },
  {
    screen: "history",
    title: "Look back any time",
    caption:
      "Every practice round and mock test is kept, with each answer, the right one and the page to re-read.",
  },
  {
    screen: "family",
    title: "Parents see the progress",
    caption:
      "Each child's practice, scores, streaks and topics that need work, in one place.",
  },
  {
    screen: "roadmap",
    title: "What's coming",
    caption:
      "Moving home with progress kept, backups and an Android app; then smarter review and other families.",
  },
];

/** Planned items viewers vote on. Ids are stored with the feedback; don't rename them. */
export const DEMO_TOPICS: { id: string; label: string; desc: string }[] = [
  {
    id: "more-grades",
    label: "More grades and boards",
    desc: "Grades 3 and 6 now, then every grade each year.",
  },
  {
    id: "portions-photo",
    label: "Portions from a photo",
    desc: "Snap the school's portions sheet; the test's chapters are ticked for you.",
  },
  {
    id: "retry-wrong",
    label: "Retry only the wrong answers",
    desc: "A quick round with just the questions missed last time.",
  },
  {
    id: "phone-apps",
    label: "Phone apps",
    desc: "Android and iPhone apps, not just the browser.",
  },
  {
    id: "review-reminders",
    label: "Review reminders",
    desc: "Missed questions come back after 1, 3 and 7 days.",
  },
  {
    id: "parent-insights",
    label: "Parent insights per skill",
    desc: "Which skills in a chapter need work.",
  },
  {
    id: "own-books-drive",
    label: "Bring your own books",
    desc: "Your child's books from your own Google Drive.",
  },
  {
    id: "ai-help",
    label: "AI help on demand",
    desc: "Extra explanations, or practice from a photo of a page.",
  },
  {
    id: "outside-home",
    label: "Use outside home",
    desc: "Works away from home Wi-Fi, safely.",
  },
  {
    id: "bot-challenger",
    label: "Bot challenger",
    desc: "A friendly AI rival for timed challenges.",
  },
  {
    id: "classmates",
    label: "Classmates and competitions",
    desc: "Class groups with parental consent, no chat.",
  },
];

export const DEMO_ROLES = ["parent", "teacher", "student", "other"] as const;
export type DemoRole = (typeof DEMO_ROLES)[number];

export const DEMO_PAY = ["free-only", "under-100", "100-300", "more"] as const;
export type DemoPay = (typeof DEMO_PAY)[number];
export const DEMO_PAY_LABELS: Record<DemoPay, string> = {
  "free-only": "Only if it's free",
  "under-100": "Up to ₹100 a month",
  "100-300": "₹100–300 a month",
  more: "More, if it works well",
};

/**
 * What earlier feedback changed, shown as "You asked, we planned"
 * (ROADMAP → "Feedback to discuss"). Paraphrased, never identifiable.
 */
export const FEEDBACK_HIGHLIGHTS: { said: string; plan: string }[] = [
  {
    said: "I'd like timed tests for the last days before an exam, but mostly practice.",
    plan: "Timed mock tests, off by default: the child or a parent adds one to a test when they want it (done).",
  },
  {
    said: "Keep the tests I've finished so I can look at them again later, even after a retry.",
    plan: "My history: every round and mock, answer by answer, with the pages to re-read (done).",
  },
  {
    said: "Don't repeat the same questions when I retry.",
    plan: "Each retry picks questions not used before and shuffles the options (done).",
  },
  {
    said: "A test covers several chapters; let me give the portions and pick 10, 20 or 30 questions.",
    plan: "Paste the portions to tick the chapters, and choose the size when starting (done); from a photo next.",
  },
  {
    said: "Load the books from Google Drive instead of copying between computers.",
    plan: "Books from the family's Google Drive: synced folder now, in-app sign-in later.",
  },
];
