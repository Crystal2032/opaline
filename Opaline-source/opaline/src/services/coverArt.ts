// Album artwork. Real cover images are used as they are; anything without
// one gets generated artwork: soft-focus, photographic rather than illustrative.

import { seeded } from "@/music/format";
import type { CoverSpec } from "@/music/types";
import { extractFromCanvas, hexToRgb, luminance, type RGB } from "./palette";

export interface Cover {
  url: string;
  palette: RGB[];
}

const SIZE = 600;
const cache = new Map<string, Cover>();
const pending = new Map<string, Promise<Cover>>();
const listeners = new Set<() => void>();

let fontsReady: Promise<unknown> | null = null;
const ensureFonts = () =>
  (fontsReady ??= Promise.race([
    Promise.all([
      document.fonts.load('italic 80px "Instrument Serif"'),
      document.fonts.load('80px "Instrument Serif"'),
      document.fonts.load('500 20px "Geist"'),
    ]),
    new Promise((r) => setTimeout(r, 1500)),
  ]).catch(() => undefined));

export const getCover = (key: string) => cache.get(key);

export function subscribeCovers(fn: () => void) {
  listeners.add(fn);
  return () => void listeners.delete(fn);
}

// Render one cover per frame so a page full of artwork never blocks input.
const queue: (() => void)[] = [];
let draining = false;
function drain() {
  if (draining) return;
  draining = true;
  const step = () => {
    const job = queue.shift();
    if (!job) {
      draining = false;
      return;
    }
    job();
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

const images = new Map<string, Cover>();

/** A real cover image. Its palette was measured when the library was scanned. */
export function imageCover(spec: CoverSpec & { image: string }): Cover {
  let cover = images.get(spec.key);
  if (!cover) {
    cover = { url: spec.image, palette: spec.palette.map(hexToRgb) };
    images.set(spec.key, cover);
  }
  return cover;
}

export function loadCover(spec: CoverSpec): Promise<Cover> {
  if (spec.image) return Promise.resolve(imageCover({ ...spec, image: spec.image }));
  const hit = cache.get(spec.key);
  if (hit) return Promise.resolve(hit);
  let job = pending.get(spec.key);
  if (!job) {
    job = ensureFonts().then(
      () =>
        new Promise<Cover>((resolve) => {
          queue.push(() => {
            const canvas = render(spec);
            const cover = { url: canvas.toDataURL("image/jpeg", 0.9), palette: extractFromCanvas(canvas) };
            cache.set(spec.key, cover);
            listeners.forEach((l) => l());
            resolve(cover);
          });
          drain();
        }),
    );
    pending.set(spec.key, job);
  }
  return job;
}

// ---------------------------------------------------------------------------

type Ctx = CanvasRenderingContext2D;

let noise: HTMLCanvasElement | null = null;
function noiseTile() {
  if (noise) return noise;
  noise = document.createElement("canvas");
  noise.width = noise.height = 160;
  const ctx = noise.getContext("2d")!;
  const img = ctx.createImageData(160, 160);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 128 + (Math.random() - 0.5) * 120;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return noise;
}

const rgba = ([r, g, b]: RGB, a: number) => `rgba(${r | 0},${g | 0},${b | 0},${a})`;
const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const WHITE: RGB = [255, 255, 255];
const INK: RGB = [30, 27, 36];

/** A soft elliptical light, drawn with a radial gradient (no blur filter needed). */
function glow(ctx: Ctx, x: number, y: number, rx: number, ry: number, color: RGB, alpha: number, rotation = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.scale(1, ry / rx);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
  g.addColorStop(0, rgba(color, alpha));
  g.addColorStop(0.45, rgba(color, alpha * 0.6));
  g.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = g;
  ctx.fillRect(-rx, -rx, rx * 2, rx * 2);
  ctx.restore();
}

function base(ctx: Ctx, [a, b, c]: RGB[], angle: number) {
  const r = SIZE * 0.75;
  const cx = SIZE / 2, cy = SIZE / 2;
  const g = ctx.createLinearGradient(cx - Math.cos(angle) * r, cy - Math.sin(angle) * r, cx + Math.cos(angle) * r, cy + Math.sin(angle) * r);
  g.addColorStop(0, rgba(a, 1));
  g.addColorStop(0.55, rgba(b, 1));
  g.addColorStop(1, rgba(c, 1));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, SIZE, SIZE);
}

function label(ctx: Ctx, spec: CoverSpec, bg: RGB, place: "bottom-left" | "top-center" | "bottom-center") {
  if (!spec.title) return;
  const light = luminance(bg) < 0.62;
  const ink = light ? WHITE : INK;
  ctx.save();
  ctx.textBaseline = "alphabetic";
  const s = SIZE / 600;
  if (place === "top-center") {
    ctx.textAlign = "center";
    ctx.font = `italic ${34 * s}px "Instrument Serif", Georgia, serif`;
    ctx.fillStyle = rgba(ink, 0.88);
    ctx.fillText(spec.title, SIZE / 2, 78 * s);
    if (spec.subtitle) {
      ctx.font = `500 ${12 * s}px Geist, "Segoe UI", sans-serif`;
      ctx.letterSpacing = `${3 * s}px`;
      ctx.fillStyle = rgba(ink, 0.6);
      ctx.fillText(spec.subtitle.toUpperCase(), SIZE / 2, 104 * s);
    }
  } else {
    ctx.textAlign = place === "bottom-center" ? "center" : "left";
    const x = place === "bottom-center" ? SIZE / 2 : 40 * s;
    ctx.font = `500 ${13 * s}px Geist, "Segoe UI", sans-serif`;
    ctx.letterSpacing = `${3.2 * s}px`;
    ctx.fillStyle = rgba(ink, 0.86);
    ctx.fillText(spec.title.toUpperCase(), x, SIZE - 56 * s);
    if (spec.subtitle) {
      ctx.fillStyle = rgba(ink, 0.55);
      ctx.fillText(spec.subtitle.toUpperCase(), x, SIZE - 36 * s);
    }
  }
  ctx.restore();
}

function finish(ctx: Ctx) {
  // Film grain, then a gentle vignette.
  ctx.save();
  ctx.globalCompositeOperation = "overlay";
  ctx.globalAlpha = 0.18;
  ctx.fillStyle = ctx.createPattern(noiseTile(), "repeat")!;
  ctx.fillRect(0, 0, SIZE, SIZE);
  ctx.restore();

  const v = ctx.createRadialGradient(SIZE / 2, SIZE / 2, SIZE * 0.35, SIZE / 2, SIZE / 2, SIZE * 0.75);
  v.addColorStop(0, "rgba(0,0,0,0)");
  v.addColorStop(1, "rgba(20,14,30,0.12)");
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, SIZE, SIZE);
}

