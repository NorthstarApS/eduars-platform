let audioCtx: AudioContext | null = null;

function context(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor = window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  audioCtx = audioCtx ?? new Ctor();
  return audioCtx;
}

export function unlockTimerAudio() {
  const ctx = context();
  if (!ctx) return false;
  if (ctx.state === "suspended") void ctx.resume();
  return ctx.state === "running" || ctx.state === "suspended";
}

export function playTimerBeep() {
  const ctx = context();
  if (!ctx) return false;
  if (ctx.state === "suspended") void ctx.resume();
  try {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = 880;
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.12, ctx.currentTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.45);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.48);
    return true;
  } catch {
    return false;
  }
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

export function fireTimerAlert(text: string, lang: string, voice: boolean) {
  const beep = playTimerBeep();
  const spoken = speakTimerAlert(text, lang, voice);
  return { beep, spoken };
}
