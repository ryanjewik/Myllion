// Every sound is made here with the Web Audio API, so there are no audio files to load.
import { austin } from "./austin";

let ac: AudioContext | null = null;
let master: GainNode;
let music: GainNode;
let muted = false;
let timer: ReturnType<typeof setInterval> | undefined;

/** Browsers only allow sound after a click, so call this from one. */
export function unlock(): void {
  if (!ac) {
    ac = new AudioContext();
    master = ac.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ac.destination);
    music = ac.createGain();
    music.gain.value = 0.3;
    music.connect(master);
  }
  void ac.resume();
}

export function setMuted(value: boolean): void {
  muted = value;
  if (ac) master.gain.setTargetAtTime(value ? 0 : 0.5, ac.currentTime, 0.02);
}

const SEMITONES: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
/** "A4" -> 440. Takes "C#5" and "Bb4" too. */
function pitch(note: string): number {
  const midi = SEMITONES[note[0]] + (note.includes("#") ? 1 : note.includes("b") ? -1 : 0) + 12 * (Number(note.at(-1)) + 1);
  return 440 * 2 ** ((midi - 69) / 12);
}

interface Tone {
  freq: number;
  to?: number;
  at?: number;
  dur?: number;
  vol?: number;
  type?: OscillatorType;
  lowpass?: number;
  /** Stay loud for the whole note instead of fading like a plucked string. */
  held?: boolean;
  out?: AudioNode;
}
function tone({ freq, to, at = ac?.currentTime ?? 0, dur = 0.15, vol = 0.2, type = "square", lowpass = 3200, held, out }: Tone): void {
  if (!ac) return;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  const filter = ac.createBiquadFilter();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, at);
  if (to) osc.frequency.exponentialRampToValueAtTime(to, at + dur * 0.8);
  filter.type = "lowpass";
  filter.frequency.value = lowpass;
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(vol, at + 0.006);
  if (held) gain.gain.setValueAtTime(vol, at + dur * 0.75);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  osc.connect(filter).connect(gain).connect(out ?? master);
  osc.start(at);
  osc.stop(at + dur + 0.02);
}

export const sfx = {
  key: () => tone({ freq: 900 + Math.random() * 250, dur: 0.03, vol: 0.05 }),
  click: () => tone({ freq: 520, to: 780, dur: 0.09, vol: 0.14 }),
  tick: () => tone({ freq: 1200, dur: 0.05, vol: 0.14 }),
  reject: () => {
    tone({ freq: 190, to: 120, dur: 0.2, vol: 0.22 });
  },
  suggest: () => {
    tone({ freq: 660, dur: 0.08, vol: 0.12 });
    tone({ freq: 880, at: (ac?.currentTime ?? 0) + 0.09, dur: 0.12, vol: 0.12 });
  },
  cross: (tier: number) => tone({ freq: pitch(austin.scale[tier]), dur: 0.12, vol: 0.18 }),
  land: (tier: number) => {
    const now = ac?.currentTime ?? 0;
    // Rarer answers get a longer run of notes.
    austin.scale.slice(0, tier + 1).forEach((n, i) => {
      tone({ freq: pitch(n), at: now + i * 0.07, dur: 0.22, vol: 0.2 });
      if (tier === 5) tone({ freq: pitch(n) * 1.5, at: now + 0.45 + i * 0.06, dur: 0.35, vol: 0.12, type: "triangle" });
    });
  },
  miss: () => {
    const now = ac?.currentTime ?? 0;
    [330, 262, 196].forEach((freq, i) => tone({ freq, to: freq * 0.94, at: now + i * 0.17, dur: 0.24, vol: 0.18 }));
  },
};

/** A lead note that bends up into pitch, like a steel guitar. */
function twang(freq: number, at: number, dur: number): void {
  tone({ freq: freq * 0.92, to: freq, at, dur: dur + 0.12, vol: 0.24, type: "sawtooth", lowpass: 1800, out: music });
}

/** A burst of static: a snare, or a kick when it's low. */
function drum(at: number, kind: string): void {
  if (!ac) return;
  if (kind === "k") return tone({ freq: 150, to: 45, at, dur: 0.14, vol: 0.6, type: "sine", out: music });
  const length = Math.floor(ac.sampleRate * 0.09);
  const buffer = ac.createBuffer(1, length, ac.sampleRate);
  buffer.getChannelData(0).forEach((_, i, data) => {
    data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 2;
  });
  const source = ac.createBufferSource();
  const gain = ac.createGain();
  source.buffer = buffer;
  gain.gain.value = 0.35;
  source.connect(gain).connect(music);
  source.start(at);
}

/** Two square waves a hair apart, like a brass section on an old console. */
function brass(freq: number, at: number, dur: number): void {
  tone({ freq, at, dur, vol: 0.2, lowpass: 2600, held: true, out: music });
  tone({ freq: freq * 1.006, at, dur, vol: 0.12, lowpass: 2600, held: true, out: music });
}

export interface Tune {
  /** Seconds per step. */
  step: number;
  /** One entry per step: a note, "-" to hold it, or "." for silence. "F4:3" is short for "F4 - -". */
  lead: string;
  bass: string;
  /** "k" kick, "s" snare, "." nothing. */
  drums?: string;
}

export function stopMusic(): void {
  clearInterval(timer);
}

const steps = (part: string) =>
  part
    .trim()
    .split(/\s+/)
    .flatMap((entry) => {
      const [note, count = "1"] = entry.split(":");
      return [note, ...Array<string>(Number(count) - 1).fill(note === "." ? "." : "-")];
    });

function play(tune: Tune, voice: typeof twang, wait = 0.1, onEnd?: () => void): void {
  if (!ac) return;
  stopMusic();
  const [lead, bass, drums] = [tune.lead, tune.bass, tune.drums ?? "."].map(steps);
  let step = 0;
  let next = ac.currentTime + wait;
  const length = (notes: string[], i: number) => {
    let n = 1;
    while (notes[i + n] === "-") n++;
    return n * tune.step;
  };
  // Queue notes slightly early: timers drift, the audio clock doesn't.
  timer = setInterval(() => {
    if (!ac) return;
    if (next < ac.currentTime) next = ac.currentTime + 0.05; // the tab was in the background
    while (next < ac.currentTime + 0.3) {
      if (onEnd && step === lead.length) return onEnd();
      const i = step % lead.length;
      const j = step % bass.length;
      const beat = drums[step % drums.length];
      if (/[A-G]/.test(lead[i])) voice(pitch(lead[i]), next, length(lead, i));
      if (/[A-G]/.test(bass[j])) tone({ freq: pitch(bass[j]), at: next, dur: length(bass, j) + 0.05, vol: 0.4, type: "triangle", out: music });
      if (beat !== ".") drum(next, beat);
      next += tune.step;
      step++;
    }
  }, 100);
}

export const startMusic = () => play(austin.tune, twang);

/** Plays once at the end of the trip, then the usual tune comes back. */
export const playFightSong = () => play(austin.fightSong, brass, 0.25, () => play(austin.tune, twang, 1.2));
