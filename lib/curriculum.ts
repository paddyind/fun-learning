import type { Grade, SubjectName } from "@/lib/db";

/**
 * Static reference data: real chapter/unit titles per grade+subject, for the
 * dashboard's topic picker. Not Firestore data — every kid at a grade sees
 * the same syllabus, so this is a plain lookup, not a per-family collection.
 *
 * Sourcing notes (checked 2026-08-09, worth re-verifying against the exact
 * edition a school uses before treating this as authoritative):
 *
 * - Grade 3 CBSE titles are NCERT's current textbooks: Math-Magic (Math),
 *   Marigold (English), and "Our Wondrous World" (EVS, the NEP-2020 book
 *   that replaced the older "Looking Around"). NCERT has been mid-transition
 *   to newer NCF-2023-aligned editions (e.g. some sources reference a
 *   "Santoor" English book) — titles here reflect the still-widely-used
 *   editions; reconcile against the specific school's current textbook.
 * - Grade 6 IGCSE titles follow Cambridge Primary Stage 6 (the actual
 *   framework for an 11-year-old — true Cambridge IGCSE exams start around
 *   Grade 9-11). Cambridge structures these as strands/sub-strands, not
 *   book chapters, so entries here are strand names with their Stage-6
 *   focus rather than chapter titles. Source: Cambridge Primary curriculum
 *   framework docs for Mathematics (0096), Science (0097), English (0844),
 *   and Global Perspectives (0838).
 */
export const CURRICULUM: Record<Grade, Partial<Record<SubjectName, string[]>>> = {
  "Grade 3 CBSE": {
    Math: [
      "Where to Look From",
      "Fun with Numbers",
      "Give and Take",
      "Long and Short",
      "Shapes and Designs",
      "Fun with Give and Take",
      "Time Goes On…",
      "Who is Heavier?",
      "How Many Times?",
      "Play with Patterns",
      "Jugs and Mugs",
      "Can We Share?",
      "Smart Charts!",
      "Rupees and Paise",
    ],
    English: [
      "The Magic Garden",
      "Nina and the Baby Sparrow",
      "The Enormous Turnip",
      "A Little Fish Story",
      "The Yellow Butterfly",
      "The Story of the Road",
      "Little Tiger, Big Tiger",
      "My Silly Sister",
      "He Is My Brother",
      "The Ship of the Desert",
    ],
    EVS: [
      "Family and Friends",
      "Going to the Mela",
      "Celebrating Festivals",
      "Getting to Know Plants",
      "Plants and Animals Live Together",
      "Living in Harmony",
      "Water: A Precious Gift",
      "Food We Eat",
      "Staying Healthy and Happy",
      "This World of Things",
      "Making Things",
      "Taking Charge of Waste",
    ],
  },
  "Grade 6 IGCSE": {
    Math: [
      "Number: place value, fractions, decimals & percentages",
      "Number: the four operations & mental strategies",
      "Geometry & Measure: angles, 2D/3D shape properties",
      "Geometry & Measure: position, transformations & symmetry",
      "Statistics & Probability: collecting & representing data",
      "Statistics & Probability: probability of events",
    ],
    English: [
      "Reading: analysing a writer's stylistic choices",
      "Reading: explicit vs. implicit meaning in a text",
      "Writing: formal and informal writing forms",
      "Writing: grammar, sentence structure & punctuation review",
      "Speaking & Listening: fluent discussion and presentation",
    ],
    Science: [
      "Biology: food chains and human impact on the environment",
      "Chemistry: reversible and irreversible material changes",
      "Physics: electrical conductors and circuits",
      "Earth and Space",
      "Science in Context",
    ],
    "Global Perspectives": [
      "Looking after Planet Earth",
      "Health and Wellbeing",
      "Moving Goods and People",
      "Using Energy",
      "Values and Beliefs",
      "Sport and Leisure",
      "Checkpoint: Team Project",
    ],
  },
};

export function getTopics(grade: Grade, subjectName: SubjectName): string[] {
  return CURRICULUM[grade]?.[subjectName] ?? [];
}
