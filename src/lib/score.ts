import type { Practice } from "./db";
import type { SessionModeFields } from "../types/target-session";
import { DEFAULT_MINIMUM_PASSED_SCORE } from "./scoring-settings";

export interface ScoreSummary {
  maxScore: number;
  totalScore: number;
  percentage: number;
  isPassed: boolean | null;
}

export type PracticeScores = SessionModeFields & Pick<Practice, "targetScores" | "userScores" | "endCount">;

export function getTotalArrows(practice: PracticeScores) {
  return practice.mode === "practice"
    ? practice.userScores.reduce((count, end) => count + end.length, 0)
    : practice.endCount * practice.arrowCount;
}

export function calculateScore(
  practice: PracticeScores,
  minimumPassedScore = practice.minimumPassedScore ?? DEFAULT_MINIMUM_PASSED_SCORE,
): ScoreSummary {
  const { targetScores, userScores, mode } = practice;
  const maxScore =
    targetScores && targetScores.length > 0
      ? Math.max(...targetScores) * getTotalArrows(practice)
      : 0;

  const totalScore = userScores
    ? userScores.flat().reduce((acc, score) => acc + score, 0)
    : 0;

  const ratio = maxScore > 0 ? totalScore / maxScore : 0;
  const percentage = ratio * 100;
  const isPassed = mode === "practice" ? null : ratio >= minimumPassedScore / 100;

  return {
    maxScore,
    totalScore,
    percentage,
    isPassed,
  };
}
