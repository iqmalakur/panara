import type { PracticeHistory } from "./db";
import { calculateScore } from "./score";
import { getSessionPassThreshold, type PassThreshold } from "./scoring-settings";

export type CoachDecisionType = "granted" | "revoked";

export interface CoachDecision {
  practiceId: number;
  revision: number;
  thresholdRevision: number;
  threshold: PassThreshold;
  type: CoachDecisionType;
  reason: string;
  createdAt: Date;
}

export interface HistoryResultRevisions {
  threshold: number;
  coach: number;
}

export function getHistoryRevisions(practice: PracticeHistory): HistoryResultRevisions {
  return {
    threshold: practice.thresholdCorrections.at(-1)?.revision ?? 0,
    coach: practice.coachDecisions.at(-1)?.revision ?? 0,
  };
}

export function sameHistoryRevisions(first: HistoryResultRevisions, second: HistoryResultRevisions) {
  return first.threshold === second.threshold && first.coach === second.coach;
}

export function getActiveCoachDecision(practice: PracticeHistory) {
  const decision = practice.coachDecisions.at(-1);
  if (decision?.type === "granted" && decision.thresholdRevision === getHistoryRevisions(practice).threshold) {
    return decision;
  }
}

export function calculateHistoryScore(practice: PracticeHistory) {
  const threshold = practice.thresholdCorrections.at(-1)?.next ?? getSessionPassThreshold(practice);
  return { ...calculateScore(practice, threshold), threshold };
}
