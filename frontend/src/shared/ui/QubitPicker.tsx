// Pick the number of qubits (n). The search space is N = 2^n.

import { QUBITS } from "../types";

interface Props {
  value: number;
  onChange: (value: number) => void;
}

const OPTIONS = Array.from({ length: QUBITS.max - QUBITS.min + 1 }, (_, i) => QUBITS.min + i);

export default function QubitPicker({ value, onChange }: Props) {
  return (
    <fieldset className="m-0 border-0 p-0">
      <legend className="mb-1.5 font-display text-lg font-bold">2. How many qubits?</legend>
      <div className="grid grid-cols-4 gap-2">
        {OPTIONS.map((n) => (
          <label key={n} className="opt items-center text-center">
            <input type="radio" name="qubits" value={n} checked={n === value} onChange={() => onChange(n)} className="sr-only" />
            <b className="font-display text-xl leading-tight font-bold sm:text-lg">
              {n}
              <span className="hidden sm:inline"> qubits</span>
            </b>
            <span className="font-math text-[13px] text-ink-soft">N = {2 ** n}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
