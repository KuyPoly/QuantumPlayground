import { describe, expect, it } from "vitest";
import { explain } from "./explain";
import type { BvOp } from "./store";

const ops = (s: string) => (s ? s.split(" ") : []) as BvOp[];

// Checked once against the Qiskit statevector for every order up to 6 ops (backend/app/engine/games/bv.py).
describe("BV explain", () => {
  it("the recipe works, with or without measure", () => {
    expect(explain(ops("h_all oracle h_all")).works).toBe(true);
    expect(explain(ops("h_all oracle h_all measure")).works).toBe(true);
  });

  it.each([
    ["", "You never asked the oracle"],
    ["h_all h_all measure", "You never asked the oracle"],
    ["oracle h_all measure", "Every code is equally likely"],
    ["h_all oracle measure", "The secret is still in the signs"],
    ["h_all h_all oracle h_all", "Every code is equally likely"],
    ["h_all oracle oracle h_all", "This reads 0…0, not the secret"],
    ["h_all oracle h_all h_all", "The secret is still in the signs"],
  ])("%s → %s", (list, title) => {
    const v = explain(ops(list));
    expect(v.works).toBe(false);
    expect(v.title).toBe(title);
  });

  it("names the step that wasted the work", () => {
    expect(explain(ops("oracle h_all")).reason).toContain("needs H all first");
    expect(explain(ops("h_all oracle oracle h_all")).reason).toContain("flipped the same signs back");
    expect(explain(ops("h_all h_all oracle h_all")).reason).toContain("H · H = I");
  });

  it("extra steps that cancel still work, and say what they cost", () => {
    // an oracle on |0…0⟩ does nothing, so the leading calls are free no-ops
    expect(explain(ops("oracle oracle h_all oracle h_all")).works).toBe(true);
    const v = explain(ops("h_all oracle oracle oracle h_all"));
    expect(v.works).toBe(true);
    expect(v.reason).toContain("3 questions instead of 1");
  });
});
