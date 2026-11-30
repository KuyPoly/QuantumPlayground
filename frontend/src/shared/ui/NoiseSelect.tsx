// Pick a noise profile, or custom channels each at low or high. Simulated with Qiskit Aer on the backend.

import {
  NOISE_CHANNELS,
  NOISE_LEVELS,
  NOISE_PROFILES,
  type NoiseChannel,
  type NoiseLevel,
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
    <fieldset className="m-0 grid gap-2 border-0 p-0">
      <legend className="mb-1.5 font-display text-lg font-bold">3. Noise</legend>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        {NOISE_PROFILES.map((p) => (
          <label key={p.value} className="opt justify-center py-1.5 text-center">
            <input type="radio" name="noise" value={p.value} checked={p.value === value.profile} onChange={() => onChange({ ...value, profile: p.value })} className="sr-only" />
            <b className="font-display text-sm leading-tight font-bold sm:text-[15px]">{p.label}</b>
          </label>
        ))}
      </div>

      {/* Channels, each with its own level: only shown for Custom */}
      {value.profile === "custom" && (
        <fieldset className="m-0 grid gap-1 rounded-xl border-2 border-opt-line bg-opt p-3 motion-safe:animate-rise">
          <legend className="sr-only">Custom channels</legend>
          {NOISE_CHANNELS.map((c) => {
            const picked = find(c.value);
            return (
              <div key={c.value} className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg px-1 py-1">
                <label className="flex flex-1 cursor-pointer items-center gap-2">
                  <input type="checkbox" checked={!!picked} onChange={() => toggle(c.value)} className="size-4" />
                  <span>
                    <b className="font-bold">{c.label}</b> <span className="text-sm text-ink-soft">{c.description}</span>
                  </span>
                </label>
                {picked && (
                  <select
                    aria-label={`${c.label} level`}
                    value={picked.level}
                    onChange={(e) => setLevel(c.value, e.target.value as NoiseLevel)}
                    className="h-8 rounded-lg border-2 border-opt-line bg-paper px-2 text-sm text-ink"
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
          {value.channels.length === 0 && <small className="font-semibold text-bad">Tick at least one channel.</small>}
        </fieldset>
      )}

      <small className="text-ink-soft">Illustrative device profiles, simulated with Qiskit Aer.</small>
    </fieldset>
  );
}
