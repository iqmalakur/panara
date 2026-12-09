import type { TargetConfig } from "../types/target";
import type { ArrowEntry, PositionedArrow } from "../types/target-session";
import { classifyPoint } from "./target-geometry";

export const ILLUSTRATED_POSITIONS = "Posisi ilustrasi dari Skor Cepat";

const angleSteps = [0, -4, 4, -2, 2, 6, -1, 1, -3, 3, -5, 5];

export function hasIllustratedPosition(entry: ArrowEntry) {
  return "positionSource" in entry && entry.positionSource === "quick";
}

export function quickScoreArrow(
  target: TargetConfig,
  entries: readonly ArrowEntry[],
  id: string,
  ringId: string | null,
): PositionedArrow | undefined {
  const ringIndex = target.rings.findIndex((ring) => ring.id === ringId);
  if (ringId !== null && ringIndex === -1) return;

  const occupied = new Set(entries.flatMap((entry) => (
    entry.id !== id && "x" in entry ? [`${entry.x},${entry.y}`] : []
  )));
  for (let index = 0; index <= occupied.size; index++) {
    // Start on the right and use distant angles first so markers in narrow rings stay legible.
    const angle = angleSteps[index % angleSteps.length] * Math.PI / 6;
    const band = Math.floor(index / angleSteps.length);
    const radius = (ringIndex + 0.5 + 0.35 * band / (band + 1)) / target.rings.length;
    const point = ringId === null
      ? { x: 0.93 - 0.14 * index / (index + 1), y: 0.93 }
      : { x: radius * Math.cos(angle), y: radius * Math.sin(angle) };
    if (occupied.has(`${point.x},${point.y}`)) continue;

    const placement = classifyPoint(target, point);
    if (placement) return { ...placement, id, positionSource: "quick" };
  }
}
