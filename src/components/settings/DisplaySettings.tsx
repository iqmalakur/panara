"use client";

import Link from "next/link";
import { useState } from "react";
import { setArrowModelsEnabled, useArrowModelsEnabled } from "@/lib/arrow-display-settings";

export function DisplaySettings() {
  const enabled = useArrowModelsEnabled();
  const [saveFailed, setSaveFailed] = useState(false);

  function changeArrowModels(checked: boolean) {
    try {
      setArrowModelsEnabled(checked);
      setSaveFailed(false);
    } catch {
      setSaveFailed(true);
    }
  }

  return (
    <section
      aria-labelledby="display-settings-heading"
      className="rounded-2xl border border-line bg-surface p-4 sm:p-5"
    >
      <h2 className="text-lg font-bold" id="display-settings-heading">Tampilan</h2>
      <label className="mt-3 flex min-h-11 cursor-pointer items-center justify-between gap-4">
        <span>
          <span className="block text-sm font-semibold" id="arrow-models-label">Model panah 3D</span>
          <span className="mt-1 block text-sm text-ink-muted" id="arrow-models-help">
            Saat dimatikan, posisi panah ditampilkan dengan penanda titik.
          </span>
        </span>
        <input
          className="peer sr-only"
          type="checkbox"
          role="switch"
          aria-labelledby="arrow-models-label"
          aria-describedby="arrow-models-help"
          disabled={enabled === undefined}
          checked={enabled ?? true}
          onChange={(event) => changeArrowModels(event.target.checked)}
        />
        <span
          aria-hidden="true"
          className="relative h-6 w-11 shrink-0 rounded-full border border-ink-muted bg-surface-muted
            before:absolute before:top-0.5 before:left-0.5 before:size-[18px] before:rounded-full
            before:bg-ink-muted before:transition-transform before:content-['']
            peer-checked:border-primary peer-checked:bg-primary peer-checked:before:translate-x-5
            peer-checked:before:bg-on-primary peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4
            peer-focus-visible:outline-primary peer-disabled:opacity-50"
        />
      </label>
      <Link
        className="mt-2 inline-flex min-h-11 items-center rounded-lg px-2 text-sm font-bold text-primary"
        href="/arrow-editor"
        prefetch={false}
      >
        Edit Panah
      </Link>
      {saveFailed && (
        <p role="alert" className="scoring-error">Gagal menyimpan pengaturan model panah. Coba lagi.</p>
      )}
    </section>
  );
}
