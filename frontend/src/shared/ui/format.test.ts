import { describe, expect, it } from "vitest";
import { bin, deg, pct, signed } from "./format";

describe("format", () => {
  it("pct", () => {
    expect(pct(1)).toBe("100%");
    expect(pct(0.99996)).toBe("100%");
    expect(pct(0.0005)).toBe("0.05%");
    expect(pct(0)).toBe("0.0%");
    expect(pct(0.1234)).toBe("12.3%");
  });

  it("deg", () => {
    expect(deg(Math.PI / 2)).toBe("90.00°");
  });

  it("signed uses a real minus sign", () => {
    expect(signed(-0.5)).toBe("−0.500");
    expect(signed(0.25, 2)).toBe("0.25");
  });

  it("bin pads to n bits", () => {
    expect(bin(5, 4)).toBe("0101");
    expect(bin(0, 7)).toBe("0000000");
  });
});
