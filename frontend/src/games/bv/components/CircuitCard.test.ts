import { describe, expect, it } from "vitest";
import { qiskitCode } from "./CircuitCard";

describe("BV Qiskit code", () => {
  it("writes one call per op, with the secret when it is shown", () => {
    const code = qiskitCode(7, ["h_all", "oracle", "h_all", "measure"], "1011001");
    expect(code).toContain('secret = "1011001"');
    expect(code.split("\n").slice(-4)).toEqual(["h_all(qc)", "oracle(qc)", "h_all(qc)", "qc.measure(range(n), range(n))"]);
  });

  it("never prints a hidden secret", () => {
    expect(qiskitCode(7, [], null)).toContain('secret = "..."');
  });
});
