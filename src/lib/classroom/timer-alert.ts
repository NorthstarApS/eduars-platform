export type TimerSoundKind = "start" | "pause" | "end" | "alert" | "test";

export type TimerSoundRecord = {
  kind: TimerSoundKind;
  at: number;
  beep: boolean;
  spoken: boolean;
  peak: number;
};

type Listener = (record: TimerSoundRecord) => void;

let audioCtx: AudioContext | null = null;
let analyser: AnalyserNode | null = null;
let lastSound: TimerSoundRecord | null = null;
const listeners = new Set<Listener>();

const CUES: Record<TimerSoundKind, { freq: number; duration: number; gain: number }> = {
  start: { freq: 523.25, duration: 0.18, gain: 0.1 },
  pause: { freq: 392.0, duration: 0.16, gain: 0.09 },
  end: { freq: 659.25, duration: 0.28, gain: 0.12 },
  alert: { freq: 880.0, duration: 0.48, gain: 0.14 },
  test: { freq: 880.0, duration: 0.32, gain: 0.14 },
};

function context(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor = window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  audioCtx = audioCtx ?? new Ctor();
  if (!analyser) {
    analyser = audioCtx.createAnalyser();
    analyser.fftSize = 2048;
    analyser.connect(audioCtx.destination);
  }
  return audioCtx;
}

function notify(record: TimerSoundRecord) {
  lastSound = record;
  if (typeof document !== "undefined") {
    document.documentElement.dataset.timerSound = record.kind;
    document.documentElement.dataset.timerSoundAt = String(record.at);
    document.documentElement.dataset.timerSoundPeak = record.peak.toFixed(4);
    document.documentElement.dataset.timerSoundBeep = record.beep ? "true" : "false";
  }
  for (const listener of listeners) listener(record);
}

export function lastTimerSound(): TimerSoundRecord | null {
  return lastSound;
}

export function subscribeTimerSound(listener: Listener) {
  listeners.add(listener);
  if (lastSound) listener(lastSound);
  return () => {
    listeners.delete(listener);
  };
}

export function readTimerAudioPeak(): number {
  const ctx = context();
  if (!ctx || !analyser) return 0;
  const data = new Uint8Array(analyser.fftSize);
  analyser.getByteTimeDomainData(data);
  let peak = 0;
  for (const value of data) {
    peak = Math.max(peak, Math.abs(value - 128) / 128);
  }
  return peak;
}

export function unlockTimerAudio() {
  const ctx = context();
  if (!ctx) return false;
  if (ctx.state === "suspended") void ctx.resume();
  return ctx.state === "running" || ctx.state === "suspended";
}

function playTone(kind: TimerSoundKind) {
  const ctx = context();
  if (!ctx || !analyser) return false;
  if (ctx.state === "suspended") void ctx.resume();
  const cue = CUES[kind];
  try {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = cue.freq;
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(cue.gain, ctx.currentTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + cue.duration);
    osc.connect(gain);
    gain.connect(analyser);
    osc.start();
    osc.stop(ctx.currentTime + cue.duration + 0.03);
    return true;
  } catch {
    return false;
  }
}

export function playTimerBeep() {
  return playTone("alert");
}

export function speakTimerAlert(text: string, lang: string, on: boolean) {
  if (!on || typeof speechSynthesis === "undefined") return false;
  try {
    speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = lang === "da" ? "da-DK" : lang === "de" ? "de-DE" : lang === "sv" ? "sv-SE" : lang === "nb" ? "nb-NO" : "en-GB";
    speechSynthesis.speak(utterance);
    return true;
  } catch {
    return false;
  }
}

function recordSound(kind: TimerSoundKind, beep: boolean, spoken: boolean) {
  const at = Date.now();
  const initial: TimerSoundRecord = { kind, at, beep, spoken, peak: 0 };
  notify(initial);
  if (typeof window === "undefined") return initial;
  window.setTimeout(() => {
    const peak = readTimerAudioPeak();
    notify({ ...initial, peak });
  }, 60);
  return initial;
}

export function playTimerCue(kind: TimerSoundKind) {
  unlockTimerAudio();
  const beep = playTone(kind);
  return recordSound(kind, beep, false);
}

export function fireTimerAlert(text: string, lang: string, voice: boolean) {
  unlockTimerAudio();
  const beep = playTone("alert");
  const spoken = speakTimerAlert(text, lang, voice);
  recordSound("alert", beep, spoken);
  playTone("end");
  return { beep, spoken };
}
