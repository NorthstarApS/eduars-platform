export type VideoPause = { id: string; atSec: number; question: string };

export function parseYouTubeId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  if (/^[\w-]{11}$/.test(trimmed)) return trimmed;
  try {
    const url = new URL(trimmed);
    if (url.hostname.includes("youtu.be")) {
      const id = url.pathname.split("/").filter(Boolean)[0];
      return id && /^[\w-]{11}$/.test(id) ? id : null;
    }
    if (url.hostname.includes("youtube.com")) {
      const v = url.searchParams.get("v");
      if (v && /^[\w-]{11}$/.test(v)) return v;
      const parts = url.pathname.split("/");
      const embed = parts[parts.indexOf("embed") + 1];
      if (embed && /^[\w-]{11}$/.test(embed)) return embed;
    }
  } catch {
    return null;
  }
  return null;
}

export function pauseNear(pauses: VideoPause[], sec: number, windowSec = 0.4): VideoPause | null {
  return pauses.find((p) => Math.abs(p.atSec - sec) < windowSec) ?? null;
}

export function nextPause(pauses: VideoPause[], currentSec: number): VideoPause | null {
  const upcoming = pauses
    .filter((p) => p.atSec > currentSec + 0.15)
    .sort((a, b) => a.atSec - b.atSec);
  return upcoming[0] ?? null;
}
