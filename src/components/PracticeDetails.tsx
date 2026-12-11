"use client";

import { useRef, type ReactNode } from "react";
import Link from "next/link";
import type { Practice } from "@/lib/db";
import { getTotalArrows } from "@/lib/score";
import { arrowScoreColor, scoreInk } from "@/lib/score-color";
import type { PassThreshold } from "@/lib/scoring-settings";
import {
  endNoteSections, getEndNote, practiceNoteSections, type NoteSections, type PracticeNoteSections,
} from "@/lib/notes";
import { useArrowModelsEnabled } from "@/lib/arrow-display-settings";
import { HistoryTargetArrows } from "@/components/history/HistoryTargetArrows";
import { ArrowIcon } from "@/components/icons/ArrowIcon";
import { NoteEditor } from "@/components/NoteEditor";
import { Result } from "@/components/scoring/Result";
import { TargetBoard } from "@/components/scoring/TargetBoard";

function NoteText({ note, sections, className }: {
  note: NoteSections;
  sections: ReadonlyArray<{ key: keyof NoteSections; label: string }>;
  className: string;
}) {
  const filled = sections.filter(({ key }) => note[key]?.trim());
  if (!filled.length) return null;

  return (
    <dl className={`grid gap-3 text-sm text-ink ${className}`}>
      {filled.map(({ key, label }) => (
        <div key={key}>
          <dt className="font-semibold text-primary">{label}</dt>
          <dd className="mt-0.5 wrap-anywhere whitespace-pre-wrap">{note[key]}</dd>
        </div>
      ))}
    </dl>
  );
}

export function PracticeNote({
  note, onSave, children,
}: {
  note: PracticeNoteSections;
  onSave?: (edits: NoteSections) => Promise<void>;
  children?: ReactNode;
}) {
  return (
    <div
      className="grid gap-2"
      role={children ? "group" : undefined}
      aria-label={children ? "Tindakan hasil latihan" : undefined}
    >
      <div className={`flex flex-wrap items-center gap-2${children ? " justify-end" : ""}`}>
        {onSave && <NoteEditor note={note} onSave={onSave} />}
        {children}
      </div>
      <NoteText
        note={note} sections={practiceNoteSections}
        className="rounded-xl border border-line bg-surface px-4 py-3"
      />
    </div>
  );
}

export function PracticeEnds({
  practice, onSaveNote,
}: {
  practice: Practice;
  onSaveNote?: (edits: NoteSections, endIndex: number) => Promise<void>;
}) {
  const surface = useRef<HTMLElement>(null);
  const arrowModelsEnabled = useArrowModelsEnabled();
  const maxArrowScore = Math.max(0, ...practice.targetScores);
  const hasTargetBoard = Boolean(practice.targetSnapshot && practice.ends);

  return (
    <section
      ref={surface}
      aria-labelledby="ends-heading"
      aria-describedby={hasTargetBoard ? "ends-target-scores" : undefined}
      className="relative flex flex-col gap-3 sm:gap-4"
      data-arrow-display={arrowModelsEnabled === false ? "dots" : undefined}
    >
      <h2 id="ends-heading" className="text-xl font-bold tracking-tight text-ink">Rincian Rambahan</h2>
      {hasTargetBoard && (
        <p id="ends-target-scores" hidden>
          Skor pada ring target adalah {practice.targetScores.join(", ")}.
        </p>
      )}
      {practice.schemaVersion !== 2 && (
        <p className="rounded-xl bg-surface-muted p-3 text-sm text-ink-muted">
          Panah yang tidak diisi dianggap meleset dan bernilai 0.
        </p>
      )}
      {practice.userScores.map((scores, endIndex) => {
        const note = getEndNote(practice, endIndex);
        return (
          <article key={endIndex} className="rounded-2xl border border-line bg-surface p-4 sm:p-5">
            <header className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="font-semibold text-ink">Rambahan {endIndex + 1}</h3>
              <div className="flex min-w-0 items-center gap-3 wrap-anywhere">
                <span className="sr-only">Skor rambahan </span>
                <span className="text-sm font-bold text-primary tabular-nums">
                  {scores.reduce((sum, score) => sum + score, 0)} / {
                    maxArrowScore * (practice.arrowCount ?? scores.length)
                  }
                </span>
                {onSaveNote && (
                  <NoteEditor
                    endNumber={endIndex + 1}
                    note={note}
                    onSave={(edits) => onSaveNote(edits, endIndex)}
                  />
                )}
              </div>
            </header>
            <NoteText note={note} sections={endNoteSections} className="mt-3" />
            {practice.targetSnapshot && practice.ends && (
              <div
                className="mx-auto mt-4 max-w-lg" data-history-end={endIndex}
                aria-label={`Posisi panah rambahan ${endIndex + 1}`}
              >
                <TargetBoard target={practice.targetSnapshot} entries={practice.ends[endIndex]} />
              </div>
            )}
            <ol role="list" className="mt-4 grid grid-cols-4 gap-1.5 min-[420px]:grid-cols-6 sm:gap-2">
              {scores.map((score, arrowIndex) => {
                const entry = practice.ends?.[endIndex]?.[arrowIndex];
                const color = arrowScoreColor(practice.targetSnapshot?.rings, entry);
                const scoreStyle = color ? { backgroundColor: color, color: scoreInk(color) } : undefined;

                return (
                  <li
                    key={arrowIndex}
                    className="flex flex-col items-center gap-1 rounded-xl bg-surface-muted px-1 py-2"
                  >
                    <span className="text-center text-xs text-ink-muted">Panah {arrowIndex + 1}</span>
                    <span
                      className="min-w-8 max-w-full rounded-md px-1.5 text-center text-sm
                        font-bold wrap-anywhere text-ink tabular-nums sm:text-base"
                      style={scoreStyle}
                    >
                      {entry?.status === "miss" ? "Miss" : score}
                    </span>
                  </li>
                );
              })}
            </ol>
          </article>
        );
      })}
      {arrowModelsEnabled && practice.targetSnapshot && practice.ends && (
        <HistoryTargetArrows surface={surface} target={practice.targetSnapshot} ends={practice.ends} />
      )}
    </section>
  );
}

