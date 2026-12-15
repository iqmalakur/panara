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
  storage: Pick<Storage, "getItem" | "setItem">,
  { id, target }: SavedTargetPreset,
  { updateExisting = false } = {},
) {
  const key = `${PRESET_PREFIX}${id}`;
  if (updateExisting && storage.getItem(key) === null) return false;

  storage.setItem(key, JSON.stringify(target));
  return true;
}

export function removeTargetPreset(storage: Pick<Storage, "removeItem">, id: string) {
  storage.removeItem(`${PRESET_PREFIX}${id}`);
}
