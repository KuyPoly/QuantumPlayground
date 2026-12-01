// Noise tab data: the backend's noise sweep (GET /api/noise) and the maths that places it on the chart.

import { api } from "../../shared/api/client";
import type { GameId, NoiseChannel } from "../../shared/types";

/** Same shape as the backend's NoiseSweep (engine/noise_sweep.py). */
export interface NoiseSweep {
  alg: GameId;
  n: number;
  channel: NoiseChannel;
  gates: number; // gates in the circuit after transpiling to u + cx
  ideal: number; // success rate with no noise
  eps: number[]; // 13 error rates, from 0.0001 to 0.1
  success: number[]; // success rate at each error rate
}

// Curves already asked for in this browser tab: switching back is instant, and the same curve is never requested twice.
const cache = new Map<string, Promise<NoiseSweep>>();

/** Ask the backend for one curve (or reuse the earlier request). The first call can take a minute for deep circuits. */
export function loadNoiseSweep(alg: GameId, n: number, channel: NoiseChannel): Promise<NoiseSweep> {
  const key = `${alg}-${n}-${channel}`;
  let pending = cache.get(key);
  if (!pending) {
    pending = api.get<NoiseSweep>(`/noise?alg=${alg}&n=${n}&channel=${channel}`);
    pending.catch(() => cache.delete(key)); // a failed request may be tried again
    cache.set(key, pending);
  }
  return pending;
}

/** A chart's size in SVG units; pad leaves room around the edges for the axis labels. */
export type ChartBox = { width: number; height: number; pad: number };

/** Default chart size. Smaller charts pass their own ChartBox to the functions below. */
export const CHART: ChartBox = { width: 600, height: 300, pad: 44 };

const LOG_MIN = -4; // log10(0.0001), the smallest error rate
const LOG_MAX = -1; // log10(0.1), the largest error rate

/** Error rate → x position. Log scale: each ×10 step gets the same width. */
export function xFor(eps: number, chart: ChartBox = CHART): number {
  const t = (Math.log10(eps) - LOG_MIN) / (LOG_MAX - LOG_MIN); // 0 at the left, 1 at the right
  return chart.pad + t * (chart.width - 2 * chart.pad);
}

/** Success rate (0 to 1) → y position. SVG y grows downwards, so 100% is at the top. */
export function yFor(success: number, chart: ChartBox = CHART): number {
  return chart.height - chart.pad - success * (chart.height - 2 * chart.pad);
}

/** The largest error rate at which the success rate is still at least `threshold` (null if never). */
export function tolerance(sweep: Pick<NoiseSweep, "eps" | "success">, threshold = 0.5): number | null {
  let best: number | null = null;
  for (let i = 0; i < sweep.eps.length; i++) {
    if (sweep.success[i] >= threshold) best = sweep.eps[i];
  }
  return best;
}

/** The curve as SVG polyline points: "x1,y1 x2,y2 …". */
export function curvePoints(sweep: Pick<NoiseSweep, "eps" | "success">, chart: ChartBox = CHART): string {
  return sweep.eps.map((e, i) => `${xFor(e, chart).toFixed(1)},${yFor(sweep.success[i], chart).toFixed(1)}`).join(" ");
}