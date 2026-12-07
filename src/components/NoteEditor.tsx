import { useId, useRef, useState, type MouseEvent, type ReactNode } from "react";
import {
  endNoteSections, hasNoteText, practiceNoteSections, type NoteSections,
} from "@/lib/notes";

type NoteEditorProps = {
  endNumber?: number;
  note: NoteSections;
  disabled?: boolean;
  children?: ReactNode;
} & (
  | { onChange: (edits: NoteSections) => void; onSave?: never }
  | { onSave: (edits: NoteSections) => Promise<void>; onChange?: never }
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

function focusNoteInput(input: HTMLTextAreaElement | null) {
  input?.focus();
}

function NoteSection({
  id, label, placeholder, value, expanded, disabled, onToggle, onChange,
}: {
  id: string;
  label: string;
  placeholder: string;
  value: string;
  expanded: boolean;
  disabled: boolean;
  onToggle: () => void;
  onChange: (value: string) => void;
}) {
  const filled = Boolean(value.trim());

  return (
    <li className="border-b border-line">
      <button
        type="button" aria-label={label} aria-expanded={expanded} aria-controls={`${id}-field`}
        aria-describedby={`${id}-status`} disabled={disabled} onClick={onToggle}
        className="note-section-trigger flex min-h-11 w-full cursor-pointer items-center justify-between gap-3
          rounded-md px-2 text-left text-sm font-semibold hover:bg-surface-muted
          focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary
          disabled:cursor-wait"
      >
        <span>{label}</span>
        <span id={`${id}-status`} className={filled ? "text-xs text-primary" : "text-xs text-ink-muted"}>
          {filled ? "Terisi" : "Tambah"}
        </span>
      </button>
      <div id={`${id}-field`} hidden={!expanded}>
        {expanded && (
          <div className="scoring-field px-2 pb-3 pt-1">
            <label className="sr-only" htmlFor={`${id}-input`}>{label}</label>
            <textarea
              id={`${id}-input`} ref={focusNoteInput} rows={3} value={value} disabled={disabled}
              placeholder={placeholder}
              className="resize-y placeholder:text-ink-muted focus-visible:outline-2
                focus-visible:outline-offset-3 focus-visible:outline-primary"
              onChange={(event) => onChange(event.target.value)}
            />
          </div>
        )}
      </div>
    </li>
  );
}

function NoteActions({ saving, onClose, onSave }: {
  saving: boolean;
  onClose: () => void;
  onSave?: () => Promise<void>;
}) {
  return (
    <div className="mt-4 flex justify-end gap-2">
      <button
        type="button"
        className={onSave
          ? "min-h-11 cursor-pointer rounded-xl border border-line px-4 text-sm font-semibold hover:bg-surface-muted"
          : "scoring-primary"}
        disabled={saving}
        onClick={onClose}
      >
        {onSave ? "Batal" : "Tutup"}
      </button>
      {onSave && (
        <button
          type="button"
          className="min-h-11 cursor-pointer rounded-xl bg-primary px-4 text-sm font-semibold
            text-on-primary hover:brightness-110 disabled:opacity-60"
          disabled={saving}
          onClick={onSave}
        >
          {saving ? "Menyimpan…" : "Simpan"}
        </button>
      )}
    </div>
  );
}

export function NoteEditor({
  endNumber, note, disabled, onChange, onSave, children,
}: NoteEditorProps) {
  const id = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const pressedBackdrop = useRef(false);
  const [expanded, setExpanded] = useState<keyof NoteSections | null>(null);
  const [edits, setEdits] = useState<NoteSections>({});
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  const title = endNumber === undefined ? "Catatan latihan" : `Catatan rambahan ${endNumber}`;
  const sections = endNumber === undefined ? practiceNoteSections : endNoteSections;
  const values = onSave ? { ...note, ...edits } : note;
  const hasNote = hasNoteText(note);
  const action = hasNote ? (onSave ? "Edit" : "Buka") : "Tambah";
  const label = `${action} ${onSave ? title.toLowerCase() : "catatan rambahan"}`;
  const hasEdits = Object.keys(edits).length > 0;
  const blockDismiss = Boolean(onSave && (saving || hasEdits));

  const changeSection = (key: keyof NoteSections, value: string) => {
    if (onChange) {
      onChange({ [key]: value });
      return;
    }

    setEdits((current) => {
      const next = { ...current, [key]: value };
      if (value === (note[key] ?? "")) delete next[key];
      return next;
    });
  };

  const save = async () => {
    if (saving || !onSave) return;
    if (!hasEdits) {
      dialogRef.current?.close();
      return;
    }

    setSaving(true);
    setFailed(false);
    try {
      await onSave(edits);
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
          setEdits({});
          setExpanded(null);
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
        <h2 id={`${id}-title`} className="text-xl font-bold tracking-tight">
          {title}
        </h2>
        <p className="mt-1 text-sm text-ink-muted">Semua bagian opsional</p>
        <ul role="list" className="mt-4 border-t border-line">
          {sections.map(({ key, label: sectionLabel, placeholder }) => (
            <NoteSection
              key={key}
              id={`${id}-${key}`}
              label={sectionLabel}
              placeholder={placeholder}
              value={values[key] ?? ""}
              expanded={expanded === key}
              disabled={saving}
              onToggle={() => setExpanded(expanded === key ? null : key)}
              onChange={(value) => changeSection(key, value)}
            />
          ))}
        </ul>
        {children}
        {failed && (
          <p role="alert" className="scoring-error">
            Catatan gagal disimpan. Coba simpan lagi.
          </p>
        )}
        <NoteActions
          saving={saving}
          onClose={() => dialogRef.current?.close()}
          onSave={onSave ? save : undefined}
        />
      </dialog>
    </>
  );
}
