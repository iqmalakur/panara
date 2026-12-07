import type { Practice } from "./db";
import type { SessionMode } from "../types/target-session";

export function getPracticeTitle(
  practice: Pick<Practice, "title" | "distance" | "createdAt" | "mode" | "schemaVersion">,
  // Scoring records in schema version 2 may omit the mode.
  mode: SessionMode = practice.mode ?? (practice.schemaVersion === 2 ? "scoring" : "practice"),
): string {
  if (practice.title?.trim()) return practice.title.trim();

  const distance = practice.distance === undefined
    ? "(jarak tidak tercatat)"
    : `${practice.distance} m`;
  const date = new Date(practice.createdAt).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  const label = mode === "scoring" ? "Scoring" : "Latihan";
  return `${label} ${distance} · ${date}`;
}
