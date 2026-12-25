// Small helpers for drawing pixel art on a low-resolution canvas that CSS scales up.
export type Ctx = CanvasRenderingContext2D;

export function rect(c: Ctx, x: number, y: number, w: number, h: number, color: string): void {
  c.fillStyle = color;
  c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

export function disc(c: Ctx, cx: number, cy: number, r: number, color: string): void {
  ellipse(c, cx, cy, r, r, color);
}

export function ellipse(c: Ctx, cx: number, cy: number, rx: number, ry: number, color: string): void {
  for (let y = -Math.floor(ry); y <= ry; y++) {
    const half = Math.round(rx * Math.sqrt(Math.max(0, 1 - (y / (ry + 0.4)) ** 2)));
    rect(c, cx - half, cy + y, half * 2, 1, color);
  }
}

/** Each string is a row, each letter a palette color, "." is transparent. */
export function sprite(c: Ctx, rows: string[], palette: Record<string, string>, x: number, y: number, flip = false): void {
  rows.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) {
      const color = palette[row[flip ? row.length - 1 - i : i]];
      if (color) rect(c, x + i, y + j, 1, 1, color);
    }
  });
}

/** Repeatable random numbers, so the scenery is the same every time. */
export function rng(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Draw once onto a hidden canvas; copying it every frame is much cheaper than redrawing. */
export function layer(w: number, h: number, draw: (c: Ctx) => void): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(w));
  canvas.height = Math.max(1, Math.round(h));
  draw(canvas.getContext("2d")!);
  return canvas;
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((n) => (n + 0.5) / 16);

/** A vertical gradient made only of the given colors, blended with a checker pattern like old games. */
export function dither(c: Ctx, x: number, y0: number, w: number, y1: number, colors: string[]): void {
  const h = Math.round(y1 - y0);
  for (let y = 0; y < h; y++) {
    const at = (y / Math.max(1, h - 1)) * (colors.length - 1);
    const i = Math.min(colors.length - 2, Math.floor(at));
    // Flat bands with short blends between them read better than one long blend.
    const mix = Math.min(1, Math.max(0, (at - i - 0.25) * 2));
    rect(c, x, y0 + y, w, 1, colors[mix >= 1 ? i + 1 : i]);
    if (mix <= 0 || mix >= 1) continue;
    c.fillStyle = colors[i + 1];
    for (let k = 0; k < 4; k++) {
      if (BAYER[(y % 4) * 4 + k] < mix) for (let px = k; px < w; px += 4) c.fillRect(Math.round(x) + px, Math.round(y0) + y, 1, 1);
    }
  }
}

/** Fill under a height line: top(x) gives the y where the ground starts. */
export function terrain(c: Ctx, w: number, bottom: number, top: (x: number) => number, color: string, edge?: string): void {
  for (let x = 0; x < w; x++) {
    const y = Math.round(top(x));
    rect(c, x, y, 1, bottom - y, color);
    if (edge) rect(c, x, y, 1, 1, edge);
  }
}

export function cloud(c: Ctx, x: number, y: number, w: number, light: string, shade: string): void {
  const lumps = [[0.18, 0.5, 0.18], [0.42, 0.25, 0.25], [0.68, 0.4, 0.2], [0.85, 0.6, 0.14]];
  for (const [fx, fy, r] of lumps) disc(c, x + fx * w, y + fy * w * 0.4, r * w * 0.6, shade);
  for (const [fx, fy, r] of lumps) disc(c, x + fx * w - 1, y + fy * w * 0.4 - 2, r * w * 0.55, light);
  rect(c, x, y + w * 0.28, w, 3, shade);
}
