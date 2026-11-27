// Pick the number of qubits (n). The search space is N = 2^n.

import { QUBITS } from "../types";

interface Props {
  value: number;
  onChange: (value: number) => void;
}

export default function QubitPicker({ value, onChange }: Props) {
  return (
    <label className="field">
      <span className="field__label">
        Qubits: <strong>{value}</strong> (N = {2 ** value})
      </span>
      <input
        type="range"
        min={QUBITS.min}
        max={QUBITS.max}
        step={1}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </label>
  );
}
