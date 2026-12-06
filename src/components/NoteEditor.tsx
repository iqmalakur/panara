import { useId, useRef, useState, type MouseEvent, type ReactNode } from "react";

type NoteEditorProps = {
  endNumber?: number;
  note: string;
  disabled?: boolean;
  children?: ReactNode;
} & (
  | { onChange: (note: string) => void; onSave?: never }
  | { onSave: (note: string) => Promise<void>; onChange?: never }
);

const savedNoteTriggerClass =
  "inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border border-line bg-surface"
  + " px-2.5 text-sm font-semibold text-ink hover:bg-surface-muted focus-visible:outline-2"
  + " focus-visible:outline-offset-4 focus-visible:outline-primary";

function isBackdropEvent(event: MouseEvent<HTMLDialogElement>) {
  const dialog = event.currentTarget;
  if (event.target !== dialog) return false;

  const { left, right, top, bottom } = dialog.getBoundingClientRect();
  const { clientX, clientY } = event;
  return clientX < left || clientX > right || clientY < top || clientY > bottom;
}

function NoteIcon({ hasNote }: { hasNote: boolean }) {
  return (
    <svg
      className="size-6"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <g transform={hasNote ? "translate(3 0)" : undefined}>
        <path d="M5 3h6l4 4v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z" />
        <path d="M11 3v4h4M6.5 11h5M6.5 15h5" />
      </g>
      {!hasNote && <path d="M19 13v6m-3-3h6" data-testid="end-note-plus" />}
    </svg>
  );
}

export function NoteEditor({
  endNumber, note, disabled, onChange, onSave, children,
}: NoteEditorProps) {
  const id = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const pressedBackdrop = useRef(false);
  const [draft, setDraft] = useState("");
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  const title = endNumber === undefined ? "Catatan latihan" : `Catatan rambahan ${endNumber}`;
  const hasNote = Boolean(note.trim());
  const action = hasNote ? (onSave ? "Edit" : "Buka") : "Tambah";
  const label = `${action} ${onSave ? title.toLowerCase() : "catatan rambahan"}`;
  const blockDismiss = Boolean(onSave && (saving || draft !== note));

  const save = async () => {
    if (saving || !onSave) return;
    setSaving(true);
    setFailed(false);
    try {
      await onSave(draft);
      dialogRef.current?.close();
    } catch {
      setFailed(true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <button
        type="button" className={onSave ? savedNoteTriggerClass : "end-note-trigger"}
        aria-label={label}
        aria-haspopup="dialog"
        aria-controls={id}
        title={label}
        disabled={disabled}
        onClick={(event) => {
          setDraft(note);
          setFailed(false);
          event.currentTarget.focus({ preventScroll: true });
          dialogRef.current?.showModal();
        }}
      >
        <NoteIcon hasNote={hasNote} />
        {endNumber === undefined && (hasNote ? "Edit catatan" : title)}
      </button>

      <dialog
        id={id}
        ref={dialogRef}
        closedby={blockDismiss ? "none" : "any"}
        aria-busy={saving} aria-labelledby={`${id}-title`}
        onCancel={(event) => { if (blockDismiss) event.preventDefault(); }}
        onPointerDown={(event) => {
          pressedBackdrop.current = !("closedBy" in event.currentTarget) && isBackdropEvent(event);
        }}
        onClick={(event) => {
          if (!pressedBackdrop.current) return;
          pressedBackdrop.current = false;
          if (!blockDismiss && isBackdropEvent(event)) event.currentTarget.close();
        }}
        className="fixed inset-0 m-auto max-h-[calc(100dvh_-_2rem)] w-[calc(100%_-_2rem)]
          max-w-md overflow-y-auto overscroll-contain rounded-2xl border border-line
          bg-surface p-5 text-ink shadow-2xl backdrop:overflow-hidden backdrop:overscroll-contain
          backdrop:bg-black/55 sm:p-6"
      >
        <h2 id={`${id}-title`} className="mb-4 text-xl font-bold tracking-tight">
          {title}
        </h2>
        <div className="scoring-field">
          <label className="sr-only" htmlFor={`${id}-note`}>
            {endNumber === undefined ? "Catatan latihan" : "Catatan rambahan"} (opsional)
          </label>
          <textarea
            id={`${id}-note`}
            name="endNote"
            rows={4}
            className="resize-y focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-primary"
            value={onSave ? draft : note}
            disabled={saving}
            onChange={(event) => (onChange ?? setDraft)(event.target.value)}
          />
        </div>
        {children}
        {failed && (
          <p role="alert" className="scoring-error">
            Catatan gagal disimpan. Coba simpan lagi.
          </p>
        )}
        <div className="mt-4 flex justify-end gap-2">
          <button
            type="button"
            className={onSave
              ? "min-h-11 cursor-pointer rounded-xl border border-line px-4 text-sm font-semibold hover:bg-surface-muted"
              : "scoring-primary"}
            disabled={saving}
            onClick={() => dialogRef.current?.close()}
          >
            {onSave ? "Batal" : "Tutup"}
          </button>
          {onSave && (
            <button
              type="button"
              className="min-h-11 cursor-pointer rounded-xl bg-primary px-4 text-sm font-semibold
                text-on-primary hover:brightness-110 disabled:opacity-60"
              disabled={saving}
              onClick={save}
            >
              {saving ? "Menyimpan…" : "Simpan"}
            </button>
          )}
        </div>
      </dialog>
    </>
  );
}
