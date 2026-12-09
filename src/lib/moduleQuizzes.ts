import { z } from "zod";
import introModuleV2Raw from "@/data/quizzes/intro-module-v2-quiz-bank-15q.json";
import consultingBiblePart1Raw from "@/data/quizzes/consulting-bible-part1-quiz-bank-30q.json";

export interface RawQuizQuestion {
  id: string;
  pillar: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface ModuleQuizBank {
  quizId: string;
  quizTitle: string;
  module: string;
  questionsPerAttempt: number;
  totalPoolSize: number;
  masteryThresholdPercent: number;
  randomizeQuestionOrder: boolean;
  randomizeOptionOrder: boolean;
  showImmediateExplanationBeforeNext: boolean;
  questions: RawQuizQuestion[];
}

export interface PreparedQuizOption {
  label: "A" | "B" | "C" | "D";
  text: string;
  originalIndex: number;
}

export interface PreparedQuizQuestion {
  id: string;
  pillar: string;
  question: string;
  options: PreparedQuizOption[];
  correctOptionIndex: number;
  explanation: string;
}

export const MODULE_QUIZ_BANKS: ModuleQuizBank[] = [
  introModuleV2Raw as ModuleQuizBank,
  consultingBiblePart1Raw as ModuleQuizBank,
];

export const QUIZZES_GATE_COPY =
  "This page checks the retention of material on specific modules for existing students.";

export const QUIZZES_EMAIL_CONSISTENCY_NOTE =
  "Please use the same email address on every quiz so your overall scores can be tabulated.";

export const QUIZ_SCORE_WEBHOOK_URL =
  "https://n8n.srv1182241.hstgr.cloud/webhook/student-quiz-score";

// SHA-256 digest of normalized passphrase so plaintext is not embedded in bundle source.
const QUIZZES_PASSPHRASE_SHA256 =
  "689f48517ed51b6bea8c728d4c59ca9db5fa04e23702240aee24785b5bacd38c";

export async function matchesQuizzesPassphrase(input: string): Promise<boolean> {
  const normalized = input.trim().toLowerCase().replace(/\s+/g, " ");
  if (!normalized) return false;
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(normalized),
  );
  const hex = Array.from(new Uint8Array(digest), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
  return hex === QUIZZES_PASSPHRASE_SHA256;
}

export const studentQuizIdentitySchema = z
  .object({
    firstName: z
      .string()
      .trim()
      .min(1, "First name is required")
      .max(100, "Must be 100 characters or fewer"),
    lastName: z
      .string()
      .trim()
      .min(1, "Last name is required")
      .max(100, "Must be 100 characters or fewer"),
    email: z
      .string()
      .trim()
      .email("Enter a valid email address")
      .max(255, "Must be 255 characters or fewer"),
    confirmEmail: z
      .string()
      .trim()
      .email("Confirm your email address")
      .max(255, "Must be 255 characters or fewer"),
  })
  .refine((data) => data.email.toLowerCase() === data.confirmEmail.toLowerCase(), {
    message: "Email addresses do not match",
    path: ["confirmEmail"],
  });

export type StudentQuizIdentity = z.infer<typeof studentQuizIdentitySchema>;

function shuffleInPlace<T>(items: T[], rng: () => number = Math.random): T[] {
  for (let i = items.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = items[i];
    items[i] = items[j];
    items[j] = tmp;
  }
  return items;
}

const OPTION_LABELS: Array<"A" | "B" | "C" | "D"> = ["A", "B", "C", "D"];

export function drawShuffledQuizAttempt(
  bank: ModuleQuizBank,
  rng: () => number = Math.random,
): PreparedQuizQuestion[] {
  const poolCopy = [...bank.questions];
  if (bank.randomizeQuestionOrder) {
    shuffleInPlace(poolCopy, rng);
  }
  const drawCount = Math.min(bank.questionsPerAttempt, poolCopy.length);
  const selected = poolCopy.slice(0, drawCount);

  return selected.map((q) => {
    const indexedOptions = q.options.map((text, idx) => ({
      text,
      originalIndex: idx,
    }));
    if (bank.randomizeOptionOrder) {
      shuffleInPlace(indexedOptions, rng);
    }
    const correctOptionIndex = indexedOptions.findIndex(
      (opt) => opt.originalIndex === q.correctIndex,
    );
    return {
      id: q.id,
      pillar: q.pillar,
      question: q.question,
      options: indexedOptions.map((opt, pos) => ({
        label: OPTION_LABELS[pos] ?? "A",
        text: opt.text,
        originalIndex: opt.originalIndex,
      })),
      correctOptionIndex: correctOptionIndex >= 0 ? correctOptionIndex : 0,
      explanation: q.explanation,
    };
  });
}

export interface ComputedQuizScore {
  correctCount: number;
  totalQuestions: number;
  scorePercent: number;
  passed: boolean;
  requiredCorrectCount: number;
}

export function computeModuleQuizScore(
  questions: PreparedQuizQuestion[],
  lockedAnswers: Record<string, number>,
  masteryThresholdPercent = 90,
): ComputedQuizScore {
  const totalQuestions = questions.length;
  const correctCount = questions.reduce((acc, q) => {
    const chosen = lockedAnswers[q.id];
    return chosen === q.correctOptionIndex ? acc + 1 : acc;
  }, 0);
  const scorePercent =
    totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0;
  const requiredCorrectCount = Math.ceil(
    (masteryThresholdPercent / 100) * totalQuestions,
  );
  const passed = scorePercent >= masteryThresholdPercent;
  return {
    correctCount,
    totalQuestions,
    scorePercent,
    passed,
    requiredCorrectCount,
  };
}

export function buildBelowMasteryCopy(
  scorePercent: number,
  correctCount: number,
  totalQuestions: number,
): string {
  return `Congratulations your score is ${scorePercent}% (${correctCount}/${totalQuestions}). However we are going for mastery here and you're not quite at 90% yet. Please go ahead and review your notes and rewatch the module. This module is very very important until you score 90% once again.`;
}

export interface SplitExplanation {
  whyRight: string;
  whyWrong: string | null;
}

export function splitExplanationParts(explanation: string): SplitExplanation {
  const wrongMarker = "WHY WRONG OPTIONS FAIL:";
  const rightMarker = "WHY RIGHT IS RIGHT:";
  const wrongIdx = explanation.indexOf(wrongMarker);
  if (wrongIdx === -1) {
    return {
      whyRight: explanation.replace(rightMarker, "").trim(),
      whyWrong: null,
    };
  }
  const rightPart = explanation
    .slice(0, wrongIdx)
    .replace(rightMarker, "")
    .trim();
  const wrongPart = explanation
    .slice(wrongIdx + wrongMarker.length)
    .trim();
  return {
    whyRight: rightPart,
    whyWrong: wrongPart || null,
  };
}

export interface QuizScoreSubmissionPayload {
  firstName: string;
  lastName: string;
  email: string;
  quizId: string;
  quizTitle: string;
  correctCount: number;
  totalQuestions: number;
  scorePercent: number;
  passed: boolean;
}

export interface QuizScoreSubmissionResponse {
  ok: boolean;
  attemptNumber?: number;
  rawScore?: string;
  scorePercent?: number;
  passed?: boolean;
  timestampEt?: string;
}

export async function submitStudentQuizScore(
  payload: QuizScoreSubmissionPayload,
): Promise<QuizScoreSubmissionResponse> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 15000);
  try {
    const res = await fetch(QUIZ_SCORE_WEBHOOK_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...payload,
        firstName: payload.firstName.trim(),
        lastName: payload.lastName.trim(),
        email: payload.email.trim().toLowerCase(),
      }),
      signal: controller.signal,
    });
    if (!res.ok) {
      return { ok: false };
    }
    const data = (await res.json().catch(() => ({ ok: true }))) as QuizScoreSubmissionResponse;
    return { ...data, ok: Boolean(data.ok ?? true) };
  } catch {
    return { ok: false };
  } finally {
    window.clearTimeout(timer);
  }
}
