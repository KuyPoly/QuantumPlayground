// Why a BV circuit does or doesn't read the secret. No quantum numbers here: the input qubits are only
// ever in one of four states, and each op moves between them (H · H = I, the oracle flips signs).

import type { BvOp } from "./store";

/**
 * zero:   plain |0…0⟩        spread: every code, no signs
 * phases: every code, sign (−1)^(s·x)   secret: exactly |s⟩
 */
type Stage = "zero" | "spread" | "phases" | "secret";

const NEXT: Record<Stage, Record<"h_all" | "oracle", Stage>> = {
  zero: { h_all: "spread", oracle: "zero" }, // oracle on plain bits: one overall sign, invisible
  spread: { h_all: "zero", oracle: "phases" },
  phases: { h_all: "secret", oracle: "spread" }, // a second call flips the same signs back
  secret: { h_all: "phases", oracle: "secret" },
};

/** What went to waste, keyed by "stage:op". */
const WASTE: Record<string, string> = {
  "zero:oracle": "An oracle call on plain bits only adds one overall sign, and no measurement can see that. It needs H all first.",
  "secret:oracle": "An oracle call on plain bits only adds one overall sign, and no measurement can see that.",
  "spread:h_all": "Two H's in a row cancel out (H · H = I), so the spread was undone.",
  "phases:oracle": "A second oracle call flipped the same signs back, so the secret's pattern was erased.",
  "secret:h_all": "An extra H after the code appeared turned it back into signs.",
};

export interface Verdict {
  /** True when the circuit reads the secret, even with extra steps. */
  works: boolean;
  title: string;
  reason: string;
}

export function explain(allOps: BvOp[]): Verdict {
  const ops = allOps.filter((op): op is "h_all" | "oracle" => op !== "measure");
  const calls = ops.filter((op) => op === "oracle").length;

  let stage: Stage = "zero";
  let waste = "";
  for (const op of ops) {
    waste ||= WASTE[`${stage}:${op}`] ?? ""; // the first wasted step is the one to fix
    stage = NEXT[stage][op];
  }

  if (stage === "secret") {
    const extra = ops.length > 3;
    return {
      works: true,
      title: extra ? "This still reads the secret" : "This reads the secret",
      reason: extra
        ? `The extra steps cancel out, so it acts like H all, Oracle, H all.${calls > 1 ? ` It just costs ${calls} questions instead of 1.` : ""}`
        : "H all spreads, the oracle signs every code, and the second H turns the signs into s.",
    };
  }

  if (calls === 0)
    return { works: false, title: "You never asked the oracle", reason: "Only the oracle knows the secret. Without it the circuit can't learn anything about s." };

  if (stage === "phases")
    return { works: false, title: "The secret is still in the signs", reason: "Every code has the same chance; only the signs differ, and a measurement can't see signs. One H all now turns them into the code." };

  return {
    works: false,
    title: stage === "zero" ? "This reads 0…0, not the secret" : "Every code is equally likely",
    reason: waste || "The oracle's signs never got turned into bits.",
  };
}
