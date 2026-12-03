"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  DEFAULT_MINIMUM_PASSED_SCORE,
  isValidMinimumPassedScore,
  readScoringPassThreshold,
  SCORING_PASS_THRESHOLD_KEY,
} from "@/lib/scoring-settings";

export function ScoringSettings() {
  const [value, setValue] = useState<number>();
  const [notice, setNotice] = useState<"saved" | "error">();
  const isValid = isValidMinimumPassedScore(value);

  useEffect(() => {
    Promise.resolve().then(() => setValue(readScoringPassThreshold()));
  }, []);

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!isValidMinimumPassedScore(value)) return;

    try {
      localStorage.setItem(SCORING_PASS_THRESHOLD_KEY, String(value));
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
            Tentukan persentase minimal dari skor maksimum untuk lulus pada sesi Scoring baru (0–100%).
          </p>
        </div>

        <div className="flex flex-wrap items-end gap-2">
          <label className="scoring-field w-32">
            Batas lulus (%)
            <input
              type="number"
              inputMode="numeric"
              min={0}
              max={100}
              step={1}
              required
              aria-describedby="scoring-threshold-help"
              aria-invalid={value !== undefined && !Number.isNaN(value) && !isValid}
              value={Number.isNaN(value) ? "" : value ?? DEFAULT_MINIMUM_PASSED_SCORE}
              disabled={value === undefined}
              onChange={(event) => {
                setValue(event.target.valueAsNumber);
                setNotice(undefined);
              }}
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
