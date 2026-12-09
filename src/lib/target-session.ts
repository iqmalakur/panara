import type {
  ArrowEntry, SessionModeFields, SessionSetup, SetupDraft, TargetSession,
} from "../types/target-session";
import type { TargetConfig } from "../types/target";
import { classifyPoint } from "./target-geometry";
import { createTarget, isRecord, isValidTarget } from "./target-settings";
import { getSessionSetup, isValidDistance, isValidSession } from "./practice-validation";
import { getSessionId } from "./practice-session";
import {
  DEFAULT_PASS_THRESHOLD, getSessionPassThreshold, isValidPassThreshold,
} from "./scoring-settings";
import { getEndNote, hasNoteText, isValidEndNoteMap } from "./notes";

export function validCounts(value: unknown): value is SessionSetup {
  return isRecord(value) && Number.isInteger(value.endCount)
    && Number(value.endCount) >= 1 && Number(value.endCount) <= 20
    && Number.isInteger(value.arrowCount)
    && Number(value.arrowCount) >= 1 && Number(value.arrowCount) <= 12;
}

export function isValidSetupDraft(value: unknown): value is SetupDraft {
  return validCounts(value) && isRecord(value) && value.schemaVersion === 2
    && typeof value.title === "string" && isValidDistance(value.distance)
    && (value.mode === undefined || value.mode === "scoring" || value.mode === "practice")
    && validInputMethod(value.inputMethod);
}

function validInputMethod(value: unknown) {
  return value === undefined || value === "board" || value === "quick";
}

export function getScoringMaxScore(setup: SessionSetup, target: TargetConfig) {
  return Math.max(...target.rings.map((ring) => ring.score)) * setup.endCount * setup.arrowCount;
}

export function emptyEnds(setup: SessionSetup): ArrowEntry[][] {
  return Array.from({ length: setup.endCount }, (_, end) => emptyEnd(end + 1, setup.arrowCount));
}

function emptyEnd(endNumber: number, arrowCount: number): ArrowEntry[] {
  return Array.from({ length: arrowCount }, (_, arrow) => ({
    id: `${endNumber}:${arrow + 1}`, status: "empty",
  }));
}

export function createTargetSession(
  setup: SetupDraft,
  target: TargetConfig,
  passThreshold = DEFAULT_PASS_THRESHOLD,
): TargetSession {
  const { endCount, arrowCount, mode, ...metadata } = setup;
  const session = {
    ...metadata,
    sessionId: crypto.randomUUID(),
    currentEnd: 1,
    isStarted: true as const,
    targetSnapshot: structuredClone(target),
  };

  return mode === "practice"
    ? { ...session, mode, endCount: 1, ends: [emptyEnd(1, 5)] }
    : { ...session, endCount, arrowCount, passThreshold, ends: emptyEnds(setup) };
}

export function entryScore(entry: ArrowEntry) {
  return entry.status === "hit" || entry.status === "legacy" ? entry.score : 0;
}

export function entryLabel(entry: ArrowEntry) {
  if (entry.status === "empty") return "Belum dipasang";
  if (entry.status === "miss") return "Miss";
  return `Skor ${entry.score}${entry.status === "legacy" ? " · tanpa posisi" : ""}`;
}

export function scoreProjection(session: TargetSession) {
  const modeFields: SessionModeFields = session.mode === "practice"
    ? { mode: session.mode }
    : { arrowCount: session.arrowCount, passThreshold: getSessionPassThreshold(session) };

  return {
    ...modeFields,
    endCount: session.endCount,
    targetScores: session.targetSnapshot.rings.map((ring) => ring.score),
    userScores: session.ends.map((end) => end.map(entryScore)),
  };
}

export function validEntry(value: unknown, target: TargetConfig): value is ArrowEntry {
  if (!isRecord(value) || typeof value.id !== "string" || !value.id) return false;
  if (value.positionSource !== undefined && (value.positionSource !== "quick"
    || (value.status !== "hit" && value.status !== "miss"))) return false;
  if (value.status === "empty") return value.score === undefined && value.x === undefined
    && value.y === undefined && value.ringId === undefined;
  if (value.status === "legacy") return value.x === undefined && value.y === undefined
    && value.ringId === undefined && target.rings.some((ring) => ring.score === value.score);
  if (typeof value.x !== "number" || typeof value.y !== "number") return false;

  const placement = classifyPoint(target, { x: value.x, y: value.y });
  if (value.status === "miss") return placement?.status === "miss"
    && value.ringId === undefined && value.score === undefined;
  return value.status === "hit" && placement?.status === "hit"
    && placement.ringId === value.ringId && placement.score === value.score;
}