export function PracticeInfo({ practice }: { practice: Practice }) {
  return (
    <div className="rounded-2xl border border-line bg-surface p-4 sm:p-5">
      <dl className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
        <div>
          <dt className="text-ink-muted">Jarak</dt>
          <dd className="mt-1 font-semibold text-ink">
            {practice.distance === undefined ? "Tidak tercatat" : `${practice.distance} m`}
          </dd>
        </div>
        <div>
          <dt className="text-ink-muted">Rambahan</dt>
          <dd className="mt-1 font-semibold text-ink">{practice.endCount}</dd>
        </div>
        {practice.mode !== "practice" && (
          <div>
            <dt className="text-ink-muted">Panah per rambahan</dt>
            <dd className="mt-1 font-semibold text-ink">{practice.arrowCount}</dd>
          </div>
        )}
        <div>
          <dt className="text-ink-muted">Total panah</dt>
          <dd className="mt-1 font-semibold text-ink">{getTotalArrows(practice)}</dd>
        </div>
        {practice.schemaVersion !== 2 && (
          <div className="col-span-full border-t border-line pt-3">
            <dt className="text-ink-muted">Pilihan skor target</dt>
            <dd className="mt-1 font-semibold text-ink">
              {practice.targetScores.join(", ") || "Tidak tercatat"}
            </dd>
          </div>
        )}
      </dl>
    </div>
  );
}

export function PracticeResult({
  practice,
  heading: Heading,
  passThreshold,
  thresholdCorrected,
  passedByCoach,
}: {
  practice: Practice;
  heading: "h1" | "h2";
  passThreshold?: PassThreshold;
  thresholdCorrected?: boolean;
  passedByCoach?: boolean;
}) {
  return (
    <section
      aria-labelledby="result-heading"
      className="rounded-2xl border border-line bg-surface p-4 sm:p-5"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <Heading id="result-heading" className="text-xl font-bold tracking-tight text-ink sm:text-2xl">
          Hasil Latihan
        </Heading>
        {practice.id !== undefined && (
          <Link
            href={`/share?id=${practice.id}`}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary-soft px-4
              text-sm font-semibold text-primary hover:underline focus-visible:outline-2"
          >
            Bagikan Hasil
            <ArrowIcon direction="up-right" className="size-4 shrink-0" />
          </Link>
        )}
      </div>
      <Result
        practice={practice} passThreshold={passThreshold} thresholdCorrected={thresholdCorrected}
        passedByCoach={passedByCoach}
      />
    </section>
  );
}
