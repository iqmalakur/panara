export const SCORING_PASS_THRESHOLD_KEY = "scoringPassThreshold";
export const DEFAULT_MINIMUM_PASSED_SCORE = 50;

export function isValidMinimumPassedScore(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= 100;
}

export function readScoringPassThreshold(): number {
  try {
    const saved = localStorage.getItem(SCORING_PASS_THRESHOLD_KEY);
    const value: unknown = saved === null ? null : JSON.parse(saved);
    if (isValidMinimumPassedScore(value)) return value;
  } catch {
    // Keep scoring available when browser storage cannot be read.
  }

  return DEFAULT_MINIMUM_PASSED_SCORE;
}
