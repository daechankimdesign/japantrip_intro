// Dragging the map: it follows the finger 1:1, coasts when let go, stretches past its edge and springs back.
import { useEffect, useLayoutEffect, useRef } from 'preact/hooks';
import { GIVE } from './geo';
import { capture, isCalm } from './motion';

type XY = [x: number, y: number];
export interface Room { min: XY; max: XY }
/** Past its limit the map follows less and less, and never further than GIVE. */
const rubber = (over: number) => Math.sign(over) * (1 - 1 / (Math.abs(over) / (GIVE * 2.2) + 1)) * GIVE;
const unrubber = (shown: number) => { const a = Math.min(Math.abs(shown), GIVE * 0.95); return Math.sign(shown) * (a / (GIVE - a)) * GIVE * 2.2; };
const inside = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

class Pan {
  el: HTMLElement | null = null;
  room: Room = { min: [0, 0], max: [0, 0] };
  /** Screen px per map px. */
  scale = 1;
  /** Told every time the map moves. */
  moved: Set<() => void> | null = null;
  /** A drag must not also press the tile it started on. */
  dragged = false;
  /** Where the finger and its speed would have it. What shows is this, held back past the limit. */
  private at: XY = [0, 0];
  private v: XY = [0, 0];
  private frame = 0;
  private hold: { id: number; from: XY; raw: XY; trail: { t: number; p: XY }[] } | null = null;

  private edge(i: 0 | 1, v: number) { return inside(v, this.room.min[i], this.room.max[i]); }
  private show() {
    const [x, y] = this.at.map((v, i) => { const b = this.edge(i as 0 | 1, v); return b + rubber(v - b); });
    if (this.el) this.el.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0)`;
    this.moved?.forEach((f) => f());
  }
  stop() { cancelAnimationFrame(this.frame); this.frame = 0; }

  /** Back to the middle, together with the camera's own move. */
  home(transition: string) {
    this.stop();
    this.hold = null;
    this.at = [0, 0]; this.v = [0, 0];
    if (this.el) this.el.style.transition = transition;
    this.show();
  }
  down = (e: PointerEvent) => {
    if (this.hold || !this.el) return;
    this.stop();
    this.dragged = false;
    // Catch it where it is, even in the middle of a move.
    const now = new DOMMatrix(getComputedStyle(this.el).transform);
    this.at = [now.e, now.f].map((v, i) => { const b = this.edge(i as 0 | 1, v); return b + unrubber(v - b); }) as XY;
    this.el.style.transition = 'none';
    this.show();
    this.hold = { id: e.pointerId, from: [e.clientX, e.clientY], raw: this.at, trail: [{ t: e.timeStamp, p: [e.clientX, e.clientY] }] };
  };
  move = (e: PointerEvent) => {
    const h = this.hold;
    if (!h || e.pointerId !== h.id) return;
    const p: XY = [e.clientX, e.clientY];
    if (!this.dragged) {
      if (Math.hypot(p[0] - h.from[0], p[1] - h.from[1]) < 7) return;
      this.dragged = true;
      h.from = p; // no jump when the drag begins
      capture(e);
    }
    this.at = h.raw.map((r, i) => r + (p[i] - h.from[i]) / this.scale) as XY;
    h.trail = [...h.trail.filter((q) => e.timeStamp - q.t < 90), { t: e.timeStamp, p }];
    this.show();
  };
  up = (e: PointerEvent) => {
    const h = this.hold;
    if (!h || e.pointerId !== h.id) return;
    this.hold = null;
    const a = h.trail[0], dt = (e.timeStamp - a.t) / 1000;
    this.v = this.dragged && dt > 0.01 && e.type === 'pointerup'
      ? [0, 1].map((i) => inside(([e.clientX, e.clientY][i] - a.p[i]) / dt / this.scale, -2600, 2600)) as XY : [0, 0];
    this.settle();
  };
  /** The room has changed: to the nearest place inside it, in step with the camera. */
  glide(transition: string) {
    if (this.hold || !this.el) return;
    this.stop();
    this.at = [this.edge(0, this.at[0]), this.edge(1, this.at[1])]; this.v = [0, 0];
    this.el.style.transition = transition;
    this.show();
  }
  settle() {
    if (this.hold) return;
    this.stop();
    if (isCalm()) { this.at = [this.edge(0, this.at[0]), this.edge(1, this.at[1])]; return this.show(); }
    let last = performance.now();
    const tick = (now: number) => {
      let dt = Math.min(0.05, Math.max(0, (now - last) / 1000)), busy = false;
      last = now;
      for (; dt > 0; dt -= 1 / 240) for (const i of [0, 1] as const) {
        const d = Math.min(dt, 1 / 240), over = this.at[i] - this.edge(i, this.at[i]);
        this.v[i] += over ? (-190 * over - 24 * this.v[i]) * d : -3.2 * this.v[i] * d;
        this.at[i] += this.v[i] * d;
      }
      for (const i of [0, 1] as const) {
        const b = this.edge(i, this.at[i]);
        if (Math.abs(this.v[i]) < 6 && Math.abs(this.at[i] - b) < 0.3) { this.at[i] = b; this.v[i] = 0; } else busy = true;
      }
      this.show();
      this.frame = busy ? requestAnimationFrame(tick) : 0;
    };
    this.frame = requestAnimationFrame(tick);
  }
}

/** `free`: she may drag. Otherwise the map goes back to the middle with `back`, the camera's own transition.
 *  So it does when `set` changes: other pins have a middle of their own, and an earlier drag must not push them off it. */
export function usePan(free: boolean, set: string, room: Room, scale: number, back: string, moved: Set<() => void>) {
  const own = useRef<Pan>(), it = (own.current ??= new Pan());
  it.room = room; it.scale = scale; it.moved = moved;
  // Before the next frame is drawn, so that map and camera never part, not even for one frame.
  const shown = useRef(set);
  useLayoutEffect(() => { if (!free || shown.current !== set) it.home(back); shown.current = set; }, [free, set]);
  useLayoutEffect(() => { if (free) it.glide(back); }, [...room.min, ...room.max]);
  useEffect(() => () => it.stop(), []);
  return {
    ref: (el: HTMLElement | null) => { it.el = el; },
    onPointerDown: (e: PointerEvent) => { it.dragged = false; if (free) it.down(e); },
    onPointerMove: it.move, onPointerUp: it.up, onPointerCancel: it.up,
    onClickCapture: (e: Event) => { if (it.dragged) { it.dragged = false; e.stopPropagation(); e.preventDefault(); } },
  };
}
