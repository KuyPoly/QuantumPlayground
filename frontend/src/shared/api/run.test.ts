import { describe, expect, it } from "vitest";
import { ApiError } from "./client";
import { isOffline, toRequestNoise } from "./run";

describe("toRequestNoise", () => {
  it("drops channels unless the profile is custom", () => {
    const channels = [{ type: "bit-flip" as const, level: "high" as const }];
    expect(toRequestNoise({ profile: "noisy", channels })).toEqual({ profile: "noisy", channels: [] });
    expect(toRequestNoise({ profile: "custom", channels })).toEqual({ profile: "custom", channels });
  });
});

describe("isOffline", () => {
  it("treats network errors and proxy 502/503/504 as offline", () => {
    expect(isOffline(new TypeError("Failed to fetch"))).toBe(true);
    expect(isOffline(new ApiError(502, "Bad Gateway"))).toBe(true);
  });
  it("keeps real backend errors", () => {
    expect(isOffline(new ApiError(422, "bad request"))).toBe(false);
    expect(isOffline(new ApiError(501, "not built"))).toBe(false);
  });
});