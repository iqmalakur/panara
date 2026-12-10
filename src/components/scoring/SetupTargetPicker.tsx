import { useId, useRef, useState } from "react";
import Link from "next/link";
import { readSavedTargetPresets } from "@/lib/target-presets";
import { createTarget, TARGET_PRESETS } from "@/lib/target-settings";
import type { TargetConfig } from "@/types/target";
import { TargetBoard } from "./TargetBoard";

const builtInPresets = TARGET_PRESETS.map(({ name, scores }) => ({
  id: `builtin:${name}`,
  target: { ...createTarget(scores), name },
}));

interface SetupTargetPickerProps {
  target: TargetConfig;
  onChange: (target: TargetConfig) => void;
}

export function SetupTargetPicker({ target, onChange }: SetupTargetPickerProps) {
  const id = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [presets, setPresets] = useState(builtInPresets);
  const [message, setMessage] = useState("");
  const activeTarget = JSON.stringify(target);
  const activePreset = presets.find((preset) => JSON.stringify(preset.target) === activeTarget);

  function loadPresets() {
    try {
      const saved = readSavedTargetPresets(localStorage)
        .sort((a, b) => a.target.name.localeCompare(b.target.name, "id"))
        .map((preset) => ({ ...preset, id: `saved:${preset.id}` }));
      setPresets([...saved, ...builtInPresets]);
      setMessage("");
    } catch {
      setPresets(builtInPresets);
      setMessage("Preset tersimpan tidak dapat dibaca.");
    }
  }

  function selectTarget(next: TargetConfig) {
    try {
      onChange(next);
      dialogRef.current?.close();
    } catch {
      setMessage("Gagal menyimpan pilihan target. Silakan coba lagi.");
    }
  }

  return (
    <>
      <button
        className="setup-target-change"
        type="button"
        aria-haspopup="dialog"
        aria-controls={id}
        onClick={(event) => {
          loadPresets();
          event.currentTarget.focus({ preventScroll: true });
          dialogRef.current?.showModal();
        }}
      >Ubah target</button>

      <dialog
        ref={dialogRef}
        id={id}
        aria-labelledby={`${id}-title`}
        className="fixed inset-0 m-auto max-h-[calc(100dvh_-_2rem)] w-[calc(100%_-_2rem)]
          max-w-md flex-col gap-4 overflow-y-auto overscroll-contain rounded-2xl border border-line
          bg-surface p-4 text-ink shadow-2xl open:flex sm:p-6 backdrop:overflow-hidden
          backdrop:overscroll-contain backdrop:bg-black/55"
      >
        <header className="flex items-center justify-between gap-3">
          <h1 id={`${id}-title`} className="text-xl font-bold tracking-tight">Pilih target</h1>
          <button type="button" onClick={() => dialogRef.current?.close()}>Tutup</button>
        </header>
        {message && <p className="text-sm text-ink" role="alert">{message}</p>}
        <ul role="list" className="-m-1.5 grid min-h-0 gap-2 overflow-y-auto overscroll-contain p-1.5">
          {presets.map(({ id, target: option }) => {
            const active = id === activePreset?.id;
            const maxScore = Math.max(...option.rings.map((ring) => ring.score));

            return (
              <li key={id} className="relative">
                <button
                  className="setup-target-choice"
                  type="button"
                  aria-current={active || undefined}
                  onClick={() => selectTarget(option)}
                >
                  <span className="min-w-0 wrap-anywhere">
                    <span className="block">{option.name}</span>
                    <span className="block text-xs font-normal text-ink-muted">
                      {option.rings.length} ring · Maks. {maxScore.toLocaleString("id-ID")} per panah
                    </span>
                  </span>
                  {active && <span className="text-xs text-primary-dark">Aktif</span>}
                </button>
                <div
                  className="setup-target-thumbnail pointer-events-none absolute inset-s-3 top-1/2
                    w-11 -translate-y-1/2"
                  aria-hidden="true"
                >
                  <TargetBoard target={option} />
                </div>
              </li>
            );
          })}
        </ul>
        <Link
          href="/setting?tab=target"
          className="flex min-h-11 shrink-0 items-center justify-center rounded-[10px]
            bg-primary px-3 text-sm font-semibold text-on-primary hover:brightness-110"
          onNavigate={() => dialogRef.current?.close()}
        >Tambah preset</Link>
      </dialog>
    </>
  );
}
