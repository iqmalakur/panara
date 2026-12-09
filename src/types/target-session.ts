import type { TargetConfig, TargetPoint } from "./target";
import type { EndNoteFields } from "../lib/notes";
import type { PassThreshold } from "../lib/scoring-settings";

export type PositionedArrow = TargetPoint & { id: string; positionSource?: "quick" } & (
  | { status: "hit"; ringId: string; score: number }
  | { status: "miss" }
);

export type ArrowEntry =
  | { id: string; status: "empty" }
  | PositionedArrow
  | { id: string; status: "legacy"; score: number };

export interface SessionSetup {
  endCount: number;
  arrowCount: number;
}

export interface SetupDraft extends SessionSetup {
  schemaVersion: 2;
  title: string;
  distance: number;
  mode?: SessionMode;
  inputMethod?: ScoringInputMethod;
}

export type SessionMode = "scoring" | "practice";
export type ScoringInputMethod = "board" | "quick";

export type SessionModeFields =
  | { mode?: "scoring"; arrowCount: number; passThreshold?: PassThreshold; minimumPassedScore?: number }
  | { mode: "practice"; arrowCount?: never; passThreshold?: never; minimumPassedScore?: never };

export type TargetSession = Omit<SetupDraft, "arrowCount" | "mode"> & SessionModeFields & EndNoteFields & {
  sessionId: string;
  currentEnd: number;
  isStarted: true;
  targetSnapshot: TargetConfig;
  ends: ArrowEntry[][];
};
