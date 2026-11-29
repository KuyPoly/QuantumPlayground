// BV, You vs Quantum: crack the code the classical way. Pick bits, ask the oracle (it answers s·x mod 2),
// then type your guess. Every question counts as one step.

import { useState, type CSSProperties, type FormEvent } from "react";
import type { Question } from "../store";

interface Props {
  n: number;
  questions: Question[];
  onAsk: (query: string) => void;
  onGuess: (code: string) => void;
  /** You vs Bot vs Quantum: the bot's questions so far. */
  bot?: Question[];
}

const LAB = "font-display text-[13px] font-semibold text-ink-soft";

export default function QuestionPanel({ n, questions, onAsk, onGuess, bot }: Props) {
  const [query, setQuery] = useState("0".repeat(n));
  const [guess, setGuess] = useState("");
  const cols = { gridTemplateColumns: `repeat(${n}, minmax(0, 48px))` } as CSSProperties;
  const ready = guess.length === n && /^[01]+$/.test(guess);

  const flip = (i: number) => setQuery(query.slice(0, i) + (query[i] === "1" ? "0" : "1") + query.slice(i + 1));
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (ready) onGuess(guess);
  };

  return (
    <div className="flex w-full max-w-2xl flex-col gap-5 self-center">
      <div className="flex flex-col items-center gap-2">
        <span className={LAB}>Pick the bits to ask about</span>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <div className="grid gap-1.5" style={cols} role="group" aria-label="Question bits">
            {[...query].map((bit, i) => (
              <button
                key={i}
                className={`grid h-12 place-items-center rounded-xl border-3 font-mono text-xl font-bold transition duration-150 ease-out active:translate-y-[3px] ${bit === "1" ? "border-gold-d bg-gold text-ink" : "border-wood-d bg-plank text-ink-soft"}`}
                onClick={() => flip(i)}
                aria-label={`Qubit ${n - 1 - i}: ${bit === "1" ? "asked" : "not asked"}`}
                aria-pressed={bit === "1"}
              >
                {bit}
              </button>
            ))}
          </div>
          <button className="btn pri" onClick={() => onAsk(query)}>
            Ask
          </button>
        </div>
        <p className="m-0 text-center text-[13px] text-ink-soft">The oracle answers 1 if the secret has an odd number of 1s among the bits you picked.</p>
      </div>

      <QuestionList label={questions.length === 0 ? "No questions yet" : `Your questions: ${questions.length}`} questions={questions} />
      {bot && <QuestionList label={`Bot's questions: ${bot.length} of ${n} · it checks one bit after each of yours`} questions={bot} />}

      <form className="flex flex-wrap items-center justify-center gap-3" onSubmit={submit}>
        <label className={LAB} htmlFor="bv-guess">
          Your guess
        </label>
        <input
          id="bv-guess"
          className="h-11 w-[calc(var(--n)*1ch+2.5rem)] rounded-xl border-3 border-wood-d bg-paper px-3 font-mono text-xl font-bold tracking-[0.2em] text-ink"
          style={{ "--n": n * 1.25 } as CSSProperties}
          value={guess}
          onChange={(e) => setGuess(e.target.value.replace(/[^01]/g, "").slice(0, n))}
          placeholder={"0".repeat(n)}
          inputMode="numeric"
          autoComplete="off"
          aria-describedby="bv-guess-hint"
        />
        <button className="btn pri" type="submit" disabled={!ready}>
          Lock in guess
        </button>
        <span id="bv-guess-hint" className="sr-only">
          {n} digits, 0 or 1
        </span>
      </form>
    </div>
  );
}

function QuestionList({ label, questions }: { label: string; questions: Question[] }) {
  return (
    <div className="flex flex-col gap-2">
      <span className={LAB}>{label}</span>
      {questions.length > 0 && (
        <ol className="m-0 flex list-none flex-wrap gap-2 p-0" aria-label={label}>
          {questions.map((q, i) => (
            <li key={i} className="flex items-center gap-2 rounded-lg bg-paper/70 px-2.5 py-1 font-mono text-sm motion-safe:animate-rise">
              <span className="text-ink-soft">{q.query}</span>
              <b className={`grid size-6 place-items-center rounded-md ${q.answer ? "bg-gold text-ink" : "bg-plank text-ink-soft"}`}>{q.answer}</b>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
