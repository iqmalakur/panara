import { useId, useRef, useState, type FormEvent } from "react";
import { ArrowIcon } from "@/components/icons/ArrowIcon";
import { Select } from "@/components/Select";
import { db, HistoryResultConflict, type PracticeHistory } from "@/lib/db";
import {
  getActiveCoachDecision, getHistoryRevisions, sameHistoryRevisions, type HistoryResultRevisions,
} from "@/lib/history-result";
import { calculateScore, getPassStatus } from "@/lib/score";
import {
  formatPassThreshold, getSessionPassThreshold, isValidPassThreshold, samePassThreshold,
  type PassThreshold, type ThresholdCorrection,
} from "@/lib/scoring-settings";
import { PracticeDate } from "./PracticeDate";
import { HistoryResultFormActions } from "./HistoryResultFormActions";

const resultChangedMessage = "Hasil sesi sudah berubah. Buka kembali formulir untuk meninjau hasil terbaru.";

function focusThresholdType(select: HTMLSelectElement | null) {
  select?.focus();
}

function CorrectionHistory({ corrections }: { corrections: ThresholdCorrection[] }) {
  return (
    <ol className="mt-1 divide-y divide-line text-sm">
      {[...corrections].reverse().map(({ revision, previous, next, createdAt, reason }) => (
        <li key={revision} className="grid gap-1 py-2.5">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <p className="font-semibold tabular-nums">
              {formatPassThreshold(previous)}{" "}
              <ArrowIcon className="inline-block size-[1em] align-middle" />
              <span className="sr-only"> menjadi</span> {formatPassThreshold(next)}
            </p>
            <span className="text-xs text-ink-muted"><PracticeDate date={createdAt} /></span>
          </div>
          <p className="wrap-anywhere whitespace-pre-wrap text-ink-muted">{reason}</p>
        </li>
      ))}
    </ol>
  );
}

function CorrectionPreview({ practice, previous, next }: {
  practice: PracticeHistory;
  previous: PassThreshold;
  next: PassThreshold;
}) {
  const before = calculateScore(practice, previous);
  const after = calculateScore(practice, next);
  const coachDecision = getActiveCoachDecision(practice);
  const currentStatus = getPassStatus(before.isPassed, Boolean(coachDecision))?.label;
  const nextStatus = getPassStatus(after.isPassed)?.label;

  return (
    <div className="grid gap-1 rounded-xl bg-surface-muted px-3 py-2.5 text-sm">
      <p className="font-semibold">Pratinjau hasil</p>
      <p className="text-ink-muted">
        Batas lulus {formatPassThreshold(previous)} menjadi {formatPassThreshold(next)}
      </p>
      <p className="text-ink-muted">
        {currentStatus === nextStatus ? `Status tetap ${currentStatus}` : `${currentStatus} menjadi ${nextStatus}`}
        {` · Skor ${before.totalScore} / ${before.maxScore}`}
      </p>
      {coachDecision && (
        <p className="mt-1 font-medium text-ink">
          Koreksi ini akan menonaktifkan kelulusan oleh pelatih.
          {" "}Status sesi akan dihitung ulang dengan batas baru.
        </p>
      )}
    </div>
  );
}