function render(spec: CoverSpec) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SIZE;
  const ctx = canvas.getContext("2d")!;
  const rand = seeded(spec.key);
  const pal = spec.palette.map(hexToRgb) as [RGB, RGB, RGB];
  const [a, b, c] = pal;
  const S = SIZE;

  switch (spec.motif) {
    case "haze": {
      base(ctx, pal, rand() * Math.PI * 2);
      const colors = [a, b, c, WHITE, mix(c, INK, 0.18)];
      for (let i = 0; i < 7; i++) {
        const col = colors[i % colors.length];
        glow(ctx, rand() * S, rand() * S, S * (0.25 + rand() * 0.35), S * (0.18 + rand() * 0.3), col, col === WHITE ? 0.5 : 0.8, rand() * Math.PI);
      }
      glow(ctx, S * (0.7 + rand() * 0.3), S * rand() * 0.3, S * 0.4, S * 0.16, mix(b, WHITE, 0.4), 0.6, -0.5);
      finish(ctx);
      label(ctx, spec, mix(a, b, 0.5), "bottom-left");
      break;
    }
    case "horizon": {
      const hy = S * (0.56 + rand() * 0.1);
      const sky = ctx.createLinearGradient(0, 0, 0, hy);
      sky.addColorStop(0, rgba(mix(a, INK, 0.08), 1));
      sky.addColorStop(1, rgba(mix(b, WHITE, 0.35), 1));
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, S, hy);
      const sea = ctx.createLinearGradient(0, hy, 0, S);
      sea.addColorStop(0, rgba(mix(c, WHITE, 0.15), 1));
      sea.addColorStop(1, rgba(mix(c, INK, 0.28), 1));
      ctx.fillStyle = sea;
      ctx.fillRect(0, hy, S, S - hy);
      const sx = S * (0.3 + rand() * 0.4);
      glow(ctx, sx, hy - S * 0.06, S * 0.26, S * 0.2, mix(WHITE, [237, 187, 169], 0.3), 0.55);
      glow(ctx, S / 2, hy, S * 0.8, S * 0.05, WHITE, 0.7);
      for (let i = 0; i < 70; i++) {
        const y = hy + Math.pow(rand(), 1.6) * (S - hy);
        const w = S * (0.04 + rand() * 0.28) * (1 - (y - hy) / (S - hy) * 0.4);
        ctx.fillStyle = rgba(WHITE, 0.05 + rand() * 0.16);
        ctx.fillRect(sx + (rand() - 0.5) * S * 0.7 - w / 2, y, w, 1 + rand() * 1.5);
      }
      glow(ctx, S / 2, S * 0.2, S * 0.9, S * 0.3, WHITE, 0.14);
      finish(ctx);
      label(ctx, spec, a, "top-center");
      break;
    }
    case "bloom": {
      base(ctx, [mix(a, WHITE, 0.3), mix(c, WHITE, 0.2), a], rand() * Math.PI);
      const cx = S * (0.42 + rand() * 0.16), cy = S * (0.4 + rand() * 0.14);
      const petals = 7;
      for (let i = 0; i < petals; i++) {
        const t = (i / petals) * Math.PI * 2 + rand() * 0.3;
        glow(ctx, cx + Math.cos(t) * S * 0.13, cy + Math.sin(t) * S * 0.13, S * 0.3, S * 0.13, i % 2 ? b : mix(b, [237, 187, 169], 0.4), 0.55, t);
      }
      glow(ctx, cx, cy, S * 0.12, S * 0.12, mix(WHITE, b, 0.2), 0.85);
      for (let i = 0; i < 12; i++) {
        const r = S * (0.02 + rand() * 0.05);
        glow(ctx, rand() * S, rand() * S, r, r, WHITE, 0.18 + rand() * 0.2);
      }
      finish(ctx);
      label(ctx, spec, mix(a, c, 0.5), "bottom-center");
      break;
    }
    case "fold": {
      base(ctx, [mix(a, WHITE, 0.45), mix(a, WHITE, 0.2), mix(c, WHITE, 0.2)], Math.PI / 3);
      // A print on paper, softly lit.
      const px = S * 0.18, py = S * 0.34, pw = S * 0.64, ph = S * 0.46;
      ctx.save();
      ctx.shadowColor = "rgba(40,30,50,0.18)";
      ctx.shadowBlur = S * 0.04;
      ctx.shadowOffsetY = S * 0.012;
      ctx.fillStyle = rgba(b, 1);
      ctx.fillRect(px, py, pw, ph);
      ctx.restore();
      ctx.save();
      ctx.beginPath();
      ctx.rect(px, py, pw, ph);
      ctx.clip();
      glow(ctx, px + pw * 0.3, py + ph * 0.4, pw * 0.5, ph * 0.5, mix(b, WHITE, 0.4), 0.8);
      glow(ctx, px + pw * 0.8, py + ph * 0.8, pw * 0.5, ph * 0.4, mix(c, INK, 0.15), 0.6);
      ctx.restore();
      // The crease.
      ctx.save();
      const crease = ctx.createLinearGradient(0, 0, S, S);
      crease.addColorStop(0, "rgba(0,0,0,0.05)");
      crease.addColorStop(0.495, "rgba(0,0,0,0.07)");
      crease.addColorStop(0.5, "rgba(255,255,255,0.35)");
      crease.addColorStop(0.51, "rgba(255,255,255,0.08)");
      crease.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = crease;
      ctx.fillRect(0, 0, S, S);
      ctx.restore();
      finish(ctx);
      if (spec.title) {
        ctx.save();
        ctx.fillStyle = rgba(INK, 0.82);
        ctx.font = `${46 * (S / 600)}px "Instrument Serif", Georgia, serif`;
        ctx.fillText(spec.title, S * 0.18, S * 0.24);
        if (spec.subtitle) {
          ctx.font = `500 ${12 * (S / 600)}px Geist, "Segoe UI", sans-serif`;
          ctx.letterSpacing = `${3 * (S / 600)}px`;
          ctx.fillStyle = rgba(INK, 0.5);
          ctx.fillText(spec.subtitle.toUpperCase(), S * 0.18, S * 0.285);
        }
        ctx.restore();
      }
      break;
    }
    case "type": {
      base(ctx, pal, Math.PI * (0.2 + rand() * 0.3));
      glow(ctx, S * 0.3, S * 0.3, S * 0.5, S * 0.4, mix(a, WHITE, 0.3), 0.5);
      glow(ctx, S * 0.8, S * 0.8, S * 0.5, S * 0.35, mix(b, INK, 0.2), 0.5);
      finish(ctx);
      if (spec.title) {
        const word = spec.title.split(/\s+/)[0];
        const light = luminance(mix(a, b, 0.5)) < 0.62;
        ctx.save();
        ctx.fillStyle = rgba(light ? WHITE : INK, 0.9);
        ctx.font = `italic ${S * 0.42}px "Instrument Serif", Georgia, serif`;
        ctx.fillText(word, S * 0.06, S * 0.9);
        ctx.font = `500 ${12 * (S / 600)}px Geist, "Segoe UI", sans-serif`;
        ctx.letterSpacing = `${3 * (S / 600)}px`;
        ctx.fillStyle = rgba(light ? WHITE : INK, 0.66);
        ctx.fillText(spec.title.toUpperCase(), S * 0.07, S * 0.1);
        if (spec.subtitle) ctx.fillText(spec.subtitle.toUpperCase(), S * 0.07, S * 0.135);
        ctx.restore();
      }
      break;
    }
    case "blinds": {
      base(ctx, [mix(a, WHITE, 0.2), b, mix(c, INK, 0.1)], Math.PI * 0.25);
      glow(ctx, S * 0.2, S * 0.85, S * 0.6, S * 0.35, mix(c, INK, 0.25), 0.55);
      ctx.save();
      ctx.translate(S / 2, S / 2);
      ctx.rotate(-0.42);
      for (let i = -6; i <= 6; i++) {
        const x = i * S * 0.1;
        const w = S * 0.05;
        const g = ctx.createLinearGradient(x - w, 0, x + w, 0);
        g.addColorStop(0, "rgba(255,255,255,0)");
        g.addColorStop(0.5, `rgba(255,255,255,${0.16 + rand() * 0.18})`);
        g.addColorStop(1, "rgba(255,255,255,0)");
        ctx.fillStyle = g;
        ctx.fillRect(x - w, -S, w * 2, S * 2);
      }
      ctx.restore();
      glow(ctx, S * 0.75, S * 0.2, S * 0.4, S * 0.3, WHITE, 0.3);
      finish(ctx);
      label(ctx, spec, mix(a, b, 0.5), "bottom-left");
      break;
    }
    case "portrait": {
      base(ctx, [mix(a, WHITE, 0.25), b, c], Math.PI * 0.3);
      glow(ctx, S * 0.75, S * 0.2, S * 0.5, S * 0.4, WHITE, 0.45);
      const figure = mix(c, INK, 0.45);
      glow(ctx, S * 0.5, S * 0.4, S * 0.16, S * 0.2, figure, 0.7);
      glow(ctx, S * 0.5, S * 0.98, S * 0.42, S * 0.3, figure, 0.75);
      finish(ctx);
      break;
    }
  }
  return canvas;
}
