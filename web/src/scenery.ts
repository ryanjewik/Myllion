// Fly up the river with the Congress Avenue Bridge bats, past the landmarks to the 360 Bridge.
import { PLACES } from "./austin";
import { cloud, type Ctx, disc, dither, ellipse, layer, rect, rng, sprite, terrain } from "./pixel";

/** Screens from start to finish. Any longer and the +100 line starts off the edge of the screen. */
export const TRIP = 5.5;
/** Where the bats sit on screen, as a fraction of its width and height. */
export const ANCHOR = { x: 0.15, y: 0.38 };

/** Draws one frame. t is seconds, p is how far along the trip we are (0 to 1). */
export type Painter = (c: Ctx, t: number, p: number) => void;

/** The evening, from golden hour to night. "at" is how far along the trip each one peaks; between them they blend. */
const SKIES = [
  { at: 0, sky: ["#4f78cc", "#8a92d6", "#d6a4c2", "#ffba8c", "#ffd383", "#fff0a8"], water: ["#ffcf8a", "#e0949a", "#8670b4", "#474a92"], cloud: ["#fff2dc", "#f2b49c"], glint: ["#fff0b0", "#ffc27a", "#b79ad0"] },
  { at: 0.2, sky: ["#443f9e", "#8a4aa4", "#d8567e", "#ff7650", "#ffa048", "#ffd860"], water: ["#ff9a62", "#cc587c", "#7a3c8a", "#3c256c"], cloud: ["#ffb08c", "#d0607c"], glint: ["#ffe08a", "#ff9a5a", "#c86a9a"] },
  { at: 0.4, sky: ["#271b62", "#552a8e", "#983a98", "#dc4a86", "#ff7478", "#ffa878"], water: ["#d8588a", "#8a3c8c", "#4c2874", "#2a1b56"], cloud: ["#f08a9a", "#b0508e"], glint: ["#ffb08a", "#e27a90", "#9a5aa8"] },
  { at: 0.62, sky: ["#10113e", "#201c62", "#3e2a82", "#6a368e", "#9c468a", "#d06a84"], water: ["#8a4488", "#54307c", "#2e2060", "#1a1546"], cloud: ["#8a62ac", "#5c3e88"], glint: ["#d08ab0", "#8a62b0", "#5f4c9c"] },
  { at: 0.85, sky: ["#060922", "#0a1034", "#111a4c", "#1a2766", "#28397e", "#40569c"], water: ["#34468a", "#202b64", "#131a48", "#0b0f32"], cloud: ["#3e4a8c", "#2a336c"], glint: ["#a8c0f0", "#6078c0", "#40529a"] },
];
/** Colors that glow: these stay bright when everything around them goes dark. */
const LIT = ["#ffdf8a", "#9fd8e8", "#ffe6a0", "#ffeaa0", "#fff3c0", "#ffd27a", "#ffe9a8", "#ffe08a", "#ff6fa8", "#6ff0e0", "#ff5c5c", "#fffbe0", "#fff6d8", "#ff8a2c", "#ff9d45", "#ffb566", "#ffc58a", "#fff0b8", "#ffffff", "#ff4d5e", "#ffb84d", "#8ff5e4", "#d3203a", "#8fcfae", "#e2503f", "#46c7b8", "#ffcf9a", "#e08a55", "#ffa53c", "#ffd9a0"];

const clamp = (k: number) => Math.min(1, Math.max(0, k));
const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
function mix(a: string, b: string, k: number): string {
  const to = channels(b);
  return `#${channels(a).map((v, i) => Math.round(v + (to[i] - v) * k).toString(16).padStart(2, "0")).join("")}`;
}

/** The same picture at night: darker and bluer, except for the lights. */
function nightOf(day: HTMLCanvasElement): HTMLCanvasElement {
  return layer(day.width, day.height, (c) => {
    c.drawImage(day, 0, 0);
    const image = c.getImageData(0, 0, day.width, day.height);
    const d = image.data;
    const lit = new Set(LIT.map((hex) => parseInt(hex.slice(1), 16)));
    for (let i = 0; i < d.length; i += 4) {
      if (!d[i + 3] || lit.has((d[i] << 16) | (d[i + 1] << 8) | d[i + 2])) continue;
      d[i] *= 0.46;
      d[i + 1] *= 0.52;
      d[i + 2] = d[i + 2] * 0.72 + 18;
    }
    c.putImageData(image, 0, 0);
  });
}

const BAT_UP = ["b..............b", "bb............bb", "bbb..b....b..bbb", "bBbb.bb..bb.bbBb", ".bBbbbbbbbbbbBb.", "..bBbbwbbwbbBb..", "...b.bbppbb.b...", "......bbbb......", ".......bb......."];
const BAT_DOWN = ["......b..b......", "......bbbb......", ".....bwbbwb.....", "..bbbbbppbbbbb..", ".bBBbbbbbbbbBBb.", "bBBb.bbbbbb.bBBb", "bBb...bbbb...bBb", "bb.....bb.....bb"];
const HAT = ["...hh.hh...", "...hhhhh...", "...kkkkk...", "hh.hhhhh.hh", ".hhhhhhhhh."];
/** Bronze guitarist in a flat-brimmed hat, by the river. */
const STATUE = ["...hhhh....", ".hhhhhhhh..", "...bbbb....", "..bbbbbb...", ".bbBbbbbb..", ".bbBbbbggg.", ".bbBbgggb..", ".bbgggbb...", "..bbbbbb...", "..bb..bb...", "..bb..bb...", "..bb..bb...", ".bbb..bbb.."];
const SWAN = ["............www..", "............wwoo.", "............ww...", "...........www...", ".www......www....", "wwwwwwwwwwwww....", ".wwwwwwwwwwww....", "..ssssssssss....."];
const KAYAK = ["......r........", ".....rrr..y....", "......b..y.....", ".....bbby......", "cccccbybccccccc", ".ccccyccccccc.."];

