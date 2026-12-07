"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  DEFAULT_PASS_THRESHOLD,
  isValidPassThreshold,
  readScoringPassThreshold,
  SCORING_PASS_THRESHOLD_KEY,
} from "@/lib/scoring-settings";
import type { PassThreshold } from "@/lib/scoring-settings";

export function ScoringSettings() {
  const [threshold, setThreshold] = useState<PassThreshold>();
  const [notice, setNotice] = useState<"saved" | "error">();
  const { type, value } = threshold ?? DEFAULT_PASS_THRESHOLD;
  const isValid = isValidPassThreshold(threshold);

  useEffect(() => {
    Promise.resolve().then(() => setThreshold(readScoringPassThreshold()));
  }, []);

  function edit(next: PassThreshold) {
    setThreshold(next);
    setNotice(undefined);
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!isValidPassThreshold(threshold)) return;

    try {
      localStorage.setItem(SCORING_PASS_THRESHOLD_KEY, JSON.stringify(threshold));
      setNotice("saved");
    } catch {
      setNotice("error");
    }
  }

  return (
    <section
      aria-labelledby="scoring-settings-heading"
      className="rounded-2xl border border-line bg-surface p-4 sm:p-5"
    >
      <form className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:gap-5" onSubmit={save}>
        <div>
          <h2 className="text-lg font-bold" id="scoring-settings-heading">Scoring</h2>
          <p className="scoring-help" id="scoring-threshold-help">
            Tentukan batas lulus untuk sesi Scoring baru.
          </p>
        </div>

        <div className="flex flex-wrap items-end gap-2">
          <label className="scoring-field">
            Jenis batas lulus
            <span className="scoring-select">
              <select
                value={type}
                disabled={threshold === undefined}
                onChange={(event) => edit({
                  type: event.target.value === "points" ? "points" : "percentage", value,
                })}
              >
                <option value="percentage">Persentase</option>
                <option value="points">Poin tetap</option>
              </select>
            </span>
          </label>
          <label className="scoring-field w-36">
            {type === "points" ? "Batas lulus (poin)" : "Batas lulus (%)"}
            <input
              type="number"
              inputMode="numeric"
              min={0}
              max={type === "points" ? Number.MAX_SAFE_INTEGER : 100}
              step={1}
              required
              aria-describedby="scoring-threshold-help"
              aria-invalid={threshold !== undefined && !Number.isNaN(value) && !isValid}
              value={Number.isNaN(value) ? "" : value}
              disabled={threshold === undefined}
              onChange={(event) => edit({ type, value: event.target.valueAsNumber })}
            />
          </label>
          <button className="scoring-primary" type="submit" disabled={!isValid}>Simpan</button>
        </div>
      </form>

      {notice === "saved" && <p role="status" className="scoring-help">Batas lulus berhasil disimpan.</p>}
      {notice === "error" && <p role="alert" className="scoring-error">Gagal menyimpan batas lulus. Coba lagi.</p>}
    </section>
  );
}
