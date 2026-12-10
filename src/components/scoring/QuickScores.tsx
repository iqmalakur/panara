import { useId, type CSSProperties, type RefObject } from "react";
import type { TargetRing } from "@/types/target";
import type { ArrowEntry } from "@/types/target-session";
import { hasIllustratedPosition } from "@/lib/quick-score";
import { scoreInk } from "@/lib/score-color";

export function QuickScores({ rings, entry, index, count, disabled, field, onScore, onNext }: {
  rings: TargetRing[];
  entry: ArrowEntry;
  index: number;
  count: number;
  disabled: boolean;
  field: RefObject<HTMLFieldSetElement | null>;
  onScore: (ringId: string | null, advance: boolean) => void;
  onNext: () => void;
}) {
  const name = useId();
  const replacesPosition = "x" in entry && !hasIllustratedPosition(entry);
  const selected = entry.status === "hit" ? entry.ringId : entry.status === "miss" ? "" : undefined;
  const help = replacesPosition ? `${name}-help ${name}-replace` : `${name}-help`;

  return (
    <fieldset
      className="quick-scores" ref={field} disabled={disabled}
      aria-describedby={help}
      onKeyDown={(event) => {
        if (event.key !== "Enter") return;
        event.preventDefault();
        if (entry.status !== "empty") onNext();
      }}
    >
      <legend>Skor panah {index + 1} <span>dari {count}</span></legend>
      <div className="quick-score-grid">
        {[...rings, null].map((ring, ringIndex) => {
          const value = ring?.id ?? "";
          const score = ring?.score.toLocaleString("id-ID");
          const repeated = ring && rings.some((other) => other.id !== ring.id && other.score === ring.score);
          const style = ring && { "--ring-fill": ring.color, "--ring-ink": scoreInk(ring.color) } as CSSProperties;

          return (
            <label
              key={value} className={ring ? "quick-score-option" : "quick-score-option quick-score-miss"}
              data-long-score={score && score.length > 8 ? "" : undefined} style={style ?? undefined}
            >
              <input
                type="radio" name={name} value={value} checked={selected === value}
                onChange={(event) => {
                  const native = event.nativeEvent;
                  onScore(ring?.id ?? null, native instanceof MouseEvent && native.detail > 0);
                }}
              />
              <span>{score ?? "Meleset · 0"}</span>
              {repeated && <small>Ring {ringIndex + 1}</small>}
            </label>
          );
        })}
      </div>
      {replacesPosition && <p id={`${name}-replace`}>Skor baru akan mengganti posisi dari papan.</p>}
      <p id={`${name}-help`} className="sr-only">
        Gunakan tombol arah untuk memilih skor. Tekan Enter untuk maju ke panah kosong berikutnya.
      </p>
    </fieldset>
  );
}
