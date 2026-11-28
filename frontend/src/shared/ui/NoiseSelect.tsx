// Pick a noise profile, or custom channels and level. Simulated with Qiskit Aer on the backend.

import {
  NOISE_CHANNELS,
  NOISE_LEVELS,
  NOISE_PROFILES,
  type NoiseChannel,
  type NoiseLevel,
  type NoiseProfile,
  type NoiseSettings,
} from "../types";

interface Props {
  value: NoiseSettings;
  onChange: (value: NoiseSettings) => void;
}

export default function NoiseSelect({ value, onChange }: Props) {
  // Tick or untick one channel: remove it if it's already on, add it if it's off
  function toggle(channel: NoiseChannel) {
    const on = value.channels.includes(channel);
    const channels = on ? value.channels.filter((c) => c !== channel) : [...value.channels, channel];
    onChange({ ...value, channels });
  }

  return (
    <div className="field">
      <label className="field__label">
        Noise profile
        <select value={value.profile} onChange={(e) => onChange({ ...value, profile: e.target.value as NoiseProfile })}>
          {NOISE_PROFILES.map((p) => (
            <option key={p.value} value={p.value}>
              {p.label}
            </option>
          ))}
        </select>
      </label>

      {/* Channels and level: only shown for Custom */}
      {value.profile === "custom" && (
        <>
          <fieldset className="field">
            <legend>Channels</legend>
            {NOISE_CHANNELS.map((c) => (
              <label key={c.value}>
                <input type="checkbox" checked={value.channels.includes(c.value)} onChange={() => toggle(c.value)} />{" "}
                {c.label}: <span className="muted">{c.description}</span>
              </label>
            ))}
          </fieldset>

          <label className="field__label">
            Level
            <select value={value.level} onChange={(e) => onChange({ ...value, level: e.target.value as NoiseLevel })}>
              {NOISE_LEVELS.map((l) => (
                <option key={l.value} value={l.value}>
                  {l.label}
                </option>
              ))}
            </select>
          </label>
        </>
      )}

      <small className="muted">Illustrative device profiles, simulated with Qiskit Aer.</small>
    </div>
  );
}
