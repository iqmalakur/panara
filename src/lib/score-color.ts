import type { TargetRing } from "../types/target";
import type { ArrowEntry } from "../types/target-session";

export function arrowScoreColor(rings: TargetRing[] | undefined, entry: ArrowEntry | undefined) {
  if (!rings) return;
  if (entry?.status === "hit") {
    return rings.find((ring) => ring.id === entry.ringId)?.color;
  }
  if (entry?.status === "legacy") {
    const colors = new Set(rings
      .filter((ring) => ring.score === entry.score)
      .map((ring) => ring.color.toLowerCase()));
    const [color] = colors;

    if (colors.size === 1) return color;
  }
}

export function scoreInk(color: string) {
  const channels = [1, 3, 5].map((offset) => {
    const channel = Number.parseInt(color.slice(offset, offset + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  const luminance = channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
  return luminance > 0.179 ? "#000" : "#fff";
}
