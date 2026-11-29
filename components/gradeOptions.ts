import { Rocket, Sparkles } from "lucide-react";
import type { Grade } from "@/lib/db";

export const GRADE_OPTIONS: { grade: Grade; label: string; blurb: string; icon: typeof Rocket }[] = [
  { grade: "Grade 3 CBSE", label: "Grade 3 Explorer", blurb: "Fun quizzes & big adventures!", icon: Rocket },
  { grade: "Grade 6 IGCSE", label: "Grade 6 Challenger", blurb: "Level up your thinking skills.", icon: Sparkles },
];
