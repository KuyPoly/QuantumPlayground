import { describe, expect, it } from "vitest";
import { collapse, toTokens } from "./circuit";

describe("collapse", () => {
  it("folds a repeated pair", () => {
    const ops = Array(5).fill(["Oracle", "Diffuser"]).flat();
    expect(collapse(["H", ...ops, "Measure"])).toEqual(["H", "(Oracle · Diffuser) × 5", "Measure"]);
  });

  it("folds a repeated single label", () => {
    expect(collapse(Array(6).fill("H"))).toEqual(["H × 6"]);
  });

  it("leaves short runs alone", () => {
    const ops = ["Oracle", "Diffuser", "Oracle", "Diffuser", "Oracle"];
    expect(collapse(ops)).toEqual(ops);
  });

  it("handles mixed runs and an empty list", () => {
    expect(collapse(["A", "B", "B", "B", "B", "C"])).toEqual(["A", "B × 4", "C"]);
    expect(collapse([])).toEqual([]);
  });
});

describe("toTokens", () => {
  it("maps labels and highlights the active op", () => {
    expect(toTokens(["h_all", "oracle", "measure"], { h_all: "H ⊗ 7", oracle: "Oracle", measure: "Measure" }, "measure")).toEqual([
      { label: "H ⊗ 7" },
      { label: "Oracle" },
      { label: "Measure", on: true },
    ]);
  });

  it("falls back to the op id when no label is given", () => {
    expect(toTokens(["swap"], {})).toEqual([{ label: "swap" }]);
  });
});
