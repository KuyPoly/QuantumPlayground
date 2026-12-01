// QFT: play a tune out loud (Web Audio API). Each note k becomes a sine tone of k × BASE_HZ (110 Hz = A2),
// as if the N samples were played in 1/BASE_HZ seconds: a wave that repeats k times becomes a k × 110 Hz tone.
// Follows the game's Sound on/off setting and never throws.

import { isSoundOn } from "../../shared/ui/audio";
import { BASE_HZ } from "./tunes";

export { BASE_HZ };

/** Seconds a tune plays for. */
export const TUNE_SECONDS = 1.6;

/** The tone of note k in Hz. */
export const noteHz = (k: number) => k * BASE_HZ;

let ctx: AudioContext | null = null;
let playing: { stop: () => void } | null = null;

/** Stop the tune that is playing, if any. */
export function stopTune(): void {
  playing?.stop();
  playing = null;
}

/**
 * Play the notes together (a chord) for TUNE_SECONDS, with a short fade in and out.
 * Calls onEnd when it finishes or is stopped. Returns false when sound is off or audio is unavailable.
 */
export function playTune(notes: number[], onEnd?: () => void): boolean {
  stopTune();
  if (!isSoundOn() || notes.length === 0) return false;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === "suspended") void ctx.resume();
    const now = ctx.currentTime;
    const end = now + TUNE_SECONDS;
    const gain = ctx.createGain();
    const peak = 0.12 / notes.length; // same loudness for 1 note or 3
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.05);
    gain.gain.setValueAtTime(peak, end - 0.25);
    gain.gain.linearRampToValueAtTime(0, end);
    gain.connect(ctx.destination);

    const oscs = notes.map((k) => {
      const osc = ctx!.createOscillator();
      osc.type = "sine";
      osc.frequency.value = noteHz(k);
      osc.connect(gain);
      osc.start(now);
      osc.stop(end);
      return osc;
    });

    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      if (playing === handle) playing = null;
      onEnd?.();
    };
    const handle = {
      stop: () => {
        oscs.forEach((o) => {
          try {
            o.stop();
          } catch {
            // already stopped
          }
        });
        gain.disconnect();
        finish();
      },
    };
    oscs[0].onended = finish;
    playing = handle;
    return true;
  } catch {
    return false; // no audio device or autoplay blocked
  }
}
