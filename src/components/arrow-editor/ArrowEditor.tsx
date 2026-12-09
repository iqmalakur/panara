"use client";

import { useState, type FormEvent } from "react";
import styles from "@/app/arrow-editor/editor.module.css";
import { Alert } from "@/components/Alert";
import {
  FLETCHING_COLORS, FLETCHINGS, NOCK_COLORS, NOCKS, PETUNG_STYLE, POINT_FINISHES, POINTS, SHAFTS,
  type ArrowStyle,
} from "@/lib/arrow-style";
import { saveArrowStyle, useArrowStyle } from "@/lib/arrow-style-storage";
import { ArrowPreview } from "./ArrowPreview";

function StyleSelect<Value extends string>({ label, options, value, onChange }: {
  label: string;
  options: Record<Value, string>;
  value: Value;
  onChange: (value: Value) => void;
}) {
  const choices = Object.entries(options) as [Value, string][];

  return (
    <label className={styles.selectField}>
      <span>{label}</span>
      <span className="scoring-select">
        <select value={value} onChange={(event) => onChange(event.target.value as Value)}>
          {choices.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
        </select>
      </span>
    </label>
  );
}

function Swatches({ label, name, options, value, onChange }: {
  label: string;
  name: string;
  options: readonly { label: string; color: string }[];
  value: string;
  onChange: (value: string) => void;
}) {
  const current = options.find(({ color }) => color === value);

  return (
    <fieldset className={styles.palette}>
      <legend>
        {label}{current && <span className={styles.colorName}> · {current.label}</span>}
      </legend>
      <div className={styles.swatches}>
        {options.map(({ color, label: colorLabel }) => (
          <label key={color} className={styles.swatch} title={colorLabel}>
            <input
              className="sr-only"
              type="radio"
              name={name}
              value={color}
              checked={color === value}
              onChange={() => onChange(color)}
              aria-label={colorLabel}
            />
            <span aria-hidden="true" style={{ backgroundColor: color }} />
          </label>
        ))}
      </div>
    </fieldset>
  );
}

const shaftLabels = {
  bamboo: SHAFTS.bamboo.label, cedar: SHAFTS.cedar.label,
  aluminum: SHAFTS.aluminum.label, carbon: SHAFTS.carbon.label,
} satisfies Record<ArrowStyle["shaft"], string>;

const resetChoices = {
  saved: {
    title: "Batalkan perubahan?",
    message: "Perubahan yang belum disimpan akan dibuang. Editor akan kembali ke gaya terakhir yang disimpan.",
    confirmText: "Batalkan perubahan",
    style: undefined,
  },
  default: {
    title: "Pulihkan gaya bawaan?",
    message: `Perubahan yang belum disimpan akan diganti dengan gaya ${SHAFTS.bamboo.label}. `
      + "Pilih Simpan untuk menerapkannya.",
    confirmText: "Pulihkan bawaan",
    style: PETUNG_STYLE,
  },
};

function ArrowEditorActions({ dirty, canRestoreDefault, onReset }: {
  dirty: boolean;
  canRestoreDefault: boolean;
  onReset: (style: ArrowStyle | undefined) => void;
}) {
  const [pendingReset, setPendingReset] = useState<keyof typeof resetChoices>();
  const confirmation = pendingReset ? resetChoices[pendingReset] : undefined;

  function requestReset(choice: keyof typeof resetChoices) {
    if (dirty) setPendingReset(choice);
    else onReset(resetChoices[choice].style);
  }

  return (
    <>
      <div className={styles.actions}>
        <button type="submit" className={styles.save} disabled={!dirty}>Simpan</button>
        <button type="button" className={styles.reset} disabled={!dirty} onClick={() => requestReset("saved")}>
          Batalkan perubahan
        </button>
        <button
          type="button" className={styles.reset} disabled={!canRestoreDefault}
          onClick={() => requestReset("default")}
        >Pulihkan bawaan</button>
      </div>

      {confirmation && (
        <Alert
          show
          title={confirmation.title}
          message={confirmation.message}
          confirmText={confirmation.confirmText}
          cancelText="Lanjut mengedit"
          onCancel={() => setPendingReset(undefined)}
          onConfirm={() => {
            onReset(confirmation.style);
            setPendingReset(undefined);
          }}
        />
      )}
    </>
  );
}

export function ArrowEditor() {
  const saved = useArrowStyle();
  const [draft, setDraft] = useState<ArrowStyle>();
  const [feedback, setFeedback] = useState<"saved" | "error">();
  const style = draft ?? saved ?? PETUNG_STYLE;
  const serialized = JSON.stringify(style);
  const dirty = Boolean(saved) && serialized !== JSON.stringify(saved);
  const finishes = SHAFTS[style.shaft].finishes;

  function update(changes: Partial<ArrowStyle>) {
    setDraft({ ...style, ...changes });
    setFeedback(undefined);
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!dirty) return;

    try {
      saveArrowStyle(style);
      setDraft(undefined);
      setFeedback("saved");
    } catch {
      setFeedback("error");
    }
  }

  return (
    <div className={styles.layout}>
      <ArrowPreview style={style} />

      <form className={styles.form} onSubmit={save}>
        <fieldset className={styles.fields} disabled={saved === undefined}>
          <div className={styles.part}>
            <StyleSelect
              label="Batang" value={style.shaft} options={shaftLabels}
              onChange={(shaft) => update({ shaft, shaftColor: SHAFTS[shaft].finishes[0].color })}
            />
            {finishes.length > 1 && (
              <Swatches
                label="Warna batang" name="shaftColor" options={finishes} value={style.shaftColor}
                onChange={(shaftColor) => update({ shaftColor })}
              />
            )}
          </div>

          <div className={styles.part}>
            <StyleSelect
              label="Sirip" options={FLETCHINGS} value={style.fletching}
              onChange={(fletching) => update({ fletching })}
            />
            <Swatches
              label="Warna sirip indeks" name="indexColor" options={FLETCHING_COLORS} value={style.indexColor}
              onChange={(indexColor) => update({ indexColor })}
            />
            <Swatches
              label="Warna dua sirip lainnya" name="fletchingColor"
              options={FLETCHING_COLORS} value={style.fletchingColor}
              onChange={(fletchingColor) => update({ fletchingColor })}
            />
          </div>

          <div className={styles.part}>
            <StyleSelect label="Nock" options={NOCKS} value={style.nock} onChange={(nock) => update({ nock })} />
            {style.nock === "plastic" && (
              <Swatches
                label="Warna nock" name="nockColor" options={NOCK_COLORS} value={style.nockColor}
                onChange={(nockColor) => update({ nockColor })}
              />
            )}
          </div>

          <div className={styles.part}>
            <StyleSelect label="Ujung" options={POINTS} value={style.point} onChange={(point) => update({ point })} />
            <Swatches
              label="Warna ujung" name="pointColor" options={POINT_FINISHES} value={style.pointColor}
              onChange={(pointColor) => update({ pointColor })}
            />
          </div>
        </fieldset>

        <ArrowEditorActions
          dirty={dirty}
          canRestoreDefault={saved !== undefined && serialized !== JSON.stringify(PETUNG_STYLE)}
          onReset={(style) => {
            setDraft(style);
            setFeedback(undefined);
          }}
        />
        {feedback === "saved" && <p className={styles.feedback} role="status">Gaya panah tersimpan.</p>}
        {feedback === "error" && (
          <p className="scoring-error" role="alert">Gaya panah gagal disimpan. Coba simpan lagi.</p>
        )}
      </form>
    </div>
  );
}
