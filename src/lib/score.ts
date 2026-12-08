import type { Practice } from "./db";
import type { SessionModeFields } from "../types/target-session";
import { getSessionPassThreshold, type PassThreshold } from "./scoring-settings";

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

export function getPassStatus(isPassed: boolean | null, passedByCoach = false) {
  if (isPassed === null) return null;
  if (isPassed) return { label: "Lulus", passed: true };
  return passedByCoach
    ? { label: "Lulus oleh pelatih", passed: true }
    : { label: "Coba lagi", passed: false };
}

export function calculateScore(
  practice: PracticeScores,
  passThreshold?: PassThreshold | number,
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
  const threshold = typeof passThreshold === "number"
    ? { type: "percentage", value: passThreshold }
    : passThreshold ?? getSessionPassThreshold(practice);
  const meetsThreshold = threshold.type === "points"
    ? totalScore >= threshold.value
    : ratio >= threshold.value / 100;

  return {
    maxScore,
    totalScore,
    percentage,
    isPassed: mode === "practice" ? null : meetsThreshold,
  };
}
