import { useEffect, useRef } from "react";
import { austin } from "../austin";
import { type Ctx, rect } from "../pixel";
import { ANCHOR, paintScenery, TRIP } from "../scenery";
import { MAX_SCORE, POINTS, TIERS } from "../types";

interface Props {
  /** Where the travellers are, or are heading to. */
  score: number;
  /** While moving after an answer: the score it started from. Shows the tier lines. */
  from: number | null;
  /** Free roam: follow the score closely instead of flying to it. */
  roaming: boolean;
  onCross: (tier: number) => void;
  onArrive: () => void;
}

const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** The full-screen pixel scene. Draws small, then CSS scales it up. */
export function Backdrop({ score, from, roaming, onCross, onArrive }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const labels = useRef<HTMLDivElement>(null);
  const here = useRef(score);
  const latest = useRef({ score, from, roaming, onCross, onArrive });
  latest.current = { score, from, roaming, onCross, onArrive };

  useEffect(() => {
    const el = canvas.current!;
    const c = el.getContext("2d")!;
    let paint = paintScenery(1, 1);
    let w = 0;
    let h = 0;
    const resize = () => {
      const { innerWidth: W, innerHeight: H } = window;
      const scale = Math.max(1, Math.min(6, Math.round(Math.min(H / 190, W / 125))));
      w = el.width = Math.ceil(W / scale);
      h = el.height = Math.ceil(H / scale);
      el.style.width = `${w * scale}px`;
      el.style.height = `${h * scale}px`;
      paint = paintScenery(w, h);
    };
    resize();
    addEventListener("resize", resize);

    let trip: { start: number; end: number; began: number; ms: number } | null = null;
    let sparks: { x: number; y: number; dx: number; dy: number; born: number }[] = [];
    let crossed = 0;
    let frame = 0;
    let before = 0;

    const draw = (now: number) => {
      frame = requestAnimationFrame(draw);
      const t = still() ? 0 : now / 1000;
      const { score: target, from: start, roaming: free } = latest.current;
      const gap = target - here.current;
      if (free) {
        trip = null;
        here.current = still() || Math.abs(gap) < 0.05 ? target : here.current + gap * (1 - Math.exp((before - now) / 90));
      }
      before = now;
      if (trip?.end !== target && here.current !== target) {
        const far = Math.abs(target - here.current);
        trip = { start: here.current, end: target, began: now, ms: still() ? 0 : start === null ? 500 : 900 + far * 16 };
        crossed = 0;
      }
      if (trip) {
        const k = trip.ms ? Math.min(1, (now - trip.began) / trip.ms) : 1;
        here.current = trip.start + (trip.end - trip.start) * (1 - (1 - k) ** 2.2);
        if (start !== null) {
          TIERS.forEach((tier, i) => {
            if (i >= crossed && here.current >= start + POINTS[tier] - 0.5) {
              crossed = i + 1;
              latest.current.onCross(i);
            }
          });
        }
        if (k === 1) {
          const gained = trip.end - trip.start;
          trip = null;
          if (start !== null) {
            const count = still() || gained < 60 ? 0 : gained;
            sparks = Array.from({ length: count }, (_, i) => ({ x: ANCHOR.x * w, y: ANCHOR.y * h, dx: Math.cos(i * 2.4) * (12 + (i % 9) * 7), dy: Math.sin(i * 2.4) * (12 + (i % 7) * 7), born: now }));
            latest.current.onArrive();
          }
        }
      }
      paint(c, t, here.current / MAX_SCORE);
      if (start !== null) drawLines(c, w, h, start);
      placeLabels(start, crossed);
      sparks = sparks.filter((s) => now - s.born < 1300);
      for (const s of sparks) {
        const age = (now - s.born) / 1000;
        rect(c, s.x + s.dx * age, s.y + s.dy * age + 22 * age * age, age < 0.7 ? 2 : 1, age < 0.7 ? 2 : 1, age % 0.2 < 0.1 ? "#ffffff" : "#ffe08a");
      }
    };

    /** Screen position of a tier line, as a fraction of the way across the screen. */
    const place = (lineScore: number) => ANCHOR.x + 0.05 + ((lineScore - here.current) / MAX_SCORE) * TRIP;
    const drawLines = (ctx: Ctx, width: number, height: number, start: number) => {
      for (const tier of TIERS) {
        const at = place(start + POINTS[tier]);
        const color = here.current >= start + POINTS[tier] - 0.5 ? "#ffffff" : "#ffffff90";
        for (let y = 0; y < height * 0.86; y += 6) rect(ctx, at * width, y, 1, 3, color);
      }
    };
    const placeLabels = (start: number | null, lit: number) => {
      const box = labels.current!;
      box.hidden = start === null;
      if (start === null) return;
      TIERS.forEach((tier, i) => {
        const node = box.children[i] as HTMLElement;
        node.style.left = `${place(start + POINTS[tier]) * 100}%`;
        node.classList.toggle("lit", i < lit);
      });
    };

    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      removeEventListener("resize", resize);
    };
  }, []);

  return (
    <div className="backdrop" aria-hidden="true">
      <canvas ref={canvas} />
      <div ref={labels} className="lines" hidden>
        {TIERS.map((tier) => (
          <span key={tier}>
            {austin.tiers[tier]} <b>+{POINTS[tier]}</b>
          </span>
        ))}
      </div>
    </div>
  );
}
