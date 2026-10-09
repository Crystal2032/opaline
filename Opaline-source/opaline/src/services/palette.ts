// Dominant-color extraction for album artwork, and the softening that turns
// those colors into calm ambient light.

export type RGB = [number, number, number];

const SAMPLE = 40;

export function extractFromCanvas(source: CanvasImageSource, count = 4): RGB[] {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SAMPLE;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return [];
  ctx.drawImage(source, 0, 0, SAMPLE, SAMPLE);
  const { data } = ctx.getImageData(0, 0, SAMPLE, SAMPLE);

  // Bucket at 4 bits per channel, weighting by how often each bucket appears.
  const buckets = new Map<number, { r: number; g: number; b: number; n: number }>();
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 128) continue;
    const r = data[i], g = data[i + 1], b = data[i + 2];
    const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
    const bucket = buckets.get(key) ?? { r: 0, g: 0, b: 0, n: 0 };
    bucket.r += r;
    bucket.g += g;
    bucket.b += b;
    bucket.n += 1;
    buckets.set(key, bucket);
  }

  const ranked = [...buckets.values()]
    .sort((x, y) => y.n - x.n)
    .map(({ r, g, b, n }) => [r / n, g / n, b / n] as RGB);

  const picked: RGB[] = [];
  for (const color of ranked) {
    if (picked.every((p) => distance(p, color) > 42)) picked.push(color);
    if (picked.length === count) break;
  }
  for (const color of ranked) {
    if (picked.length >= count) break;
    if (!picked.includes(color)) picked.push(color);
  }
  return picked;
}

export function extractFromUrl(url: string, count = 4): Promise<RGB[]> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(extractFromCanvas(img, count));
    img.onerror = () => resolve([]);
    img.src = url;
  });
}

const distance = (a: RGB, b: RGB) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

function rgbToHsl([r, g, b]: RGB): [number, number, number] {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h / 6, s, l];
}

function hslToRgb(h: number, s: number, l: number): RGB {
  if (s === 0) return [l * 255, l * 255, l * 255];
  const hue = (p: number, q: number, t: number) => {
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return [hue(p, q, h + 1 / 3) * 255, hue(p, q, h) * 255, hue(p, q, h - 1 / 3) * 255];
}

/** Low saturation, mid-high lightness: light, not paint. Themes mix it further in CSS. */
export function toAmbient(color: RGB): string {
  const [h, s, l] = rgbToHsl(color);
  const [r, g, b] = hslToRgb(h, Math.min(s, 0.34), Math.min(0.8, Math.max(0.6, l)));
  return `rgb(${Math.round(r)} ${Math.round(g)} ${Math.round(b)})`;
}

export function luminance([r, g, b]: RGB) {
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
}

export function hexToRgb(hex: string): RGB {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
