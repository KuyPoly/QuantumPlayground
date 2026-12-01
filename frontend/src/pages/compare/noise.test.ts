import { describe, expect, it } from "vitest";
import { CHART, curvePoints, tolerance, xFor, yFor } from "./noise";

describe("noise chart maths", () => {
  it("log x axis: 0.0001 at the left edge, 0.1 at the right, each ×10 the same width", () => {
    expect(xFor(0.0001)).toBeCloseTo(CHART.pad);
    expect(xFor(0.1)).toBeCloseTo(CHART.width - CHART.pad);
    expect(xFor(0.01) - xFor(0.001)).toBeCloseTo(xFor(0.001) - xFor(0.0001));
  });

  it("y axis: 100% at the top, 0% at the bottom", () => {
    expect(yFor(1)).toBe(CHART.pad);
    expect(yFor(0)).toBe(CHART.height - CHART.pad);
  });

  it("curve points: one x,y pair per error rate", () => {
    expect(curvePoints({ eps: [0.0001, 0.1], success: [1, 0] })).toBe("44.0,44.0 556.0,256.0");
  });

  it("tolerance: the largest error rate that still keeps 50% success", () => {
    expect(tolerance({ eps: [0.0001, 0.001, 0.01, 0.1], success: [0.99, 0.9, 0.6, 0.2] })).toBe(0.01);
    expect(tolerance({ eps: [0.0001], success: [0.3] })).toBeNull();
  });
});