function oak(c: Ctx, x: number, y: number, s: number): void {
  rect(c, x - 2, y - 12 * s, 4, 12 * s, "#4a2f3a");
  rect(c, x - 9 * s, y - 13 * s, 18 * s, 2, "#4a2f3a");
  for (const [dx, dy, q] of [[-10, -15, 6], [-2, -19, 8], [8, -16, 7], [14, -13, 4], [-15, -12, 4]]) {
    disc(c, x + dx * s, y + dy * s, q * s, "#2e5a4c");
    disc(c, x + dx * s - 1, y + dy * s - 2, q * s * 0.65, "#4b8058");
  }
}

const LETTERS: Record<string, string[]> = {
  L: ["x..", "x..", "x..", "x..", "xxx"],
  I: ["x", "x", "x", "x", "x"],
  V: ["x.x", "x.x", "x.x", "x.x", ".x."],
  E: ["xxx", "x..", "xx.", "x..", "xxx"],
  M: ["x...x", "xx.xx", "x.x.x", "x...x", "x...x"],
  U: ["x.x", "x.x", "x.x", "x.x", "xxx"],
  S: ["xxx", "x..", "xxx", "..x", "xxx"],
  C: ["xxx", "x..", "x..", "x..", "xxx"],
  T: ["xxx", ".x.", ".x.", ".x.", ".x."],
  A: [".x.", "x.x", "xxx", "x.x", "x.x"],
  O: ["xxx", "x.x", "x.x", "x.x", "xxx"],
  D: ["xx.", "x.x", "x.x", "x.x", "xx."],
  H: ["x.x", "x.x", "xxx", "x.x", "x.x"],
  W: ["x...x", "x...x", "x.x.x", "xx.xx", "x...x"],
  X: ["x.x", "x.x", ".x.", "x.x", "x.x"],
  Y: ["x.x", "x.x", ".x.", ".x.", ".x."],
  "/": ["..x", "..x", ".x.", "x..", "x.."],
  "1": ["x", "x", "x", "x", "x"],
  "0": ["xxx", "x.x", "x.x", "x.x", "xxx"],
  B: ["xx.", "x.x", "xx.", "x.x", "xx."],
  F: ["xxx", "x..", "xx.", "x..", "x.."],
  N: ["x..x", "xx.x", "x.xx", "x..x", "x..x"],
  P: ["xxx", "x.x", "xxx", "x..", "x.."],
  R: ["xx.", "x.x", "xx.", "x.x", "x.x"],
  Z: ["xxx", "..x", ".x.", "x..", "xxx"],
  "6": ["xxx", "x..", "xxx", "x.x", "xxx"],
  "8": ["xxx", "x.x", "xxx", "x.x", "xxx"],
  "&": [".x..", "x.x.", ".x..", "x.xx", ".xx."],
  "'": ["x", "x", ".", ".", "."],
  " ": [".", ".", ".", ".", "."],
};
function neon(c: Ctx, text: string, x: number, y: number, color: string, size = 1): void {
  for (const letter of text) {
    LETTERS[letter].forEach((row, j) => [...row].forEach((on, i) => on === "x" && rect(c, Math.round(x) + i * size, Math.round(y) + j * size, size, size, color)));
    x += (LETTERS[letter][0].length + 1) * size;
  }
}

