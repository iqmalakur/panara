import Image from "next/image";
import { useEffect, useRef } from "react";
import type { ArrowEntry } from "@/types/target-session";
import { entryLabel } from "@/lib/target-session";
import arrowPlaceholder from "./petung-arrow-placeholder.png";

interface ArrowDockProps {
  entries: ArrowEntry[];
  selected: number;
  disabled: boolean;
  showModels: boolean;
  compact?: boolean;
  onSelect: (index: number) => void;
  onRemove: () => void;
  onAddSlot?: () => void;
  onDeleteSlot?: (index: number) => void;
}

export function ArrowDock({
  entries, selected, disabled, showModels, compact, onSelect, onRemove, onAddSlot, onDeleteSlot,
}: ArrowDockProps) {
  const active = entries[selected];
  const available = entries.filter((entry) => entry.status === "empty").length;
  const scroll = useRef<HTMLDivElement>(null);
  const addButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const viewport = scroll.current;
    const slot = addButton.current === document.activeElement ? addButton.current : viewport?.children[selected];
    if (!viewport || !slot) return;
    const bounds = viewport.getBoundingClientRect();
    const rect = slot.getBoundingClientRect();
    if (rect.left < bounds.left + 5) viewport.scrollLeft += rect.left - bounds.left - 5;
    else if (rect.right > bounds.right - 5) viewport.scrollLeft += rect.right - bounds.right + 5;
  }, [selected, entries.length]);

  return (
    <section className="arrow-dock" data-compact={compact || undefined} data-testid="arrow-dock" aria-label="Panahmu">
      <div className="arrow-dock-label">
        <div>
          <h2>Daftar panah</h2>
          <p>
            {!compact && `Panah terpilih ${selected + 1}/${entries.length} · `}
            {available} tersedia
          </p>
        </div>
        <button
          type="button"
          disabled={disabled || !active || active.status === "empty"}
          onClick={onRemove}
        >
          {compact || active?.status === "legacy" ? "Kosongkan" : "Cabut"}
        </button>
      </div>
      <div ref={scroll} className="arrow-dock-scroll" role="group" aria-label="Pilihan panah">
        {entries.map((entry, index) => {
          const slot = (
            <button
              key={entry.id} type="button"
              className={`arrow-slot${entry.status === "empty" ? " is-available" : ""}`}
              data-slot-id={entry.id}
              aria-label={`Panah ${index + 1}, ${entryLabel(entry)}`}
              aria-pressed={selected === index}
              disabled={disabled}
              onClick={() => onSelect(index)}
            >
              {entry.status !== "empty" ? (
                <span className="dock-used-score">{entry.status === "miss" ? "M" : entry.score}</span>
              ) : compact ? (
                <span className="dock-used-score" aria-hidden="true">–</span>
              ) : showModels ? (
                <Image
                  src={arrowPlaceholder}
                  alt=""
                  className="dock-arrow-fallback"
                  loading="eager"
                  unoptimized
                />
              ) : (
                <span aria-hidden="true" className="dock-arrow-dot" />
              )}
              <span className="arrow-slot-caption">
                <b>{index + 1}</b>
                <span>{entry.status === "empty" ? "Siap" : entry.status === "miss" ? "Miss" : "Tercatat"}</span>
              </span>
            </button>
          );

          return onDeleteSlot ? (
            <div key={entry.id} className="arrow-slot-wrap">
              {slot}
              <button
                type="button" className="delete-arrow-slot"
                aria-label={`Hapus panah ${index + 1}`}
                disabled={disabled || entries.length === 1}
                onClick={() => onDeleteSlot(index)}
              >×</button>
            </div>
          ) : slot;
        })}
        {onAddSlot && (
          <button
            ref={addButton} type="button" className="arrow-slot add-arrow-slot"
            disabled={disabled} aria-label="Tambah panah" onClick={onAddSlot}
          >+</button>
        )}
      </div>
    </section>
  );
}
