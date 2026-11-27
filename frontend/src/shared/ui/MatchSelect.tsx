// Pick who competes: you, the classical bot and/or the quantum algorithm.

import { MATCH_TYPES, type MatchType } from "../types";

interface Props {
  value: MatchType;
  onChange: (value: MatchType) => void;
}

export default function MatchSelect({ value, onChange }: Props) {
  return (
    <fieldset className="field">
      <legend>Match</legend>
      <div className="choice-list">
        {MATCH_TYPES.map((m) => (
          <label key={m.value} className={`choice ${m.value === value ? "is-selected" : ""}`}>
            <input
              type="radio"
              name="match"
              value={m.value}
              checked={m.value === value}
              onChange={() => onChange(m.value)}
            />
            <strong>{m.label}</strong>
            <span>{m.description}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
