"use client";

import Link from "next/link";
import { TargetBoard } from "@/components/scoring/TargetBoard";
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
            type="button" aria-label={`Hapus ring ${index + 1}`}
            disabled={rings.length <= 1}
            onClick={() => onRemove(ring.id)}
          >×</button>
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
    <main className="target-settings-page">
      <header className="scoring-page-heading">
        <h1>Pengaturan target</h1>
        <p>Atur target untuk latihan baru. Simpan sebagai preset jika ingin memilihnya lagi nanti.</p>
      </header>

      <div className="target-editor-layout">
        <section className="target-preview-panel" aria-label="Pratinjau target">
          <div aria-hidden="true">
            <TargetBoard target={target} />
          </div>
          <div>
            <h2>Pratinjau target</h2>
            <p>{target.rings.length} ring</p>
          </div>
        </section>

        <div className="target-editor">
          <TargetChoices editor={editor} />
          <form onSubmit={(event) => { event.preventDefault(); editor.useForPractice(); }}>
            <div className="scoring-toolbar">
              <div>
                <h2>Ring target</h2>
                <p>Dari pusat ke luar, skor minimal 1.</p>
              </div>
              <button
                type="button"
                disabled={target.rings.length >= 10 || !editor.loaded}
                onClick={addRing}
              ><span aria-hidden="true">+ </span>Tambah ring</button>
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
          <Link className="scoring-text-link" href="/">← Kembali ke latihan</Link>
        </div>
      </div>
      <div className="flex flex-wrap gap-x-4">
        <Link className="scoring-text-link" href="/arrow-preview">
          Lihat model panah bambu petung →
        </Link>
        <Link className="scoring-text-link" href="/landing">
          Tentang Panara
        </Link>
      </div>
    </main>
  );
}

type EditorProps = { editor: ReturnType<typeof useTargetEditor> };

function TargetChoices({ editor }: EditorProps) {
  const presets = [...editor.presets].sort((left, right) => left.target.name.localeCompare(right.target.name, "id"));

  return (
    <>
      <h2>Pilihan target</h2>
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
        <label className="scoring-field target-saved-presets">
          Preset tersimpan
          <span className="target-preset-select">
            <select
              value={editor.selected?.id ?? ""}
              onChange={(event) => editor.selectPreset(event.target.value)}
            >
              <option value="" disabled>Pilih preset</option>
              {presets.map(({ id, target }) => <option key={id} value={id}>{target.name}</option>)}
            </select>
          </span>
        </label>
      )}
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