export function validEndNotes(value: unknown, endCount: number) {
  return value === undefined || (Array.isArray(value)
    && value.length <= endCount && value.every((note) => typeof note === "string"));
}

export function isValidTargetSession(value: unknown): value is TargetSession {
  if (!isRecord(value) || value.schemaVersion !== 2 || value.isStarted !== true
    || typeof value.title !== "string" || !isValidDistance(value.distance)
    || !validInputMethod(value.inputMethod)
    || !Array.isArray(value.ends) || value.ends.length === 0
    || value.endCount !== value.ends.length
    || typeof value.sessionId !== "string"
    || !/^(?:[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}|legacy-[0-9a-f]{64})$/i
      .test(value.sessionId)
    || !Number.isInteger(value.currentEnd) || Number(value.currentEnd) < 1
    || Number(value.currentEnd) > value.ends.length
    || !isValidTarget(value.targetSnapshot)) return false;

  if (!validEndNotes(value.endNotes, value.ends.length)
    || !isValidEndNoteMap(value.endNoteSections, value.ends.length)) return false;

  const { minimumPassedScore, passThreshold, targetSnapshot: target } = value;
  if (value.mode === "practice") {
    if (value.arrowCount !== undefined || minimumPassedScore !== undefined || passThreshold !== undefined) return false;
  } else if ((value.mode !== undefined && value.mode !== "scoring") || !validCounts(value)) {
    return false;
  } else if (passThreshold !== undefined && (!isValidPassThreshold(passThreshold)
    || (passThreshold.type === "points" && passThreshold.value > getScoringMaxScore(value, target)))) {
    return false;
  }
  if (minimumPassedScore !== undefined
    && !isValidPassThreshold({ type: "percentage", value: minimumPassedScore })) return false;

  const ids = new Set<string>();
  return value.ends.every((end) => Array.isArray(end) && end.length > 0
    && (value.mode === "practice" || end.length === value.arrowCount)
    && end.every((entry: unknown) => {
      if (!validEntry(entry, target) || ids.has(entry.id)) return false;
      ids.add(entry.id);
      return true;
    }));
}

export async function restoreTargetSession(value: unknown, preferences?: unknown) {
  if (isRecord(value) && Object.hasOwn(value, "schemaVersion")) {
    if (!isValidTargetSession(value)) throw new Error("Invalid target draft");
    return { session: value, converted: false };
  }

  const setup = getSessionSetup(value, preferences);
  if (!setup || !isValidSession(value, setup)) throw new Error("Invalid legacy draft");

  const sessionId = await getSessionId(value, setup);
  const targetSnapshot = createTarget([...setup.targetScores].sort((a, b) => b - a));
  targetSnapshot.name = "Target konversi sesi lama";
  const session: TargetSession = {
    schemaVersion: 2, sessionId, title: value.title ?? "", distance: value.distance ?? 8,
    endCount: setup.endCount, arrowCount: setup.arrowCount,
    currentEnd: value.currentEnd, isStarted: true, targetSnapshot,
    ends: value.userScores.map((end, e) => end.map((score, a) => score === 0
      ? { id: `${e + 1}:${a + 1}`, status: "empty" }
      : { id: `${e + 1}:${a + 1}`, status: "legacy", score })),
  };
  if (!isValidTargetSession(session)) throw new Error("Invalid converted draft");
  return { session, converted: true };
}

export function completeEnd(entries: ArrowEntry[]) {
  return entries.length > 0 && entries.every((entry) => entry.status !== "empty");
}

export function firstIncompleteEnd(ends: ArrowEntry[][], through = ends.length) {
  return ends.findIndex((entries, index) => index < through && !completeEnd(entries)) + 1;
}

export function advanceTargetSession(session: TargetSession): TargetSession | null {
  const { currentEnd, ends, endCount } = session;
  if (firstIncompleteEnd(ends, currentEnd)) return null;
  if (currentEnd < endCount) return { ...session, currentEnd: currentEnd + 1 };
  if (session.mode !== "practice") return null;

  const nextEnd = currentEnd + 1;
  const entries = emptyEnd(nextEnd, ends[currentEnd - 1].length);
  return { ...session, currentEnd: nextEnd, endCount: nextEnd, ends: [...ends, entries] };
}

export function finishEndCount(session: TargetSession) {
  const { mode, ends, endCount } = session;
  const lastEnd = ends[endCount - 1];
  return mode === "practice" && endCount > 1
    && !hasNoteText(getEndNote(session, endCount - 1))
    && lastEnd.every((entry) => entry.status === "empty")
    ? endCount - 1
    : endCount;
}
