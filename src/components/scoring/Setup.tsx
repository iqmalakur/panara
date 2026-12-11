"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowIcon } from "@/components/icons/ArrowIcon";
import { MinusIcon } from "@/components/icons/MinusIcon";
import { PlusIcon } from "@/components/icons/PlusIcon";
import type { ScoringInputMethod, SetupDraft } from "@/types/target-session";
import type { TargetConfig } from "@/types/target";
import { getPracticeTitle } from "@/lib/practice-title";
import { isValidDistance } from "@/lib/practice-validation";
import { formatPassThreshold, type PassThreshold } from "@/lib/scoring-settings";
import { getScoringMaxScore, isValidSetupDraft } from "@/lib/target-session";
import { TargetBoard } from "./TargetBoard";
import { SetupOptionPicker } from "./SetupOptionPicker";
import { SetupTargetPicker } from "./SetupTargetPicker";

export interface SetupProps {
  setup: SetupDraft;
  target: TargetConfig;
  passThreshold: PassThreshold;
  disabled: boolean;
  onEdit: (setup: SetupDraft) => void;
  onTargetChange: (target: TargetConfig) => void;
  onStart: (title: string, inputMethod: ScoringInputMethod) => void;
}

function SetupCounts({ setup, onEdit }: Pick<SetupProps, "setup" | "onEdit">) {
  return (
    <div className="setup-counts">
      {([
        { key: "endCount", label: "rambahan", heading: "Rambahan", max: 20 },
        { key: "arrowCount", label: "panah", heading: "Panah per rambahan", max: 12 },
      ] as const).map(({ key, label, heading, max }) => (
        <div key={key} className="setup-count" role="group" aria-label={heading}>
          <span>{heading}</span>
          <div className="setup-stepper">
            <button
              className="grid place-items-center"
              type="button" aria-label={`Kurangi ${label}`} disabled={setup[key] <= 1}
              onClick={() => onEdit({ ...setup, [key]: setup[key] - 1 })}
            >
              <MinusIcon className="size-5" />
            </button>
            <output aria-label={heading}>{setup[key]}</output>
            <button
              className="grid place-items-center"
              type="button" aria-label={`Tambah ${label}`} disabled={setup[key] >= max}
              onClick={() => onEdit({ ...setup, [key]: setup[key] + 1 })}
            >
              <PlusIcon className="size-5" />
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}

function ScoringSummary({ setup, passThreshold, maxScore, thresholdBlocked }:
  Pick<SetupProps, "setup" | "passThreshold"> & { maxScore: number; thresholdBlocked: boolean }) {
  return (
    <>
      <div className="setup-maximum">
        <div>
          <h3>Skor maksimal</h3>
          <p>
            {isValidDistance(setup.distance) && `${setup.distance} m · `}
            {setup.endCount} rambahan × {setup.arrowCount} panah
          </p>
          <p>Batas lulus {formatPassThreshold(passThreshold)}</p>
        </div>
        <strong>{maxScore.toLocaleString("id-ID")}</strong>
      </div>
      {thresholdBlocked && (
        <p className="text-sm" role="alert">
          Skor maksimal di bawah batas lulus. Tambah rambahan atau panah, atau ubah batas di{" "}
          <Link href="/setting" className="underline">Pengaturan</Link>.
        </p>
      )}
    </>
  );
}

export function Setup({ setup, target, passThreshold, disabled, onEdit, onTargetChange, onStart }: SetupProps) {
  const mode = setup.mode ?? "scoring";
  const [title, setTitle] = useState("");
  const [inputMethod, setInputMethod] = useState(setup.inputMethod ?? "board");
  const [distanceError, setDistanceError] = useState(false);
  const [date] = useState(() => new Date());
  const highest = Math.max(...target.rings.map((ring) => ring.score));
  const maxScore = getScoringMaxScore(setup, target);
  const thresholdBlocked = mode === "scoring" && passThreshold.type === "points"
    && passThreshold.value > maxScore;

  return (
    <form
      className="scoring-setup"
      onSubmit={(event) => {
        event.preventDefault();
        if (!disabled && !thresholdBlocked && isValidSetupDraft(setup)) onStart(title, inputMethod);
      }}
    >
      <div className="setup-layout">
        <section className="setup-target-summary" aria-label="Target aktif">
          <div className="setup-target">
            <div className="setup-target-thumbnail" aria-hidden="true">
              <TargetBoard target={target} />
            </div>
            <div>
              <h2>{target.name}</h2>
              <p>{target.rings.length} ring · Maks. {highest.toLocaleString("id-ID")} per panah</p>
              <SetupTargetPicker target={target} onChange={onTargetChange} />
            </div>
          </div>
          {mode === "scoring" && (
            <ScoringSummary
              setup={setup} passThreshold={passThreshold} maxScore={maxScore} thresholdBlocked={thresholdBlocked}
            />
          )}
          <button
            className="scoring-primary scoring-start"
            type="submit"
            disabled={disabled || thresholdBlocked}
          >
            Mulai latihan
            <ArrowIcon className="size-4.5 shrink-0" />
          </button>
        </section>

        <fieldset className="setup-fields" disabled={disabled}>
          <SetupOptionPicker
            legend="Mode"
            options={[["scoring", "Scoring"], ["practice", "Latihan"]]}
            value={mode}
            onChange={(mode) => onEdit({ ...setup, mode })}
          />

          <SetupOptionPicker
            legend="Cara input"
            options={[["board", "Papan Target"], ["quick", "Skor Cepat"]]}
            value={inputMethod}
            onChange={setInputMethod}
          />

          <div>
            <label className="scoring-field">
              Jarak (meter)
              <input
                type="number" inputMode="numeric" min={1} max={150} step={1} required
                aria-invalid={distanceError}
                aria-describedby={distanceError ? "distance-error" : undefined}
                value={Number.isFinite(setup.distance) ? setup.distance : ""}
                onInvalid={() => setDistanceError(true)}
                onChange={(event) => {
                  onEdit({ ...setup, distance: event.target.valueAsNumber });
                  setDistanceError(false);
                }}
              />
            </label>
            {distanceError && (
              <p id="distance-error" role="alert" className="scoring-error">
                Masukkan jarak berupa bilangan bulat antara 1 dan 150 meter.
              </p>
            )}
            <div className="target-presets distance-presets" role="group" aria-label="Pilihan jarak">
              {[4, 6, 8, 10, 12, 14, 16, 18, 20].map((distance) => (
                <button
                  key={distance} type="button" aria-pressed={setup.distance === distance}
                  onClick={() => { onEdit({ ...setup, distance }); setDistanceError(false); }}
                >{distance} m</button>
              ))}
            </div>
          </div>

          {mode === "scoring" && <SetupCounts setup={setup} onEdit={onEdit} />}

          <label className="scoring-field">
            Nama sesi (opsional)
            <input
              value={title}
              placeholder={getPracticeTitle({ distance: setup.distance, createdAt: date }, mode)}
              onChange={(event) => setTitle(event.target.value)}
            />
          </label>
        </fieldset>
      </div>
    </form>
  );
}
