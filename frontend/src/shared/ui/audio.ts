// Sound effects (Web Audio API). Quiet, optional, and never throws.

const KEY = "qp.sound";
let ctx: AudioContext | null = null;

let soundOn = (() => {
  try {
    return localStorage.getItem(KEY) !== "off";
  } catch {
    return true;
  }
})();

export function isSoundOn(): boolean {
  return soundOn;
}

export function setSoundOn(on: boolean): void {
  soundOn = on;
  try {
    localStorage.setItem(KEY, on ? "on" : "off");
  } catch {
    // storage blocked: keep the setting for this page only
  }
}

/** Play one short beep. */
export function tone(freq: number, dur = 0.12, type: OscillatorType = "sine", vol = 0.05): void {
  if (!soundOn) return;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === "suspended") void ctx.resume();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(vol, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + dur + 0.02);
  } catch {
    // no audio device or autoplay blocked
  }
}

export const sfx = {
  click: () => tone(520, 0.05, "triangle", 0.03),
  good: () => tone(880, 0.18, "sine", 0.05),
  bad: () => tone(180, 0.22, "square", 0.03),
};