function CorrectionEditor({ id, practice, threshold, revisions, onClose }: {
  id: string;
  practice: PracticeHistory;
  threshold: PassThreshold;
  revisions: HistoryResultRevisions;
  onClose: (saved: boolean) => void;
}) {
  const [original] = useState({ threshold, revisions });
  const [next, setNext] = useState(threshold);
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const savePending = useRef(false);
  const { maxScore } = calculateScore(practice);
  const maxValue = next.type === "points" ? maxScore : 100;
  const valid = isValidPassThreshold(next, maxScore);
  const changed = valid && !samePassThreshold(next, original.threshold);
  const stale = !sameHistoryRevisions(original.revisions, revisions);
  const staleMessage = original.revisions.threshold !== revisions.threshold
    ? "Batas lulus sudah berubah. Buka kembali formulir untuk melihat batas terbaru."
    : resultChangedMessage;

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!changed || !reason.trim() || stale || savePending.current) return;

    savePending.current = true;
    setSaving(true);
    setError("");

    try {
      await db.addThresholdCorrection(Number(practice.id), next, reason, original.revisions);
      onClose(true);
    } catch (error) {
      setError(error instanceof HistoryResultConflict
        ? resultChangedMessage
        : "Koreksi belum tersimpan. Coba simpan lagi.");
    } finally {
      savePending.current = false;
      setSaving(false);
    }
  }

  return (
    <form id={id} aria-label="Koreksi batas lulus" aria-busy={saving} onSubmit={save}
      className="grid gap-4 border-t border-line pt-4"
    >
      <fieldset disabled={saving || stale} className="grid min-w-0 gap-3">
        <div className="grid gap-3 sm:grid-cols-2 sm:items-start">
          <label className="scoring-field">
            Jenis batas lulus
            <Select
              ref={focusThresholdType}
              value={next.type}
              onChange={(event) => {
                const type = event.target.value === "points" ? "points" : "percentage";
                setNext({ type, value: Number.NaN });
              }}
            >
              <option value="percentage">Persentase</option>
              <option value="points">Poin tetap</option>
            </Select>
          </label>
          <div className="scoring-field">
            <label htmlFor={`${id}-value`}>
              {next.type === "points" ? "Batas lulus (poin)" : "Batas lulus (%)"}
              {" "}<span aria-hidden="true" className="text-accent-dark">*</span>
            </label>
            <input
              id={`${id}-value`}
              type="number" inputMode="numeric" min={0} max={maxValue} step={1} required
              aria-describedby={`${id}-value-help`}
              aria-invalid={!Number.isNaN(next.value) && !valid}
              value={Number.isNaN(next.value) ? "" : next.value}
              onChange={(event) => setNext({ ...next, value: event.target.valueAsNumber })}
            />
            <span id={`${id}-value-help`} className="font-normal text-ink-muted">
              Masukkan bilangan bulat dari 0 hingga {maxValue.toLocaleString("id-ID")}.
            </span>
          </div>
        </div>
        <label className="scoring-field">
          <span>Alasan koreksi <span aria-hidden="true" className="text-accent-dark">*</span></span>
          <textarea rows={2} required value={reason} onChange={(event) => setReason(event.target.value)} />
        </label>
      </fieldset>
      {changed && !stale && <CorrectionPreview practice={practice} previous={original.threshold} next={next} />}
      {(stale || error) && (
        <p role="alert" className="scoring-error">
          {stale ? staleMessage : error}
        </p>
      )}
      <HistoryResultFormActions
        saving={saving} canSave={!stale && changed && Boolean(reason.trim())}
        submitLabel="Simpan koreksi" onCancel={() => onClose(false)}
      />
    </form>
  );
}

export function HistoryThreshold({ practice, disabled, onEditingChange }: {
  practice: PracticeHistory;
  disabled: boolean;
  onEditingChange: (editing: boolean) => void;
}) {
  const id = useId();
  const editTrigger = useRef<HTMLButtonElement>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [saved, setSaved] = useState(false);
  const { thresholdCorrections } = practice;
  const first = thresholdCorrections[0];
  const latest = thresholdCorrections.at(-1);
  const threshold = latest?.next ?? getSessionPassThreshold(practice);

  function openEditor() {
    if (disabled || editorOpen) return;
    setSaved(false);
    setEditorOpen(true);
    onEditingChange(true);
  }

  function closeEditor(didSave: boolean) {
    setEditorOpen(false);
    setSaved(didSave);
    onEditingChange(false);
    editTrigger.current?.focus();
  }

  return (
    <section aria-labelledby={`${id}-heading`} className="rounded-2xl border border-line bg-surface p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <div>
          <h2 id={`${id}-heading`} className="text-sm font-semibold">Batas lulus</h2>
          <p className="mt-0.5 text-sm text-ink-muted tabular-nums">{formatPassThreshold(threshold)}</p>
        </div>
        <button
          type="button" ref={editTrigger} aria-expanded={editorOpen} aria-controls={`${id}-editor`}
          aria-disabled={editorOpen || disabled} onClick={openEditor}
          className="inline-flex min-h-11 cursor-pointer items-center rounded-sm text-sm font-semibold
            text-primary-dark underline decoration-current/50 underline-offset-4 hover:decoration-current
            focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary dark:text-primary
            aria-disabled:cursor-default aria-disabled:opacity-55"
        >
          Koreksi batas lulus
        </button>
      </div>
      <p role="status" className="sr-only">{saved ? "Koreksi tersimpan." : ""}</p>
      <div id={`${id}-editor`} className={editorOpen ? "mt-3" : undefined}>
        {editorOpen && (
          <CorrectionEditor
            id={`${id}-form`} practice={practice} threshold={threshold} revisions={getHistoryRevisions(practice)}
            onClose={closeEditor}
          />
        )}
      </div>
      {first && (
        <div className="mt-3 border-t border-line pt-3">
          <h3 className="text-sm font-semibold">Riwayat koreksi</h3>
          <p className="mt-0.5 text-xs text-ink-muted">Batas awal {formatPassThreshold(first.previous)}</p>
          <CorrectionHistory corrections={thresholdCorrections} />
        </div>
      )}
    </section>
  );
}
