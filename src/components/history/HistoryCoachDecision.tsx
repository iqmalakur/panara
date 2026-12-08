import { useId, useRef, useState, type FormEvent } from "react";
import { db, HistoryResultConflict, type PracticeHistory } from "@/lib/db";
import {
  calculateHistoryScore, getActiveCoachDecision, getHistoryRevisions, sameHistoryRevisions,
  type CoachDecision, type CoachDecisionType,
} from "@/lib/history-result";
import { formatPassThreshold } from "@/lib/scoring-settings";
import { HistoryResultFormActions } from "./HistoryResultFormActions";
import { PracticeDate } from "./PracticeDate";

const resultChangedMessage = "Hasil sesi sudah berubah. Buka kembali formulir untuk meninjau hasil terbaru.";

function focusReason(textarea: HTMLTextAreaElement | null) {
  textarea?.focus();
}

function CoachDecisionHistory({ decisions }: { decisions: CoachDecision[] }) {
  return (
    <div className="mt-3 border-t border-line pt-3">
      <h3 className="text-sm font-semibold">Riwayat keputusan</h3>
      <ol className="mt-1 divide-y divide-line text-sm">
        {[...decisions].reverse().map(({ revision, threshold, type, reason, createdAt }) => (
          <li key={revision} className="grid gap-1 py-2.5">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <p className="font-semibold">
                {type === "granted" ? "Lulus oleh pelatih" : "Kelulusan dicabut"}
              </p>
              <span className="text-xs text-ink-muted"><PracticeDate date={createdAt} /></span>
            </div>
            <p className="wrap-anywhere whitespace-pre-wrap text-ink-muted">{reason}</p>
            <p className="text-xs text-ink-muted">Batas saat keputusan {formatPassThreshold(threshold)}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}

function CoachDecisionPreview({ practice, revoking }: { practice: PracticeHistory; revoking: boolean }) {
  const { totalScore, maxScore, threshold } = calculateHistoryScore(practice);
  const shortfall = threshold.type === "points" ? threshold.value - totalScore : null;

  return (
    <div className="grid gap-1 rounded-xl bg-surface-muted px-3 py-2.5 text-sm">
      {revoking ? (
        <p>Status sesi akan kembali mengikuti batas lulus yang berlaku.</p>
      ) : (
        <>
          <p className="text-ink-muted">
            Skor {totalScore}/{maxScore} · Batas lulus {formatPassThreshold(threshold)}
            {shortfall !== null && ` · Kurang ${shortfall.toLocaleString("id-ID")} poin`}
          </p>
          <p>Status sesi akan menjadi <strong>Lulus oleh pelatih</strong>.</p>
        </>
      )}
    </div>
  );
}

function CoachDecisionForm({ practice, type, onClose }: {
  practice: PracticeHistory;
  type: CoachDecisionType;
  onClose: (saved: boolean) => void;
}) {
  const [revisions] = useState(() => getHistoryRevisions(practice));
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const pending = useRef(false);
  const stale = !sameHistoryRevisions(revisions, getHistoryRevisions(practice));
  const revoking = type === "revoked";

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (stale || !reason.trim() || pending.current) return;

    pending.current = true;
    setSaving(true);
    setError("");
    try {
      await db.addCoachDecision(Number(practice.id), type, reason, revisions);
      onClose(true);
    } catch (error) {
      setError(error instanceof HistoryResultConflict
        ? resultChangedMessage
        : "Keputusan belum tersimpan. Coba simpan lagi.");
    } finally {
      pending.current = false;
      setSaving(false);
    }
  }

  return (
    <form
      aria-label={revoking ? "Cabut kelulusan" : "Catat kelulusan oleh pelatih"}
      aria-busy={saving} onSubmit={save} className="grid gap-4 border-t border-line pt-4"
    >
      <label className="scoring-field">
        <span>
          {revoking ? "Alasan pencabutan" : "Alasan kelulusan"}{" "}
          <span aria-hidden="true" className="text-accent-dark">*</span>
        </span>
        <textarea
          ref={focusReason} rows={2} required disabled={saving || stale} value={reason}
          onChange={(event) => setReason(event.target.value)}
        />
      </label>
      {!stale && <CoachDecisionPreview practice={practice} revoking={revoking} />}
      {(stale || error) && <p role="alert" className="scoring-error">{stale ? resultChangedMessage : error}</p>}
      <HistoryResultFormActions
        saving={saving} canSave={!stale && Boolean(reason.trim())}
        submitLabel={revoking ? "Cabut kelulusan" : "Catat kelulusan"} onCancel={() => onClose(false)}
      />
    </form>
  );
}

export function HistoryCoachDecision({ practice, disabled, onEditingChange }: {
  practice: PracticeHistory;
  disabled: boolean;
  onEditingChange: (editing: boolean) => void;
}) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const [editing, setEditing] = useState<CoachDecisionType>();
  const [notice, setNotice] = useState("");
  const { isPassed } = calculateHistoryScore(practice);
  const active = getActiveCoachDecision(practice);
  const hasHistory = practice.coachDecisions.length > 0;
  if (isPassed !== false && !hasHistory && !editing) return null;

  function openForm() {
    if (disabled || editing) return;
    setNotice("");
    setEditing(active ? "revoked" : "granted");
    onEditingChange(true);
  }

  function closeForm(saved: boolean) {
    setEditing(undefined);
    onEditingChange(false);
    if (saved) setNotice(editing === "revoked" ? "Kelulusan dicabut." : "Kelulusan oleh pelatih dicatat.");
    (trigger.current ?? heading.current)?.focus();
  }

  return (
    <section aria-labelledby={`${id}-heading`} className="rounded-2xl border border-line bg-surface p-4 sm:p-5">
      <div className="flex flex-col items-start gap-x-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 id={`${id}-heading`} ref={heading} tabIndex={-1} className="text-sm font-semibold">Keputusan pelatih</h2>
          {isPassed === false && (
            <p className="mt-0.5 text-sm text-ink-muted">
              Catat kelulusan yang diberikan pelatih saat skor sesi belum mencapai batas lulus.
            </p>
          )}
        </div>
        {isPassed === false && (
          <button
            type="button" ref={trigger} aria-expanded={Boolean(editing)} aria-controls={`${id}-form`}
            aria-disabled={Boolean(editing) || disabled} onClick={openForm}
            className="inline-flex min-h-11 cursor-pointer items-center rounded-sm text-left text-sm font-semibold
              text-primary-dark underline decoration-current/50 underline-offset-4 hover:decoration-current
              focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary dark:text-primary
              aria-disabled:cursor-default aria-disabled:opacity-55 sm:shrink-0"
          >
            {active ? "Cabut kelulusan" : "Catat kelulusan oleh pelatih"}
          </button>
        )}
      </div>
      <p role="status" className="sr-only">{notice}</p>
      <div id={`${id}-form`} className={editing ? "mt-3" : undefined}>
        {editing && <CoachDecisionForm practice={practice} type={editing} onClose={closeForm} />}
      </div>
      {hasHistory && <CoachDecisionHistory decisions={practice.coachDecisions} />}
    </section>
  );
}
