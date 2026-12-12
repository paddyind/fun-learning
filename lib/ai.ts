import "server-only";
import { serverEnv } from "@/lib/server-env";
import * as gemini from "@/lib/gemini";
import * as ollama from "@/lib/ollama";

export type { QuizQuestion, Flashcard } from "@/lib/gemini";

/**
 * Dispatches to whichever AI_PROVIDER is configured (default: the local
 * llm-platform via lib/ollama.ts; set AI_PROVIDER=gemini for Google's API).
 * Both providers implement the same three functions with identical
 * signatures — see docs/architecture.md "AI provider" for why this split
 * exists instead of picking one permanently.
 */
const off = async (): Promise<never> => {
  throw new Error("The AI helpers aren't switched on for this app yet. Practice, tests and mock tests still work.");
};
const none = { extractStudyMaterial: off, generateQuizQuestions: off, generateFlashcards: off };

const impl = serverEnv.ai.provider === "gemini" ? gemini : serverEnv.ai.provider === "none" ? none : ollama;

export const extractStudyMaterial = impl.extractStudyMaterial;
export const generateQuizQuestions = impl.generateQuizQuestions;
export const generateFlashcards = impl.generateFlashcards;
