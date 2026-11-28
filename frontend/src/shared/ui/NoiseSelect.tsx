// Pick a noise profile, or custom channels each at low or high. Simulated with Qiskit Aer on the backend.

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
  // Find a channel in the list (undefined if it's off)
  function find(channel: NoiseChannel) {
    return value.channels.find((c) => c.type === channel);
  }

  // Tick or untick one channel. A newly ticked channel starts at "low".
  function toggle(channel: NoiseChannel) {
    const channels = find(channel)
      ? value.channels.filter((c) => c.type !== channel)
      : [...value.channels, { type: channel, level: "low" as NoiseLevel }];
    onChange({ ...value, channels });
  }

  // Change the level of one ticked channel, keep the others the same
  function setLevel(channel: NoiseChannel, level: NoiseLevel) {
    const channels = value.channels.map((c) => (c.type === channel ? { ...c, level } : c));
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

      {/* Channels, each with its own level: only shown for Custom */}
      {value.profile === "custom" && (
        <fieldset className="field">
          <legend>Channels</legend>
          {NOISE_CHANNELS.map((c) => {
            const picked = find(c.value);
            return (
              <div key={c.value}>
                <label>
                  <input type="checkbox" checked={!!picked} onChange={() => toggle(c.value)} /> {c.label}:{" "}
                  <span className="muted">{c.description}</span>
                </label>{" "}
                {picked && (
                  <select
                    aria-label={`${c.label} level`}
                    value={picked.level}
                    onChange={(e) => setLevel(c.value, e.target.value as NoiseLevel)}
                  >
                    {NOISE_LEVELS.map((l) => (
                      <option key={l.value} value={l.value}>
                        {l.label}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            );
          })}
          {value.channels.length === 0 && <small className="muted">Tick at least one channel.</small>}
        </fieldset>
      )}

      <small className="muted">Illustrative device profiles, simulated with Qiskit Aer.</small>
    </div>
  );
}
