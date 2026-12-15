"use client";

import { useRef, useState } from "react";
import { Alert } from "@/components/Alert";
import { PlusIcon } from "@/components/icons/PlusIcon";
import { XIcon } from "@/components/icons/XIcon";
import { TargetBoard } from "@/components/scoring/TargetBoard";
import { Select } from "@/components/Select";
import {
  createTarget, MAX_RING_SCORE, MAX_TARGET_NAME_LENGTH, TARGET_PRESETS,
} from "@/lib/target-settings";
import type { TargetRing } from "@/types/target";
import { useTargetEditor } from "./useTargetEditor";

interface RingEditorProps {
  rings: TargetRing[];
  onEdit: (id: string, patch: Partial<TargetRing>) => void;
  onRemove: (id: string) => void;
}

function RingEditor({ rings, onEdit, onRemove }: RingEditorProps) {
  return (
    <ol className="target-ring-editor">
      {rings.map((ring, index) => (
        <li key={ring.id}>
          <input
            type="color"
            aria-label={`Warna ring ${index + 1}`}
            value={ring.color}
            onChange={(event) => onEdit(ring.id, { color: event.target.value })}
          />
          <label className="scoring-field">
            Skor ring {index + 1}
            <input
              type="number" inputMode="numeric" min={1} max={MAX_RING_SCORE} step={1} required
              value={Number.isFinite(ring.score) ? ring.score : ""}
              onChange={(event) => onEdit(ring.id, { score: event.target.valueAsNumber })}
            />
          </label>
          <button
            className="grid place-items-center"
            type="button" aria-label={`Hapus ring ${index + 1}`}
            disabled={rings.length <= 1}
            onClick={() => onRemove(ring.id)}
          >
            <XIcon className="size-5" />
          </button>
        </li>
      ))}
    </ol>
  );
}

export function TargetSettings() {
  const editor = useTargetEditor();
  const { target, setTarget, setMessage } = editor;

  function updateRing(id: string, patch: Partial<TargetRing>) {
    setTarget((previous) => ({
      ...previous,
      rings: previous.rings.map((ring) => ring.id === id ? { ...ring, ...patch } : ring),
    }));
    setMessage("");
  }

  function addRing() {
    const ring = { id: crypto.randomUUID(), score: 1, color: "#e9e7df" };
    setTarget((previous) => ({ ...previous, rings: [...previous.rings, ring] }));
    setMessage("");
  }

  function removeRing(id: string) {
    setTarget((previous) => ({
      ...previous,
      rings: previous.rings.filter((ring) => ring.id !== id),
    }));
    setMessage("");
  }

  return (
    <section aria-labelledby="target-settings-heading">
      <header className="mb-4">
        <h2 className="text-lg font-bold" id="target-settings-heading">Pengaturan target</h2>
        <p className="scoring-help">Atur target untuk latihan baru atau simpan konfigurasi sebagai preset.</p>
      </header>

      <div className="target-editor-layout">
        <section className="target-preview-panel" aria-label="Pratinjau target">
          <div aria-hidden="true">
            <TargetBoard target={target} />
          </div>
          <div>
            <h3>Pratinjau target</h3>
            <p>{target.rings.length} ring</p>
          </div>
        </section>

        <div className="target-editor">
          <TargetChoices editor={editor} />
          <form onSubmit={(event) => { event.preventDefault(); editor.useForPractice(); }}>
            <div className="scoring-toolbar">
              <div>
                <h3>Ring target</h3>
                <p>Dari pusat ke luar, skor minimal 1.</p>
              </div>
              <button
                className="inline-flex items-center gap-1"
                type="button"
                disabled={target.rings.length >= 10 || !editor.loaded}
                onClick={addRing}
              >
                <PlusIcon className="size-5 shrink-0" />
                Tambah ring
              </button>
            </div>
            <RingEditor rings={target.rings} onEdit={updateRing} onRemove={removeRing} />
            <div className="scoring-actions">
              <button type="button" onClick={editor.reset} disabled={!editor.loaded}>
                Batalkan perubahan
              </button>
              <button className="scoring-primary" type="submit" disabled={!editor.canUse}>
                Pakai untuk latihan
              </button>
            </div>
          </form>
          <PresetActions editor={editor} />
          {editor.message && <p role="status" className="scoring-notice">{editor.message}</p>}
        </div>
      </div>
    </section>
  );
}

type EditorProps = { editor: ReturnType<typeof useTargetEditor> };

function TargetChoices({ editor }: EditorProps) {
  const { selected } = editor;
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [deleteState, setDeleteState] = useState<"confirm" | "error" | null>(null);
  const presets = [...editor.presets].sort(
    (left, right) => left.target.name.localeCompare(right.target.name, "id"),
  );

  return (
    <>
      <h3 ref={headingRef} tabIndex={-1}>Pilihan target</h3>
      <div className="target-presets" role="group" aria-label="Pilihan target">
        {TARGET_PRESETS.map((preset) => (
          <button
            key={preset.name}
            type="button"
            disabled={!editor.loaded}
            onClick={() => editor.loadTarget(createTarget(preset.scores))}
          >{preset.name}</button>
        ))}
      </div>
      {presets.length > 0 && (
        <div className="target-saved-presets flex items-end gap-2">
          <label className="scoring-field flex-1">
            Preset tersimpan
            <Select
              value={selected?.id ?? ""}
              onChange={(event) => editor.selectPreset(event.target.value)}
            >
              <option value="" disabled>Pilih preset</option>
              {presets.map(({ id, target }) => (
                <option key={id} value={id}>{target.name}</option>
              ))}
            </Select>
          </label>
          {selected && (
            <button
              className="shrink-0 text-red-700 dark:text-red-300"
              type="button"
              aria-haspopup="dialog"
              onClick={(event) => {
                event.currentTarget.focus({ preventScroll: true });
                setDeleteState("confirm");
              }}
            >
              Hapus preset
            </button>
          )}
        </div>
      )}
      <Alert
        show={Boolean(selected && deleteState)}
        type="danger"
        title="Hapus preset target?"
        message={deleteState === "error"
          ? "Preset belum berhasil dihapus. Silakan coba lagi."
          : selected && `Preset “${selected.target.name}” akan dihapus dari daftar pilihan target.`}
        confirmText={deleteState === "error" ? "Coba lagi" : "Ya, hapus"}
        fallbackFocusRef={headingRef}
        onCancel={() => setDeleteState(null)}
        onConfirm={() => setDeleteState(editor.deletePreset() ? null : "error")}
      />
    </>
  );
}

function PresetActions({ editor }: EditorProps) {
  const { selected, canSavePreset } = editor;

  return (
    <div className="target-preset-actions">
      <label className="scoring-field">
        Nama preset
        <input
          type="text"
          value={editor.presetName}
          maxLength={MAX_TARGET_NAME_LENGTH}
          disabled={!editor.loaded}
          onChange={(event) => {
            editor.setPresetName(event.target.value);
            editor.setMessage("");
          }}
        />
      </label>
      <div className="scoring-actions">
        {selected && (
          <button type="button" disabled={!canSavePreset} onClick={() => editor.savePreset(selected.id)}>
            Perbarui preset
          </button>
        )}
        <button type="button" disabled={!canSavePreset} onClick={() => editor.savePreset()}>
          Simpan sebagai preset baru
        </button>
      </div>
    </div>
  );
}
