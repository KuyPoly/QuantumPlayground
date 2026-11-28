// Pick who competes: you, the classical bot and/or the quantum algorithm.

import { MATCH_TYPES, type MatchType } from "../types";

interface Props {
  value: MatchType;
  onChange: (value: MatchType) => void;
}

export default function MatchSelect({ value, onChange }: Props) {
  return (
    <fieldset className="m-0 border-0 p-0">
      <legend className="mb-1.5 font-display text-lg font-bold">1. Who plays?</legend>
      <div className="grid grid-cols-3 gap-2">
        {MATCH_TYPES.map((m) => (
          <label key={m.value} className="opt">
            <input type="radio" name="match" value={m.value} checked={m.value === value} onChange={() => onChange(m.value)} className="sr-only" />
            <b className="font-display text-sm leading-tight font-bold sm:text-base">{m.label}</b>
            <span className="hidden text-[13px] leading-snug text-ink-soft sm:block">{m.description}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
