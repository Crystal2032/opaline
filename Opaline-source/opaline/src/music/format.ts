import type { Motif, Palette } from "./types";

/** Deterministic pseudo-random numbers, so generated details stay stable between runs. */
export function seeded(seed: string) {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return () => {
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };
}

export function formatDuration(seconds: number) {
  const s = Math.max(0, Math.floor(seconds || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h ? `${h}:${String(m).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}` : `${m}:${String(s % 60).padStart(2, "0")}`;
}

export function formatLong(seconds: number) {
  if (seconds < 60) return `${Math.round(seconds)} sec`;
  const h = Math.floor(seconds / 3600);
  const m = Math.round((seconds % 3600) / 60);
  return h ? `${h} hr ${m} min` : `${m} min`;
}

export const compactNumber = (n: number) => new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 }).format(n);

/** "Today", "3 days ago", "2 wk ago", "4 mo ago". */
export function relativeDay(ms: number, now = Date.now()) {
  const days = Math.floor((now - ms) / 86_400_000);
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days} days ago`;
  if (days < 30) return `${Math.floor(days / 7)} wk ago`;
  if (days < 365) return `${Math.floor(days / 30)} mo ago`;
  return `${Math.floor(days / 365)} yr ago`;
}

/** "FLAC · 24-bit / 96 kHz", "MP3 · 320 kbps". */
export function formatAudio(codec?: string | null, sampleRate?: number | null, bitDepth?: number | null, bitrate?: number | null) {
  if (!codec) return undefined;
  const lossless = ["FLAC", "WAV", "ALAC"].includes(codec);
  const khz = sampleRate ? `${+(sampleRate / 1000).toFixed(1)} kHz` : "";
  if (lossless && bitDepth) return `${codec} · ${bitDepth}-bit${khz ? ` / ${khz}` : ""}`;
  if (bitrate) return `${codec} · ${bitrate} kbps`;
  return khz ? `${codec} · ${khz}` : codec;
}

const MOTIFS: Motif[] = ["haze", "horizon", "bloom", "fold", "type", "blinds"];
export const motifFor = (seed: string): Motif => MOTIFS[Math.floor(seeded(seed)() * MOTIFS.length)];

/** A soft three-colour palette derived from a name, for items without artwork. */
export function paletteFor(seed: string): Palette {
  const rand = seeded(seed);
  const base = rand() * 360;
  const hsl = (h: number, s: number, l: number) => {
    const a = (s * Math.min(l, 1 - l)) / 100;
    const f = (n: number) => {
      const k = (n + h / 30) % 12;
      const c = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
      return Math.round(c * 255).toString(16).padStart(2, "0");
    };
    return `#${f(0)}${f(8)}${f(4)}`;
  };
  return [hsl(base, 34, 0.8), hsl(base + 40 + rand() * 40, 30, 0.82), hsl(base - 70 - rand() * 50, 28, 0.84)];
}

export const playlistUpdatedLabel = (updated?: string | number) =>
  updated === undefined ? "" : typeof updated === "number" ? relativeDay(updated).toLowerCase() : updated.toLowerCase();
