import { useId } from "react";
import type { ScoringInputMethod } from "@/types/target-session";
import "./quick-score.css";

const methods = [
  ["board", "Papan Target"],
  ["quick", "Skor Cepat"],
] as const;

export function InputMethodPicker({ value, onChange }: {
  value: ScoringInputMethod;
  onChange: (method: ScoringInputMethod) => void;
}) {
  const name = useId();

  return (
    <fieldset className="input-method">
      <legend>Cara input</legend>
      <div className="input-method-options">
        {methods.map(([method, label]) => (
          <label key={method}>
            <input
              type="radio" name={name} value={method}
              checked={value === method} onChange={() => onChange(method)}
            />
            {label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
