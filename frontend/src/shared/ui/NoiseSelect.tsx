// Pick the noise model and its strength. These are textbook models, not a specific device.

import { NOISE_STRENGTHS, NOISE_TYPES, type NoiseSettings, type NoiseStrength, type NoiseType } from "../types";

interface Props {
  value: NoiseSettings;
  onChange: (value: NoiseSettings) => void;
}

export default function NoiseSelect({ value, onChange }: Props) {
  return (
    <div className="field">
      <label className="field__label">
        Noise
        <select value={value.type} onChange={(e) => onChange({ ...value, type: e.target.value as NoiseType })}>
          {NOISE_TYPES.map((n) => (
            <option key={n.value} value={n.value}>
              {n.label}
            </option>
          ))}
        </select>
      </label>
      <label className="field__label">
        Strength
        <select
          value={value.strength}
          disabled={value.type === "none"}
          onChange={(e) => onChange({ ...value, strength: Number(e.target.value) as NoiseStrength })}
        >
          {NOISE_STRENGTHS.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
      </label>
      <small className="muted">Textbook noise models, not a model of one specific device.</small>
    </div>
  );
}
