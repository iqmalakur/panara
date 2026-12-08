export function HistoryResultFormActions({ saving, canSave, submitLabel, onCancel }: {
  saving: boolean;
  canSave: boolean;
  submitLabel: string;
  onCancel: () => void;
}) {
  return (
    <div className="flex flex-wrap justify-end gap-2">
      <button
        type="button" disabled={saving} onClick={onCancel}
        className="min-h-11 cursor-pointer rounded-xl border border-line px-4 text-sm font-semibold
          hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-60"
      >
        Batal
      </button>
      <button
        type="submit" disabled={saving || !canSave}
        className="min-h-11 cursor-pointer rounded-xl bg-primary px-4 text-sm font-semibold text-on-primary
          hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2
          focus-visible:outline-primary disabled:cursor-default disabled:opacity-60"
      >
        {saving ? "Menyimpan…" : submitLabel}
      </button>
    </div>
  );
}
