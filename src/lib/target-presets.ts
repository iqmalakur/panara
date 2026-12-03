import type { TargetConfig } from "../types/target";
import { isValidTarget } from "./target-settings";

const PRESET_PREFIX = "targetPreset:";

export interface SavedTargetPreset {
  id: string;
  target: TargetConfig;
}

export function readSavedTargetPresets(
  storage: Pick<Storage, "getItem" | "key" | "length">,
): SavedTargetPreset[] {
  const presets: SavedTargetPreset[] = [];

  for (let index = 0; index < storage.length; index += 1) {
    const key = storage.key(index);
    if (!key?.startsWith(PRESET_PREFIX)) continue;

    const id = key.slice(PRESET_PREFIX.length);
    const raw = storage.getItem(key);
    if (!id || raw === null) continue;

    try {
      const target: unknown = JSON.parse(raw);
      if (isValidTarget(target) && target.name.trim()) presets.push({ id, target });
    } catch {
      // Keep the stored value and continue loading the other presets.
    }
  }

  return presets;
}

export function writeTargetPreset(
  storage: Pick<Storage, "setItem">,
  { id, target }: SavedTargetPreset,
) {
  storage.setItem(`${PRESET_PREFIX}${id}`, JSON.stringify(target));
}
