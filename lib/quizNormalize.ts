import type { QuizQuestion } from "@/lib/gemini";

// gemma3:4b doesn't reliably follow an abstract JSON schema description the
// way Gemini's responseSchema enforces server-side — it's been observed
// returning "options" as a plain string instead of string[]. Normalize
// defensively rather than trusting the model's shape, so a bad completion
// degrades gracefully (empty options list) instead of crashing the quiz UI.
export function toStringArray(value: unknown): string[] {
  if (Array.isArray(value)) return value.map(String);
  if (typeof value === "string" && value.trim()) {
    return value
      .split(/\n|(?<=[.?!])\s+(?=[A-Z0-9])/)
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return [];
}

export function normalizeQuestions(raw: unknown[]): QuizQuestion[] {
  return raw.map((q) => {
    const r = q as Record<string, unknown>;
    return {
      question: String(r.question ?? ""),
      type: r.type === "short_answer" ? "short_answer" : "mcq",
      options: toStringArray(r.options),
      correctAnswer: String(r.correctAnswer ?? ""),
      acceptableKeywords: toStringArray(r.acceptableKeywords),
      explanation: String(r.explanation ?? ""),
      topic: String(r.topic ?? ""),
    };
  });
}