export function paintScenery(w: number, h: number): Painter {
  const travel = Math.round(w * TRIP);
  const ground = Math.round(h * 0.62);
  const r = rng(5);

  // Sky above, and the river below picking up its colors
  const horizon = ground + 6;
  const skies = SKIES.map(({ sky, water }) =>
    layer(w, h, (c) => {
      dither(c, 0, 0, w, horizon, sky);
      dither(c, 0, horizon, w, h, water);
    }),
  );
  const stars = layer(w, h, (c) => {
    for (let i = 0; i < w * 0.7; i++) rect(c, r() * w, r() ** 1.4 * ground * 0.9, 1, 1, r() > 0.6 ? "#ffffff" : "#b9b8f4");
  });
  const hills = layer(w + travel * 0.25, h, (c) => {
    terrain(c, c.canvas.width, horizon, (x) => ground - 12 - Math.sin(x / 41) * 8 - Math.sin(x / 17) * 3, "#8d3f8c");
    terrain(c, c.canvas.width, horizon, (x) => ground - 3 - Math.sin(x / 29 + 2) * 6 - Math.sin(x / 11) * 2, "#6a3080");
  });

  // Everything on the river bank, from one bridge to the other
  const W = w + travel;
  const narrow = w < 200; // phones: smaller landmarks, closer together
  const G = ground + 5; // where buildings stand
  const bank = Math.round(h * 0.78); // where the grass meets the river
  /** Where the bats are when they reach this place. */
  const spot = (place: keyof typeof PLACES) => w * ANCHOR.x + (PLACES[place].at / 700) * travel;
  const lakeEnd = Math.round(w * 0.85);
  const land = layer(W, h, (c) => {
    // Downtown, standing behind the lake
    const base = ground + 1;
    const tower = (x: number, bw: number, bh: number, color: string, shade: string) => {
      rect(c, x, base - bh, bw, bh, color);
      rect(c, x + bw - 3, base - bh, 3, bh, shade);
      for (let y = base - bh + 3; y < base - 3; y += 4) for (let wx = x + 2; wx < x + bw - 4; wx += 3) if (r() > 0.45) rect(c, wx, y, 1, 2, r() > 0.25 ? "#ffdf8a" : "#9fd8e8");
    };
    const u = Math.min(1.25, Math.max(0.6, w / 380));
    const X = (f: number) => w * f;
    for (let i = 0; i < 16; i++) tower(X(0.02 + i * 0.062), 13 * u, h * (0.1 + r() * 0.16), i % 2 ? "#5b2c78" : "#4b2670", "#3a1c5c");
    tower(X(0.12), 17 * u, h * 0.33, "#3f2f78", "#2f2260");
    // The "Jenga" tower: stacked, offset blocks
    [[0, 0.13], [3, 0.12], [-3, 0.11], [2, 0.09]].reduce((y, [dx, k]) => {
      const bh = h * k;
      rect(c, X(0.42) + dx, y - bh, 15 * u, bh, "#6c4a9c");
      rect(c, X(0.42) + dx + 15 * u - 3, y - bh, 3, bh, "#4b3078");
      for (let yy = y - bh + 2; yy < y - 2; yy += 3) rect(c, X(0.42) + dx + 2, yy, 15 * u - 7, 1, r() > 0.4 ? "#ffe6a0" : "#8d6cbc");
      return y - bh;
    }, base);
    // The one that looks like an owl
    const fx = X(0.56);
    const fw = Math.round(20 * u);
    const fh = h * 0.3;
    tower(fx, fw, fh, "#3d6f9c", "#2b5480");
    for (let i = 0; i < 9; i++) rect(c, fx + i, base - fh - 1 - i, fw - i * 2, 1, i % 2 ? "#bdeaf5" : "#7fc4de");
    for (const ex of [0.28, 0.72]) disc(c, fx + fw * ex, base - fh + 3, 3, "#fff3c0");
    rect(c, fx + fw / 2 - 1, base - fh + 4, 2, 3, "#ffc766");
    // Capitol dome in pink granite
    const cx = X(0.8);
    rect(c, cx - 26 * u, base - 15, 52 * u, 15, "#e39a8c");
    for (let x = cx - 24 * u; x < cx + 24 * u; x += 4) rect(c, x, base - 12, 2, 8, "#b8655f");
    rect(c, cx - 10 * u, base - 27, 20 * u, 12, "#f0b09c");
    for (let x = cx - 9 * u; x < cx + 9 * u; x += 3) rect(c, x, base - 25, 1, 9, "#b8655f");
    ellipse(c, cx, base - 27, 10 * u, 13, "#e39a8c");
    ellipse(c, cx - 2, base - 28, 5 * u, 11, "#f8c8b0");
    rect(c, cx - 11 * u, base - 27, 22 * u, 2, "#ffdcc0");
    rect(c, cx - 11 * u, base - 25, 22 * u, 12, "#f0b09c");
    for (let x = cx - 9 * u; x < cx + 9 * u; x += 3) rect(c, x, base - 24, 1, 9, "#b8655f");
    rect(c, cx - 2, base - 45, 4, 5, "#f8c8b0");
    rect(c, cx, base - 49, 1, 4, "#ffffff");

    // The Congress Avenue Bridge
    const deck = ground + 5;
    for (let x = -10; x < lakeEnd; x += 46) {
      rect(c, x, deck, 46, 24, "#c9a08c");
      ellipse(c, x + 23, deck + 25, 18, 17, "#4c2768");
      rect(c, x + 1, deck + 6, 4, 30, "#a87c74");
    }
    for (let x = 0; x < lakeEnd; x++) if ((x + 10) % 46 > 5) rect(c, x, deck + 25, 1, 18, x % 7 ? "#5b2f78" : "#7d3a88");
    c.clearRect(lakeEnd, deck, W, h);
    rect(c, 0, deck, lakeEnd, 5, "#e8c4a4");
    rect(c, 0, deck, lakeEnd, 1, "#fff0cc");
    for (let x = 6; x < lakeEnd; x += 23) {
      rect(c, x, deck - 12, 1, 12, "#4a2f5a");
      rect(c, x - 1, deck - 14, 3, 3, "#ffeaa0");
    }

    // The bank, with stone edging and trees behind the landmarks
    for (let x = lakeEnd; x < W; x++) {
      const y = Math.round(G + Math.max(0, 9 - (x - lakeEnd)) ** 1.6);
      if (y >= bank) continue;
      rect(c, x, y, 1, bank - y, "#3c5a4e");
      rect(c, x, y, 1, 2, "#7da35c");
      if (r() > 0.4) rect(c, x, y + 4 + r() * (bank - y - 6), 3, 1, r() > 0.5 ? "#2c4742" : "#557a52");
      rect(c, x, bank - 2, 1, 3, x % 9 ? "#c9a98c" : "#94706c");
      rect(c, x, bank + 1, 1, 1, "#5b2f58");
    }
    for (let x = lakeEnd + 14; x < spot("bonnell") - 30; x += 17 + r() * 16) {
      const size = 0.55 + r() * 0.3;
      if (Math.abs(x - spot("zilker") - (narrow ? 0 : 34)) > 32) oak(c, x, G + 1, size); // leave room for the Zilker tree
    }

    // Statue of a guitarist, looking back at downtown
    if (!narrow) {
      sprite(c, STATUE, { h: "#8a5a3c", b: "#6b4638", B: "#b8804c", g: "#d89a5c" }, lakeEnd + 14, bank - 21);
      rect(c, lakeEnd + 13, bank - 8, 13, 5, "#c9b8b0");
      rect(c, lakeEnd + 13, bank - 8, 13, 1, "#f0e0d0");
    }

    // Sixth Street
    const shop = (x: number, bw: number, bh: number, color: string, shade: string) => {
      rect(c, x, G + 1 - bh, bw, bh, color);
      rect(c, x - 1, G + 1 - bh, bw + 2, 3, shade);
      rect(c, x + 3, G - 12, bw - 6, 13, "#ffd27a");
      rect(c, x + bw / 2 - 3, G - 14, 6, 15, "#4a2440");
      for (let wx = x + 4; wx < x + bw - 5; wx += 8) rect(c, wx, G - bh + 8, 4, 7, "#ffe9a8");
    };
    const sx = spot("sixth") - (narrow ? 25 : 48);
    shop(sx, 32, 48, "#b8504e", "#7d3040");
    shop(sx + 33, narrow ? 18 : 28, 38, "#3f8f98", "#286070");
    rect(c, sx + 2, G - 62, 30, 9, "#2a1640");
    neon(c, "LIVE", sx + 9, G - 60, "#ff6fa8");
    if (!narrow) {
      shop(sx + 62, 34, 52, "#d98a48", "#96503a");
      rect(c, sx + 65, G - 67, 28, 9, "#2a1640");
      neon(c, "MUSIC", sx + 69, G - 65, "#6ff0e0");
    }
    const gx = sx + (narrow ? 42 : 47);
    ellipse(c, gx, G - 45, 6, 5, "#ff5c5c");
    ellipse(c, gx, G - 52, 4, 4, "#ff5c5c");
    disc(c, gx, G - 48, 1.5, "#ffe08a");
    rect(c, gx - 1, G - 69, 2, 15, "#ffe08a");
    rect(c, gx - 2, G - 72, 4, 4, "#ff5c5c");

    // UT Tower, lit burnt orange for a win
    const ux = Math.round(spot("tower"));
    rect(c, ux - 20, G - 17, 40, 18, "#f0dcc0");
    rect(c, ux + 13, G - 17, 7, 18, "#cdb094");
    rect(c, ux - 21, G - 20, 42, 3, "#c4583a");
    for (let x = ux - 17; x < ux + 17; x += 5) rect(c, x, G - 13, 2, 9, "#5b3c60");
    rect(c, ux - 8, G - 66, 16, 48, "#f7e6cc");
    rect(c, ux + 4, G - 66, 4, 48, "#d3b698");
    for (let y = G - 55; y < G - 22; y += 4) for (const x of [-5, -1, 3]) rect(c, ux + x, y, 1, 3, "#6a4a70");
    rect(c, ux - 9, G - 68, 18, 3, "#fff6e0");
    rect(c, ux - 7, G - 82, 14, 14, "#ff8a2c");
    rect(c, ux + 4, G - 82, 3, 14, "#d9601c");
    disc(c, ux, G - 75, 4, "#fff6d8");
    rect(c, ux, G - 78, 1, 4, "#4a2440");
    rect(c, ux, G - 75, 3, 1, "#4a2440");
    rect(c, ux - 8, G - 84, 16, 2, "#ffc58a");
    rect(c, ux - 5, G - 91, 10, 7, "#ff9d45");
    for (let x = -4; x < 5; x += 3) rect(c, ux + x, G - 90, 1, 6, "#fff0d0");
    for (let i = 0; i < 5; i++) rect(c, ux - 5 + i, G - 92 - i, 10 - i * 2, 1, "#ffb566");

    // The stadium: burnt orange stands, a full house and floodlights
    const half = narrow ? 30 : 60;
    const mx = Math.round(spot("stadium"));
    for (let x = -half; x < half; x++) {
      const edge = Math.abs(x) / half;
      const top = Math.round(20 + edge ** 1.6 * 27);
      rect(c, mx + x, G - top, 1, top - 14, x % 6 ? "#c9571f" : "#a34318");
      for (let y = G - top + 2; y < G - 15; y += 2) if (r() > 0.35) rect(c, mx + x, y, 1, 1, ["#ffb066", "#fff0d8", "#ff8a3c", "#7d3040"][Math.floor(r() * 4)]);
      rect(c, mx + x, G - top - 1, 1, 2, "#fff0d8");
      rect(c, mx + x, G - 15, 1, 16, "#e0c4a8");
      if ((x + half) % 8 < 4) rect(c, mx + x, G - 10, 1, 11, "#6b4668");
      rect(c, mx + x, G - 15, 1, 2, "#fff0d8");
    }
    rect(c, mx - 15, G - 18, 30, 10, "#8f3510");
    neon(c, "TEXAS", mx - 9, G - 15, "#ffffff");
    for (const x of [-half + 3, half - 5]) {
      rect(c, mx + x, G - 66, 2, 22, "#8d7a94");
      rect(c, mx + x - 4, G - 71, 10, 6, "#5b4a68");
      for (let i = 0; i < 6; i++) rect(c, mx + x - 3 + (i % 3) * 3, G - 70 + (i > 2 ? 3 : 0), 2, 2, "#fffbe0");
    }

    // D/10 (Taqueria De Diez)
    const tx = Math.round(spot("d10")) - 23;
    rect(c, tx, G - 21, 38, 19, "#46c7b8");
    rect(c, tx, G - 21, 38, 2, "#d8fff4");
    rect(c, tx + 38, G - 14, 9, 12, "#2f9c94");
    rect(c, tx + 40, G - 12, 5, 5, "#d8f4ff");
    rect(c, tx + 6, G - 16, 20, 8, "#fff0b8");
    rect(c, tx + 10, G - 13, 3, 5, "#8a4a3c");
    rect(c, tx + 18, G - 14, 3, 6, "#5b3048");
    for (let i = 0; i < 5; i++) rect(c, tx + 5 + i * 5, G - 18, 4, 3, i % 2 ? "#ffffff" : "#ff5c5c");
    rect(c, tx + 4, G - 41, 30, 18, "#c4283c");
    rect(c, tx + 5, G - 40, 28, 16, "#8f1830");
    neon(c, "D/10", tx + 12, G - 38, "#ffffff");
    neon(c, "TACOS", tx + 9, G - 31, "#ffe08a");
    for (const wx of [8, 34]) {
      disc(c, tx + wx, G - 2, 4, "#251538");
      disc(c, tx + wx, G - 2, 1.5, "#c9b8d8");
    }

    // Tradition on Rio: six floors of balconies, two people out on one of them
    const rw = narrow ? 36 : 50;
    const rx = Math.round(spot("tradition") - rw / 2);
    rect(c, rx, G - 53, rw, 54, "#ead2b8");
    rect(c, rx + rw - 4, G - 53, 4, 54, "#bd9c94");
    rect(c, rx, G - 53, 9, 45, "#a8523f");
    rect(c, rx - 1, G - 55, rw + 2, 3, "#5b3c60");
    for (let floor = 0; floor < 5; floor++) {
      const y = G - 49 + floor * 8;
      rect(c, rx + 3, y, 3, 4, r() > 0.3 ? "#ffe9a8" : "#6a4a70");
      for (let x = rx + 12; x < rx + rw - 9; x += 10) {
        const home = r() > 0.35 || (floor === 1 && x === rx + 12);
        rect(c, x, y, 7, 5, home ? "#ffdf8a" : "#5b4470");
        rect(c, x - 1, y + 5, 9, 1, "#4a3558");
        for (const dx of [-1, 7]) rect(c, x + dx, y + 3, 1, 2, "#4a3558");
        rect(c, x - 1, y + 3, 9, 1, "#8a6a78");
      }
    }
    for (const [dx, shirt] of [[13, "#e2503f"], [17, "#2f9c94"]] as const) {
      rect(c, rx + dx, G - 39, 2, 3, shirt);
      rect(c, rx + dx, G - 41, 2, 2, "#4a2432");
    }
    rect(c, rx, G - 9, rw, 10, "#5b3c60");
    for (let x = rx + 2; x < rx + rw - 5; x += 7) rect(c, x, G - 7, 5, 8, "#ffd27a");
    rect(c, rx + rw / 2 - 18, G - 70, 36, 15, "#3a2048");
    neon(c, "TRADITION", rx + rw / 2 - 16, G - 68, "#ffffff");
    neon(c, "ON RIO", rx + rw / 2 - 10, G - 62, "#ffb84d");

    // Allday Pizza, in the old post office
    const aw = narrow ? 36 : 52;
    const ax = Math.round(spot("allday") - aw / 2);
    rect(c, ax, G - 21, aw, 22, "#d8a07c");
    for (let y = G - 19; y < G; y += 3) for (let x = ax + (y % 2) * 2; x < ax + aw; x += 5) rect(c, x, y, 1, 1, "#b87a62");
    rect(c, ax - 2, G - 24, aw + 4, 4, "#fff0d8");
    rect(c, ax - 2, G - 21, aw + 4, 1, "#b08a80");
    for (let x = ax + 3; x < ax + aw - 8; x += 12) {
      rect(c, x, G - 16, 10, 12, "#ffd27a");
      rect(c, x + 5, G - 16, 1, 12, "#8a4a3c");
      rect(c, x + 1, G - 8, 3, 4, "#a8523f"); // wooden booths
      rect(c, x + 7, G - 8, 2, 4, "#a8523f");
    }
    rect(c, ax + aw - 11, G - 14, 7, 15, "#5b2f3c");
    rect(c, ax + 1, G - 41, 29, 17, "#c4283c");
    rect(c, ax + 2, G - 40, 27, 15, "#fff0d8");
    neon(c, "ALLDAY", ax + 4, G - 38, "#c4283c");
    neon(c, "PIZZA", ax + 7, G - 31, "#c4283c");
    sprite(c, ["..kkkkkkkkk..", ".kkkkkkkkkkk.", ".yyyyyyyyyyy.", "..yrryyyyry..", "..yrryygyyy..", "...yyyyyyy...", "...ygyrryy...", "....yyrry....", "....yyyyy....", ".....ygy.....", ".....yyy.....", "......y......"], { k: "#c47a3c", y: "#ffd166", r: "#d8432f", g: "#5f9a50" }, ax + (narrow ? 9 : 34), G - (narrow ? 54 : 37));

    // Ben & Lynn's: a 1920s bungalow with a porch and a neon sign
    const bw = narrow ? 42 : 52;
    const hx = Math.round(spot("benLynns") - bw / 2);
    rect(c, hx + 3, G - 18, bw - 6, 19, "#f4e2c4");
    for (let y = G - 16; y < G; y += 3) rect(c, hx + 3, y, bw - 6, 1, "#dcc0a8");
    for (let k = 0; k < 13; k++) rect(c, hx + k * (bw / 34) - 2, G - 17 - k, bw + 4 - k * (bw / 17), 1, k % 3 ? "#7d4a5c" : "#643a50");
    rect(c, hx + bw / 2 - 4, G - 26, 8, 5, "#ffe9a8"); // attic window
    rect(c, hx + bw / 2, G - 26, 1, 5, "#643a50");
    for (const x of [7, bw - 15]) rect(c, hx + x, G - 13, 8, 8, "#ffd27a");
    rect(c, hx + bw / 2 - 3, G - 13, 6, 12, "#c4283c");
    for (const x of [1, bw * 0.35, bw * 0.65 - 2, bw - 3]) rect(c, hx + x, G - 17, 2, 18, "#fff6e8");
    rect(c, hx, G - 2, bw, 3, "#a88a78");
    for (let x = 2; x < bw - 2; x += 3) if (Math.abs(x - bw / 2) > 6) rect(c, hx + x, G - 6, 1, 4, "#fff6e8");
    rect(c, hx + bw / 2 - 14, G - 51, 28, 18, "#2a1640");
    rect(c, hx + bw / 2 - 9, G - 33, 1, 5, "#4a3558");
    rect(c, hx + bw / 2 + 8, G - 33, 1, 5, "#4a3558");
    neon(c, "BEN &", hx + bw / 2 - 8, G - 49, "#ff4d5e");
    neon(c, "LYNN'S", hx + bw / 2 - 11, G - 41, "#ff4d5e");
    sprite(c, ["..kkkkk........", ".kOOooookk.....", "kOOooooookk..ww", "kOoooooooookwww", "kooooooookk..ww", ".kooookkk......", "..kkkk........."], { k: "#8a4326", o: "#ffa53c", O: "#ffd9a0", w: "#ffffff" }, hx + bw / 2 - 8, G - 59);

    // 1618 Asian Fusion: wood, greenery and a glowing bar, on the ground floor of an apartment block
    const fw16 = narrow ? 42 : 64;
    const ex = Math.round(spot("asianFusion") - fw16 / 2);
    rect(c, ex, G - 46, fw16, 24, "#8f86a8");
    rect(c, ex + fw16 - 4, G - 46, 4, 24, "#6c6288");
    rect(c, ex - 1, G - 48, fw16 + 2, 3, "#4a3f68");
    for (let x = ex + 3; x < ex + fw16 - 6; x += 7) rect(c, x, G - 43, 4, 4, r() > 0.4 ? "#ffdf8a" : "#4a3f68");
    rect(c, ex - 1, G - 23, fw16 + 2, 24, "#7a4632");
    for (let x = ex; x < ex + fw16; x += 2) rect(c, x, G - 23, 1, 24, "#925a3c");
    rect(c, ex + 3, G - 15, fw16 - 6, 13, "#ffd27a");
    rect(c, ex + 3, G - 6, fw16 - 6, 4, "#8a4a3c");
    rect(c, ex + 3, G - 7, fw16 - 6, 1, "#ffffff"); // the lit bar
    for (let x = ex + 6; x < ex + fw16 - 6; x += 5) rect(c, x, G - 13, 2, 3, ["#2f9c94", "#c4283c", "#8a4a9c"][x % 3]);
    for (let x = ex + 9; x < ex + fw16 - 4; x += 11) rect(c, x, G - 15, 1, 13, "#5b3040");
    for (let x = ex - 1; x < ex + fw16; x += 2) {
      const drop = 1 + r() * 4;
      rect(c, x, G - 24, 2, drop + 1, r() > 0.5 ? "#4b8058" : "#6fae62");
    }
    if (narrow) {
      rect(c, ex + fw16 / 2 - 15, G - 40, 30, 14, "#2c1a2c");
      neon(c, "1618", ex + fw16 / 2 - 11, G - 38, "#ffe08a", 2);
    } else {
      rect(c, ex + fw16 / 2 - 26, G - 44, 52, 21, "#2c1a2c");
      neon(c, "1618", ex + fw16 / 2 - 11, G - 42, "#ffe08a", 2);
      neon(c, "ASIAN FUSION", ex + fw16 / 2 - 22, G - 30, "#ffffff");
    }
    // Their dim sum steamer, on the roof
    const steamerY = G - 58;
    sprite(c, ["...ww..ww..ww...", "..wwwwwwwwwwww..", ".tttttttttttttt.", ".tTTtTTtTTtTTtt.", ".tttttttttttttt.", "bbbbbbbbbbbbbbbb", ".tTTtTTtTTtTTtt.", ".tttttttttttttt."], { w: "#fff6e8", t: "#d8a060", T: "#b87a40", b: "#8a5a30" }, ex + fw16 / 2 - 8, steamerY + 2);

    // The mwah wall
    const lx = Math.round(spot("wall")) - 23;
    rect(c, lx, G - 31, 46, 32, "#8fcfae");
    rect(c, lx + 42, G - 31, 4, 32, "#6aa98c");
    rect(c, lx - 1, G - 33, 48, 3, "#4f7f74");
    neon(c, "MWAH", lx + 2, G - 23, "#d3203a", 2);
    rect(c, lx, G - 6, 46, 1, "#6aa98c");

    // Zilker holiday tree behind Barton Springs
    const zx = Math.round(spot("zilker"));
    const px = zx - (narrow ? 0 : 30);
    ellipse(c, px, G + 11, narrow ? 24 : 46, 7, "#d8bd94");
    ellipse(c, px, G + 11, narrow ? 21 : 42, 5, "#2fc4c0");
    ellipse(c, px - 5, G + 10, narrow ? 12 : 26, 2, "#8ff5e4");
    for (const [dx, color] of [[-12, "#ff8a5c"], [3, "#ffd166"], [14, "#ff6fa8"]] as const) rect(c, px + dx, G + 9, 2, 2, color);

    // Mount Bonnell: stairs up one side, limestone cliff on the other
    const reach = narrow ? 40 : 72;
    const bx = Math.round(spot("bonnell"));
    const peak = Math.round(h * 0.45);
    const slope = (x: number) => {
      const k = x < reach * 0.35 ? (x + reach) / (reach * 1.35) : 1 - (x - reach * 0.35) / (reach * 0.5);
      return Math.round(G + 2 - (G - peak) * Math.min(1, Math.max(0, k)) ** (x < 0 ? 1.15 : 0.45) + Math.sin(x / 5) * 1.2);
    };
    for (let x = -reach; x < reach * 0.85; x++) {
      const y = slope(x);
      const foot = G + 2 + (bank - G - 1) * Math.min(1, Math.max(0, (x + reach * 0.3) / (reach * 0.3)));
      for (let yy = y; yy < foot; yy++) {
        const cliff = x + (yy - peak) * 0.3 + Math.sin(yy / 3) * 2 > reach * 0.3;
        const band = Math.floor((yy + Math.sin(x / 9) * 2) / 4) % 3;
        rect(c, bx + x, yy, 1, 1, cliff ? ["#efd9b4", "#dcbf98", "#c7a184"][band] : r() > 0.86 ? "#dcbf98" : "#4c6e54");
      }
      rect(c, bx + x, y, 1, 2, "#8db566");
      if (r() > (x > reach * 0.2 ? 0.9 : 0.72)) ellipse(c, bx + x, y + 3 + r() * (foot - y - 5), 3, 2, r() > 0.5 ? "#2e5a4c" : "#4b8058");
    }
    for (let x = -reach + 6; x < reach * 0.05; x += 2) {
      rect(c, bx + x, slope(x) + 3, 3, 1, "#fff0d0");
      rect(c, bx + x, slope(x) + 4, 3, 1, "#a88a78");
    }
    const vx = bx + Math.round(reach * 0.2);
    rect(c, vx - 7, peak - 9, 2, 10, "#e8cfa8");
    rect(c, vx + 5, peak - 9, 2, 10, "#e8cfa8");
    rect(c, vx - 9, peak - 11, 18, 2, "#fff0d0");
    // Two people up there, looking at the view
    rect(c, vx + 11, peak - 3, 2, 4, "#e2503f");
    rect(c, vx + 11, peak - 5, 2, 2, "#4a2432");
    rect(c, vx + 14, peak - 3, 2, 4, "#46c7b8");
    rect(c, vx + 14, peak - 5, 2, 2, "#4a2432");

    // The 360 Bridge: a rust-colored arch between two limestone banks
    const span = narrow ? 38 : 82;
    const ox = Math.round(w * ANCHOR.x + travel + w * (narrow ? 0.47 : 0.4));
    const deckY = G - 9;
    c.clearRect(ox - span, 0, span * 2, h); // open water under it
    for (const side of [-1, 1]) {
      for (let k = 0; k < (side < 0 ? 34 : W - ox - span); k++) {
        const x = side < 0 ? ox - span - k : ox + span + k;
        const y = Math.round(deckY + 2 - (side > 0 ? Math.min(20, k * 0.9) : 0) + (side < 0 ? Math.max(0, k - 14) * 0.55 : 0) + Math.sin(k / 4) * 1.2);
        for (let yy = y; yy < bank + 1; yy++) rect(c, x, yy, 1, 1, ["#efd9b4", "#dcbf98", "#c7a184"][Math.floor((yy + Math.sin(x / 7) * 2) / 4) % 3]);
        rect(c, x, y, 1, 2, "#8db566");
        if (r() > 0.75) ellipse(c, x, y, 3, 3, r() > 0.5 ? "#2e5a4c" : "#4b8058");
      }
    }
    const rise = G - h * 0.38;
    const arch = (x: number) => Math.round(G + 6 - (rise + 6) * (1 - (x / span) ** 2));
    for (let x = -span; x <= span; x++) {
      const y = arch(x);
      const thick = Math.max(3, Math.abs(arch(x + 1) - y) + 2);
      if (x % 7 === 0 && y < deckY) rect(c, ox + x, y, 1, deckY - y, "#8f4a34");
      rect(c, ox + x, y, 1, thick, "#a8532f");
      rect(c, ox + x, y, 1, 1, "#e08a55");
    }
    rect(c, ox - span - 8, deckY, span * 2 + 16, 4, "#8f4a34");
    rect(c, ox - span - 8, deckY, span * 2 + 16, 1, "#ffcf9a");
  });

  const hillsNight = nightOf(hills);
  const landNight = nightOf(land);

  return (c, t, p) => {
    const i = Math.max(0, SKIES.findLastIndex((s) => p >= s.at));
    const next = Math.min(i + 1, SKIES.length - 1);
    const k = next === i ? 0 : (p - SKIES[i].at) / (SKIES[next].at - SKIES[i].at);
    const now = (part: "cloud" | "glint") => SKIES[i][part].map((color, n) => mix(color, SKIES[next][part][n], k));
    const dark = clamp((p - 0.3) / 0.5);
    const cam = Math.round(p * travel);
    /** Draw one picture with another faded in over it. */
    const fade = (a: HTMLCanvasElement, b: HTMLCanvasElement, amount: number, x = 0) => {
      c.drawImage(a, x, 0);
      c.globalAlpha = amount;
      c.drawImage(b, x, 0);
      c.globalAlpha = 1;
    };

    fade(skies[i], skies[next], k);
    c.globalAlpha = clamp((p - 0.35) / 0.4);
    c.drawImage(stars, 0, 0);
    c.globalAlpha = 1;
    // The sun gets redder as it goes down
    const sunX = w * 0.72 - p * 30;
    const sunY = ground - 34 + p * 170;
    const low = clamp(p / 0.28);
    c.save();
    c.beginPath();
    c.rect(0, 0, w, horizon); // they set behind the river, not in it
    c.clip();
    if (sunY < ground + 24) {
      disc(c, sunX, sunY, 21, mix("#ffe29a", "#ff8a4a", low));
      disc(c, sunX, sunY, 18, mix("#fffbe0", "#ffc85a", low));
      for (let n = 0; n < 4; n++) rect(c, sunX - 20, sunY + 4 + n * 4, 40, 1, mix("#ffd890", "#ff7a4a", low));
    }
    // Then the moon comes up
    const moonX = w * 0.78;
    const moonY = h * 0.2 + (1 - clamp((p - 0.5) / 0.3)) * h * 0.65;
    if (p > 0.5) {
      disc(c, moonX, moonY, 13, "#e8d8b0");
      disc(c, moonX - 1, moonY - 1, 12, "#fff6d8");
      for (const [dx, dy, s] of [[-5, -3, 3], [3, 4, 2], [5, -5, 2]]) disc(c, moonX + dx, moonY + dy, s, "#f2e2b4");
    }
    c.restore();
    const [light, shade] = now("cloud");
    for (let n = 0; n < 4; n++) cloud(c, ((((n * w * 0.34 - t * 1.5 - p * 60) % (w * 1.4)) + w * 1.4) % (w * 1.4)) - 50, h * (0.12 + (n % 3) * 0.08), 44, light, shade);
    fade(hills, hillsNight, dark, -Math.round(p * travel * 0.25));
    fade(land, landNight, dark, -cam);

    // Sun or moon on the water
    const shine = p > 0.62 ? { x: moonX, color: "#e8ecff" } : sunY < ground + 10 ? { x: sunX, color: mix("#fff6c8", "#ffb05a", low) } : null;
    if (shine) for (let y = bank + 3; y < h; y += 2) {
      const half = 3 + (y - bank) * 0.22 + Math.sin(t * 2 + y * 1.7) * 2;
      rect(c, shine.x - half + Math.sin(t * 1.5 + y) * 2, y, half * 2, 1, shine.color);
    }
    const glints = now("glint");
    // The river: glints, swan boats and kayaks all the way up
    for (let i = 0; i < 40; i++) {
      const span = w + 20;
      const x = ((((i * 53 - cam + Math.sin(t + i) * 2) % span) + span) % span) - 10;
      const y = bank + 6 + ((i * 7) % (h - bank - 6));
      rect(c, x, y, 5 + (i % 3) * 2, 1, glints[i % 3]);
    }
    for (let i = 0; i < 12; i++) {
      const x = w * 0.7 + i * w * 0.52 + Math.sin(t * 0.25 + i) * 14 - cam;
      if (x < -20 || x > w + 5) continue;
      const y = bank + 7 + ((i * 9) % 17) + Math.round(Math.sin(t * 1.4 + i));
      if (i % 2) sprite(c, KAYAK, { r: "#ffc145", b: "#e2503f", y: "#fff0d0", c: i % 4 === 1 ? "#46c7b8" : "#ff7a4d" }, x, y);
      else sprite(c, SWAN, { w: "#ffffff", o: "#ff9a3c", s: "#c9b8e8" }, x, y);
    }
    // String lights over the taco truck
    const tx = spot("d10") - cam;
    for (let i = 0; i < 13; i++) rect(c, tx - 38 + i * 6, G - 46 + Math.sin((i / 12) * Math.PI) * 4, 2, 2, Math.sin(t * 3 + i * 2) > 0 ? "#fff3b0" : "#ff9a5a");
    // Hearts drift up from the wall
    for (let i = 0; i < 4; i++) {
      const up = (t * 7 + i * 9) % 36;
      sprite(c, ["r.r", "rrr", ".r."], { r: "#ff5c7a" }, spot("wall") - cam - 15 + i * 9 + Math.sin(up / 5 + i) * 2, G - 37 - up);
    }
    // Steam from the dumplings
    for (let i = 0; i < 6; i++) {
      const up = (t * 5 + i * 3) % 18;
      rect(c, spot("asianFusion") - cam - 5 + (i % 3) * 5 + Math.sin(up / 3 + i) * 2, G - 58 - up, up < 9 ? 2 : 1, 2, up < 12 ? "#fff6f0" : "#c9b8d8");
    }
    // The Zilker tree: strings of lights hung from a moonlight tower
    const zx = Math.round(spot("zilker") + (narrow ? 0 : 34)) - cam;
    if (zx > -30 && zx < w + 30) {
      const tall = 66;
      const wide = narrow ? 17 : 22;
      rect(c, zx, G - tall - 2, 1, tall + 2, "#8d7a94");
      for (let s = -5; s <= 5; s++) {
        for (let k = 3; k < tall; k += 2) {
          const x = zx + ((s / 5) * wide * k) / tall;
          const lit = Math.sin(t * 2.5 + k * 0.35 + s) > -0.5;
          rect(c, x, G - tall + k, 1, 1, lit ? ["#ff5c5c", "#ffd84d", "#5fe08a", "#5cb8ff", "#ff8ad0", "#ffffff"][(s + 5) % 6] : "#5a3a68");
        }
      }
      sprite(c, ["...y...", "...y...", "yyyyyyy", ".yywyy.", "..yyy..", ".yy.yy."], { y: "#ffe08a", w: "#ffffff" }, zx - 3, G - tall - 6);
    }
    // The colony pouring out from under the bridge
    for (let i = 0; i < 90; i++) {
      const k = (i / 90 + t * 0.05) % 1;
      const x = w * 0.02 + k * w * 1.05 - cam * 0.9 + Math.sin(i * 12.9) * 9;
      const y = ground + 10 - k ** 0.6 * h * 0.44 + Math.sin(k * 8 + t) * 6 + Math.sin(i * 7.7) * 13 * (0.3 + k);
      if (x < -4 || x > w) continue;
      const up = Math.sin(t * 12 + i) > 0 ? 1 : 0;
      rect(c, x, y - up, 2, 1, "#2a1546");
      rect(c, x + 2, y, 1, 1, "#2a1546");
      rect(c, x + 3, y - up, 2, 1, "#2a1546");
    }
    // Two bats in cowboy hats
    [[-17, 5], [3, -6]].forEach(([dx, dy], i) => {
      const x = w * ANCHOR.x + dx;
      const y = h * 0.36 + dy + Math.sin(t * 2 + i * 2) * 2;
      const up = Math.sin(t * 11 + i * 1.5) > 0;
      sprite(c, up ? BAT_UP : BAT_DOWN, { b: mix("#2a1546", "#7a5cc4", dark), B: mix("#8a4a9c", "#c4a8f0", dark), w: "#ffffff", p: "#ff8fa8" }, x, y);
      sprite(c, HAT, i ? { h: "#fff0d0", k: "#d8432f" } : { h: "#b8743c", k: "#ffe08a" }, x + 3, y - (up ? 2 : 4));
    });
  };
}
