"use client";

import { useRef, useState } from "react";
import type { TargetConfig, TargetPoint } from "@/types/target";
import type { ArrowEntry, PositionedArrow, ScoringInputMethod } from "@/types/target-session";
import { classifyPoint } from "@/lib/target-geometry";
import { entryLabel } from "@/lib/target-session";
import { hasIllustratedPosition, ILLUSTRATED_POSITIONS, quickScoreArrow } from "@/lib/quick-score";
import { useArrowModelsEnabled } from "@/lib/arrow-display-settings";
import { TargetBoard } from "./TargetBoard";
import { AimOverlay } from "./AimOverlay";
import { ArrowDock } from "./ArrowDock";
import { useTargetInteraction } from "./useTargetInteraction";
import { TargetArrowLayer } from "./TargetArrowLayer";
import { QuickScores } from "./QuickScores";

export interface EndProps {
  target: TargetConfig;
  entries: ArrowEntry[];
  recordedEntries: ArrowEntry[];
  inputMethod: ScoringInputMethod;
  disabled: boolean;
  allowSlotChanges: boolean;
  onChange: (entries: ArrowEntry[]) => void;
  onBusyChange: (busy: boolean) => void;
  onReset: (afterReset: () => void) => void;
}

export function End({
  target, entries, recordedEntries, inputMethod, disabled, allowSlotChanges,
  onChange, onBusyChange, onReset,
}: EndProps) {
  const box = useRef<HTMLDivElement>(null);
  const surface = useRef<HTMLDivElement>(null);
  const scoreField = useRef<HTMLFieldSetElement>(null);
  const arrowModelsEnabled = useArrowModelsEnabled();
  const [selected, setSelected] = useState(() => Math.max(0, entries.findIndex((entry) => entry.status === "empty")));
  const [announcement, setAnnouncement] = useState("");
  const quick = inputMethod === "quick";
  const active = entries[selected];
  const record = (entry: PositionedArrow, advance: boolean) => {
    const next = entries.map((previous, index) => index === selected ? entry : previous);
    onChange(next);
    const nextEmpty = next.findIndex((previous) => previous.status === "empty");
    if (advance && nextEmpty >= 0) setSelected(nextEmpty);
    setAnnouncement(`Panah ${selected + 1}, ${entryLabel(entry)}.`);
  };
  const commit = (point: TargetPoint) => {
    if (disabled || active?.status !== "empty") return;
    const placement = classifyPoint(target, point);
    if (placement) record({ ...placement, id: active.id }, true);
  };
  const aim = useTargetInteraction({
    box, target, disabled: disabled || quick, canAim: active?.status === "empty",
    onCommit: commit, onBusyChange,
  });
  const preview = aim && aim.phase !== "canceled" ? classifyPoint(target, aim.point) : null;
  const busy = disabled || Boolean(aim);
  const recorded = entries.filter((entry) => entry.status !== "empty").length;
  const illustrated = entries.some(hasIllustratedPosition);
  const quickMap = quick && (
    <>
      <TargetBoard target={target} entries={entries} numberedMarkers />
      {illustrated && <p className="quick-position-note">{ILLUSTRATED_POSITIONS}</p>}
    </>
  );
  const focusInput = () => {
    (box.current ?? scoreField.current?.querySelector("input"))?.focus({ preventScroll: true });
  };
  const removeSelected = () => {
    onChange(entries.map((entry, index) => index === selected ? { id: entry.id, status: "empty" } : entry));
    setAnnouncement(`Panah ${selected + 1} dikembalikan ke bawah.`);
    focusInput();
  };

  const addSlot = () => {
    if (busy || !allowSlotChanges) return;
    onChange([...entries, { id: crypto.randomUUID(), status: "empty" }]);
    setSelected(entries.length);
    setAnnouncement(`Panah ${entries.length + 1} ditambahkan.`);
  };

  const deleteSlot = (index: number) => {
    if (busy || !allowSlotChanges || entries.length <= 1) return;
    const next = entries.filter((_, position) => position !== index);
    onChange(next);
    setSelected(Math.min(selected - (index < selected ? 1 : 0), next.length - 1));
    setAnnouncement(`Panah ${index + 1} dihapus.`);
    focusInput();
  };

  return (
    <div className={`target-end${quick ? " quick-end" : ""}`}>
      <div
        className="scoring-surface"
        ref={surface}
        data-arrow-display={arrowModelsEnabled === false ? "dots" : undefined}
      >
        {quick ? (
          <QuickScores
            rings={target.rings} entry={active} index={selected} count={entries.length}
            field={scoreField} disabled={busy}
            onScore={(ringId, advance) => {
              const entry = quickScoreArrow(target, recordedEntries, active.id, ringId);
              if (entry) record(entry, advance && active.status === "empty");
            }}
            onNext={() => {
              const next = entries.findIndex((entry) => entry.status === "empty");
              if (next >= 0) setSelected(next);
            }}
          />
        ) : (
          <div
            className={`target-input${aim?.phase === "canceled" ? " aim-canceled" : ""}`}
            ref={box} tabIndex={disabled ? -1 : 0} role="group"
            aria-label="Papan scoring" aria-describedby="board-keyboard-help"
            data-testid="scoring-box" data-aim-state={aim?.phase ?? "ready"}
            onContextMenu={(event) => event.preventDefault()}
          >
            <TargetBoard target={target} entries={entries}>
              <AimOverlay aim={aim} target={target} entries={entries} box={box} />
            </TargetBoard>
          </div>
        )}
        <ArrowDock
          entries={entries} selected={selected} disabled={busy} compact={quick}
          showModels={!quick && arrowModelsEnabled !== false}
          onSelect={setSelected} onRemove={removeSelected}
          onAddSlot={allowSlotChanges ? addSlot : undefined}
          onDeleteSlot={allowSlotChanges ? deleteSlot : undefined}
        />
        {!quick && arrowModelsEnabled && (
          <TargetArrowLayer
            surface={surface} box={box} target={target} entries={entries}
            selected={active?.id} aimPoint={aim?.phase === "aiming" ? aim.point : undefined}
          />
        )}
      </div>

      {quick && (
        <>
          <section className="quick-target quick-target-wide" aria-label="Peta target">
            <h2>Peta target</h2>
            {quickMap}
          </section>
          <details className="quick-target quick-target-narrow">
            <summary>Peta target</summary>
            {quickMap}
          </details>
        </>
      )}
      <div className="end-tools">
        {!quick && <p className={`aim-status${aim?.phase === "canceled" ? " is-canceled" : ""}`}>
          {aim?.phase === "canceled"
            ? <span role="alert">Bidikan dibatalkan — lepaskan untuk mencoba lagi.</span>
            : preview ? <span>{preview.status === "hit" ? `Skor ${preview.score}` : "Miss · di luar target"}</span>
              : <span>{active?.status === "empty"
                ? "Ketuk papan untuk mencatat. Tahan untuk melihat detail."
                : "Pilih panah yang tersedia atau cabut panah terpilih."}</span>}
        </p>}
        <button
          type="button" disabled={busy || recorded === 0}
          onClick={() => onReset(() => {
            setSelected(0);
            setAnnouncement("Rambahan direset. Semua panah dikembalikan ke bawah.");
            requestAnimationFrame(focusInput);
          })}
        >Reset rambahan</button>
      </div>
      {!quick && <p id="board-keyboard-help" className="sr-only">
        Gunakan tombol panah untuk memilih posisi. Tekan Enter untuk mencatat.
      </p>}
      <p className="sr-only" role="status" aria-live="polite">{announcement}</p>
    </div>
  );
}
