import type { Grade, SubjectName } from "@/lib/db";

// Pure data (no Firebase imports) so server routes can seed subjects with
// the Admin SDK without pulling in the client SDK via lib/db.ts.
// Subject sets are grade-specific because the two grades follow different
// real curricula, not the same 4 subjects — see lib/curriculum.ts for the
// sourcing notes. CBSE Class 3 teaches Science+Social Studies as one merged
// subject (EVS); Cambridge Primary Stage 6 has no "Social Studies" at all,
// so Global Perspectives stands in as its closest humanities-style subject.
export const DEFAULT_SUBJECTS: Record<Grade, { name: SubjectName; icon: string }[]> = {
  "Grade 3 CBSE": [
    { name: "Math", icon: "Calculator" },
    { name: "English", icon: "BookOpen" },
    { name: "EVS", icon: "Leaf" },
  ],
  "Grade 6 IGCSE": [
    { name: "Math", icon: "Calculator" },
    { name: "English", icon: "BookOpen" },
    { name: "Science", icon: "FlaskConical" },
    { name: "Global Perspectives", icon: "Globe2" },
  ],
};
