import type { Practice } from "./db";
import type { SessionArrowCount } from "../types/target-session";

export interface ScoreSummary {
  maxScore: number;
  totalScore: number;
  percentage: number;
  isPassed: boolean | null;
}

export type PracticeScores = SessionArrowCount & Pick<Practice, "targetScores" | "userScores" | "endCount">;

export function getTotalArrows(practice: PracticeScores) {
  return practice.mode === "practice"
    ? practice.userScores.reduce((count, end) => count + end.length, 0)
    : practice.endCount * practice.arrowCount;
}

export function calculateScore(
  practice: PracticeScores,
  minimumPassedScore: number = 50,
): ScoreSummary {
  const { targetScores, userScores, mode } = practice;
  const maxScore =
    targetScores && targetScores.length > 0
      ? Math.max(...targetScores) * getTotalArrows(practice)
      : 0;

  const totalScore = userScores
    ? userScores.flat().reduce((acc, score) => acc + score, 0)
    : 0;

  const percentage = maxScore > 0 ? (totalScore / maxScore) * 100 : 0;
  const isPassed = mode === "practice" ? null : percentage >= minimumPassedScore;

  return {
    maxScore,
    totalScore,
    percentage,
    isPassed,
  };
}
