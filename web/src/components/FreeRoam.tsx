import { type PointerEvent, useRef, type WheelEvent } from "react";
import { signFor } from "../austin";
import { TRIP } from "../scenery";
import { MAX_SCORE } from "../types";

interface Props {
  /** Where the bats are heading, as a score. */
  at: number;
  onMove: (at: number) => void;
  onBack: () => void;
}

/** After the game: look around the whole route by dragging, scrolling, or with the slider and arrow keys. */
export function FreeRoam({ at, onMove, onBack }: Props) {
  const drag = useRef<{ x: number; time: number; speed: number } | null>(null);

  const moveBy = (pixels: number) => {
    const score = at + ((pixels / innerWidth) * MAX_SCORE) / TRIP;
    onMove(Math.min(MAX_SCORE, Math.max(0, score)));
  };

  function start(e: PointerEvent) {
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, time: e.timeStamp, speed: 0 };
  }
  function move(e: PointerEvent) {
    const last = drag.current;
    if (!last) return;
    const pixels = last.x - e.clientX;
    drag.current = { x: e.clientX, time: e.timeStamp, speed: pixels / Math.max(1, e.timeStamp - last.time) };
    moveBy(pixels);
  }
  function end(e: PointerEvent) {
    const last = drag.current;
    drag.current = null;
    // Let go while moving and it keeps gliding
    if (last && e.timeStamp - last.time < 60) moveBy(last.speed * 220);
  }
  const wheel = (e: WheelEvent) => moveBy((e.deltaX + e.deltaY) * (e.deltaMode ? 30 : 1));

  return (
    <>
      <div
        className="roam"
        onPointerDown={start}
        onPointerMove={move}
        onPointerUp={end}
        onPointerCancel={() => (drag.current = null)}
        onWheel={wheel}
      />
      <section className="panel roambar" onWheel={wheel}>
        <label htmlFor="roam">Drag or scroll to look around</label>
        <input
          id="roam"
          type="range"
          autoFocus
          min={0}
          max={MAX_SCORE}
          step={5}
          value={at}
          aria-valuetext={signFor(at)}
          onChange={(e) => onMove(Number(e.target.value))}
        />
        <button className="main" onClick={onBack}>
          Back to results
        </button>
      </section>
    </>
  );
}
