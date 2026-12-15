import { useEffect, useState } from "react";
import {
  readSavedTargetPresets,
  removeTargetPreset,
  writeTargetPreset,
  type SavedTargetPreset,
} from "@/lib/target-presets";
import {
  createTarget,
  isValidTarget,
  readTargetSettings,
  writeTargetSettings,
} from "@/lib/target-settings";
import type { TargetConfig } from "@/types/target";

export function useTargetEditor() {
  const [target, setTarget] = useState(createTarget);
  const [activeTarget, setActiveTarget] = useState(target);
  const [presets, setPresets] = useState<SavedTargetPreset[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [presetName, setPresetName] = useState("");
  const [message, setMessage] = useState("");
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    Promise.resolve().then(() => {
      try {
        const stored = readTargetSettings(localStorage);
        setTarget(stored);
        setActiveTarget(stored);
      } catch {
        setMessage("Target tersimpan tidak dapat dibaca. Periksa lalu simpan ulang jika diperlukan.");
      }

      try {
        setPresets(readSavedTargetPresets(localStorage));
      } catch {
        setMessage((current) => current || "Preset tersimpan tidak dapat dibaca.");
      }
      setLoaded(true);
    });
  }, []);

  const selected = presets.find(({ id }) => id === selectedId);
  const canUse = loaded && isValidTarget(target);
  const canSavePreset = canUse && presetName.trim().length > 0;

  function loadTarget(next: TargetConfig, presetId = "") {
    setTarget(next);
    setSelectedId(presetId);
    setPresetName(presetId ? next.name : "");
    setMessage("");
  }

  function selectPreset(id: string) {
    const preset = presets.find((entry) => entry.id === id);
    if (preset) loadTarget(preset.target, preset.id);
  }

  function reset() {
    loadTarget(selected?.target ?? activeTarget, selected?.id);
  }

  function useForPractice() {
    if (!canUse) return;

    try {
      writeTargetSettings(localStorage, target);
      setActiveTarget(target);
      setMessage("Target berhasil disimpan untuk latihan baru.");
    } catch {
      setMessage("Gagal menyimpan target. Perubahan masih tersedia di halaman ini. Silakan coba lagi.");
    }
  }

  function clearDeletedPreset(id: string) {
    setPresets((current) => current.filter((entry) => entry.id !== id));
    setSelectedId("");
  }

  function savePreset(id?: string) {
    const namedTarget = { ...target, name: presetName.trim() };
    if (!canSavePreset || !isValidTarget(namedTarget)) return;

    try {
      const preset = { id: id ?? crypto.randomUUID(), target: namedTarget };
      if (!writeTargetPreset(localStorage, preset, { updateExisting: id !== undefined })) {
        clearDeletedPreset(preset.id);
        setMessage("Preset sudah dihapus. Kamu bisa menyimpan perubahan sebagai preset baru.");
        return;
      }

      setPresets((current) => [...current.filter((entry) => entry.id !== preset.id), preset]);
      loadTarget(preset.target, preset.id);
      setMessage(id ? "Preset berhasil diperbarui." : "Preset baru berhasil disimpan.");
    } catch {
      setMessage("Gagal menyimpan preset. Perubahan masih tersedia di halaman ini. Silakan coba lagi.");
    }
  }

  function deletePreset() {
    if (!selected) return false;

    try {
      removeTargetPreset(localStorage, selected.id);
    } catch {
      return false;
    }

    clearDeletedPreset(selected.id);
    setMessage("Preset berhasil dihapus.");
    return true;
  }

  return {
    target, setTarget, presets, selected, presetName, setPresetName, message,
    setMessage, loaded, canUse, canSavePreset, loadTarget, selectPreset,
    reset, useForPractice, savePreset, deletePreset,
  };
}
