import "server-only";
import { serverEnv } from "@/lib/server-env";
import type { Grade } from "@/lib/db";
import type { QuizQuestion, Flashcard } from "@/lib/gemini";

// gemma3:4b doesn't reliably follow an abstract JSON schema description the
// way Gemini's responseSchema enforces server-side — it's been observed
// returning "options" as a plain string instead of string[]. Normalize
// defensively rather than trusting the model's shape, so a bad completion
// degrades gracefully (empty options list) instead of crashing the quiz UI.
function toStringArray(value: unknown): string[] {
  if (Array.isArray(value)) return value.map(String);
  if (typeof value === "string" && value.trim()) {
    return value
      .split(/\n|(?<=[.?!])\s+(?=[A-Z0-9])/)
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return [];
}

function normalizeQuestions(raw: unknown[]): QuizQuestion[] {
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

async function chat(input: {
  content: string | Array<{ type: "text"; text: string } | { type: "image_url"; image_url: { url: string } }>;
  json?: boolean;
}): Promise<string> {
  const res = await fetch(`${serverEnv.ai.ollamaUrl}/v1/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: serverEnv.ai.ollamaModel,
      messages: [{ role: "user", content: input.content }],
      ...(input.json ? { response_format: { type: "json_object" } } : {}),
    }),
  });

  if (!res.ok) {
    throw new Error(`Ollama request failed (${res.status}): ${await res.text()}`);
  }

  const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  return data.choices?.[0]?.message?.content ?? "";
}

export async function extractStudyMaterial(input: {
  base64Image: string;
  mimeType: string;
  grade: Grade;
  subjectName: string;
}): Promise<string> {
  return chat({
    content: [
      {
        type: "text",
        text: `You are helping extract study content from a photo of a ${input.subjectName} textbook/workbook page for a ${input.grade} student.
Transcribe the page into clean, well-structured markdown:
- Correct the text (fix obvious OCR/handwriting artifacts) but keep the original meaning.
- Use headings for topics, bullet lists for key concepts, and a "**Formulas**" section if any formulas are present.
- Add a short "**Vocabulary**" section defining any important terms.
Keep it concise and focused on what a student would need to revise from this page. Return only the markdown, no commentary.`,
      },
      { type: "image_url", image_url: { url: `data:${input.mimeType};base64,${input.base64Image}` } },
    ],
  });
}

export async function generateQuizQuestions(input: {
  grade: Grade;
  subjectName: string;
  studyContent?: string;
}): Promise<QuizQuestion[]> {
  const gradeInstructions =
    input.grade === "Grade 3 CBSE"
      ? `Write for an 8-year-old CBSE Grade 3 student. Use very simple words and short sentences. All 5 questions must be type "mcq" with exactly 4 fun, clear options. Keep tone playful and encouraging.`
      : `Write for an 11-year-old IGCSE Grade 6 student. Favor conceptual reasoning and short scenario-based questions. Use a mix of "mcq" (4 options, can be scenario-based) and "short_answer" (provide 2-4 acceptableKeywords for lenient grading) question types across the 5 questions. Tone should be matter-of-fact and encourage deeper thinking.`;

  const contentBlock = input.studyContent
    ? `Base the questions on this study material:\n\n${input.studyContent.slice(0, 8000)}`
    : `No specific study material was provided — write general ${input.subjectName} questions appropriate for this grade and curriculum.`;

  const text = await chat({
    json: true,
    content: `Generate exactly 5 ${input.subjectName} quiz questions.
${gradeInstructions}
${contentBlock}

For every question, also include:
- "correctAnswer": the exact correct option text (for mcq) or the ideal short answer (for short_answer).
- "explanation": a short, encouraging explanation of why the answer is correct, written for this grade level.
- "topic": a short 2-4 word topic label used later for tracking strong/weak topics (e.g. "Fractions", "Photosynthesis").
For "mcq" questions, "options" MUST be a JSON array of exactly 4 separate strings including the correct one, in random order — never a single combined string.
For "short_answer" questions, "options" must be an empty array [].

Respond with ONLY a JSON object, no other text, in exactly this shape (this is a real example — copy the structure exactly, "options" is an array of 4 short strings, not one long string):
{"questions": [
  {"question": "Which gas do plants absorb from the air for photosynthesis?", "type": "mcq", "options": ["Oxygen", "Carbon dioxide", "Nitrogen", "Hydrogen"], "correctAnswer": "Carbon dioxide", "acceptableKeywords": [], "explanation": "Plants take in carbon dioxide through tiny holes in their leaves and use it, with sunlight, to make food.", "topic": "Photosynthesis"}
]}`,
  });

  const parsed = JSON.parse(text || "{}") as { questions?: unknown[] };
  return normalizeQuestions(parsed.questions ?? []);
}

export async function generateFlashcards(input: {
  grade: Grade;
  subjectName: string;
  concepts: string[];
}): Promise<Flashcard[]> {
  if (input.concepts.length === 0) return [];

  const text = await chat({
    json: true,
    content: `Create quick revision flashcards for a ${input.grade} student studying ${input.subjectName}.
Make one flashcard for each of these topics they've struggled with: ${input.concepts.join(", ")}.
Each flashcard "front" should be a short question or prompt about the topic, and "back" should be a short,
encouraging, easy-to-understand explanation or answer (2-3 sentences max) appropriate for this grade level.
Keep it snappy — this is a 5-minute revision session.

Respond with ONLY a JSON object of this exact shape, no other text:
{"flashcards": [{"front": string, "back": string}]}`,
  });

  const parsed = JSON.parse(text || "{}") as { flashcards?: Array<Record<string, unknown>> };
  return (parsed.flashcards ?? []).map((f) => ({ front: String(f.front ?? ""), back: String(f.back ?? "") }));
}
