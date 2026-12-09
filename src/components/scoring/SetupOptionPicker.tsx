import { useId } from "react";
import "./quick-score.css";

export function SetupOptionPicker<Value extends string>({ legend, options, value, onChange }: {
  legend: string;
  options: readonly (readonly [Value, string])[];
  value: Value;
  onChange: (value: Value) => void;
}) {
  const name = useId();

  return (
    <fieldset className="setup-option-picker">
      <legend>{legend}</legend>
      <div className="setup-options">
        {options.map(([option, label]) => (
          <label key={option}>
            <input
              type="radio" name={name} value={option}
              checked={value === option} onChange={() => onChange(option)}
            />
            {label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
