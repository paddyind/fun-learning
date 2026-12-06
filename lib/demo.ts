/**
 * Content of the public product tour (/demo) and its feedback form.
 *
 * Everything here is made up for the demo: no real family, child or school
 * book appears in it, so the page is safe to show anyone. Update it at the
 * end of every phase (docs/demo.md): bump DEMO_EDITION, move phases along,
 * and add what feedback changed to FEEDBACK_HIGHLIGHTS.
 */

export const DEMO_EDITION = {
  id: "2026-12-phase-p",
  label: "December 2026: school-book practice",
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
    summary: "Kids sign up with a username (no email) and link to a parent with a family code.",
    highlights: ["Own login for every child", "Parent sees each child's progress", "Works on phones and laptops"],
  },
  {
    id: "P",
    name: "Practice from your own school books",
    status: "done",
    summary: "Every chapter of the child's own books becomes practice at three levels.",
    highlights: [
      "1,950 questions across 65 Grade 3 chapters, in 6 subjects",
      "Difficulty adapts: two right moves up, two wrong moves down",
      "Every answer points to the page to read again",
      "Tests and portions with a countdown and readiness bars",
    ],
  },
  {
    id: "P6-D",
    name: "Timed tests, Grade 6 and moving up",
    status: "now",
    summary: "Timed mock tests for final practice, the older child's books, then one-tap move to the next grade.",
    highlights: [
      "Timed mock tests, when a student or parent asks for one",
      "Grade 6 question banks",
      "Move up a grade without losing progress",
    ],
  },
  {
    id: "M",
    name: "Phone apps",
    status: "next",
    summary: "An Android app first, on top of today's Add to Home Screen; iPhone after that.",
    highlights: ["Android app to install directly", "Same progress on every device", "iPhone app later"],
  },
  {
    id: "C",
    name: "Learning beyond the book",
    status: "next",
    summary: "Review mistakes on a schedule, redo or retry quizzes, and go deeper with a photo or a typed topic.",
    highlights: ["Review cards after 1, 3 and 7 days", "Retry only the wrong answers", "Per-skill view for parents"],
  },
  {
    id: "F",
    name: "For other families",
    status: "later",
    summary: "Other families bring their own books and AI, with the costs kept visible.",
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
    highlights: ["A bot challenger that adapts to you", "Class groups with parental consent", "Use outside home"],
  },
];

/** The auto-playing story. `screen` picks a mock in components/demo/DemoScreens.tsx. */
export type DemoScreen = "signup" | "books" | "practice" | "explain" | "tests" | "family" | "roadmap";

export interface DemoScene {
  screen: DemoScreen;
  title: string;
  caption: string;
}

export const DEMO_SCENES: DemoScene[] = [
  {
    screen: "signup",
    title: "Sign up in a minute",
    caption: "Kids pick a username, no email needed. A family code links them to their parent.",
  },
  {
    screen: "books",
    title: "Their own school books",
    caption: "Every chapter from the child's own books, by subject, with how far they've got.",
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
    caption: "Add the test and its portions. See the countdown and how ready each chapter is.",
  },
  {
    screen: "family",
    title: "Parents see the progress",
    caption: "Each child's practice, scores, streaks and topics that need work, in one place.",
  },
  {
    screen: "roadmap",
    title: "What's coming",
    caption: "Timed tests, Grade 6, an Android app, smarter review, and a way for other families to join.",
  },
];

/** Planned items viewers vote on. Ids are stored with the feedback; don't rename them. */
export const DEMO_TOPICS: { id: string; label: string; desc: string }[] = [
  { id: "more-grades", label: "More grades and boards", desc: "Grade 6 now, then every grade each year." },
  { id: "timed-tests", label: "Timed mock tests", desc: "A parent schedules a timed test from the portions for final practice." },
  { id: "phone-apps", label: "Phone apps", desc: "Android and iPhone apps, not just the browser." },
  { id: "review-reminders", label: "Review reminders", desc: "Missed questions come back after 1, 3 and 7 days." },
  { id: "parent-insights", label: "Parent insights per skill", desc: "Which skills in a chapter need work." },
  { id: "own-books-drive", label: "Bring your own books", desc: "Your child's books from your own Google Drive." },
  { id: "ai-help", label: "AI help on demand", desc: "Extra explanations, or practice from a photo of a page." },
  { id: "outside-home", label: "Use outside home", desc: "Works away from home Wi-Fi, safely." },
  { id: "bot-challenger", label: "Bot challenger", desc: "A friendly AI rival for timed challenges." },
  { id: "classmates", label: "Classmates and competitions", desc: "Class groups with parental consent, no chat." },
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
    said: "I'd like to set timed tests for the last days before an exam.",
    plan: "Timed mock tests: a parent schedules one from the portions, with a timer and the review at the end (in progress).",
  },
];
