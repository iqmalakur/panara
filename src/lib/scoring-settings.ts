import { isRecord } from "./target-settings";

export const SCORING_PASS_THRESHOLD_KEY = "scoringPassThreshold";
export type PassThreshold = { type: "percentage" | "points"; value: number };

export const DEFAULT_PASS_THRESHOLD: PassThreshold = { type: "percentage", value: 50 };

export function isValidPassThreshold(value: unknown): value is PassThreshold {
  return isRecord(value) && typeof value.value === "number"
    && Number.isSafeInteger(value.value) && value.value >= 0
    && (value.type === "points" || (value.type === "percentage" && value.value <= 100));
}

export function getSessionPassThreshold(session: {
  passThreshold?: PassThreshold;
  minimumPassedScore?: number;
}): PassThreshold {
  return session.passThreshold ?? {
    type: "percentage", value: session.minimumPassedScore ?? DEFAULT_PASS_THRESHOLD.value,
  };
}

export function formatPassThreshold({ type, value }: PassThreshold) {
  return type === "points" ? `${value.toLocaleString("id-ID")} poin` : `${value}%`;
}

export function readScoringPassThreshold(): PassThreshold {
  try {
    const saved = localStorage.getItem(SCORING_PASS_THRESHOLD_KEY);
    const value: unknown = saved === null ? null : JSON.parse(saved);
    const threshold = typeof value === "number" ? { type: "percentage", value } : value;
    if (isValidPassThreshold(threshold)) return threshold;
  } catch {
    // Keep scoring available when browser storage cannot be read.
  }

  return DEFAULT_PASS_THRESHOLD;
}
