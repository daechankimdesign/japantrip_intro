// Looking at a page up close: two fingers zoom it, one moves it, a double tap goes in and out again. It follows the fingers
// 1:1, gives a little past its limits and settles back inside them when let go.
import { useLayoutEffect, useRef } from 'preact/hooks';
import { isCalm } from './motion';

export interface Rect { x: number; y: number; w: number; h: number }
export interface View { x: number; y: number; z: number }
/** How far in it goes, and how far a double tap goes. */
export const MOST = 4, TAP = 2.4;
const SETTLE = 'transform .5s cubic-bezier(.2,.85,.25,1)';

/** The nearest place where the page fills `area`, or stands in its middle while it is smaller. `rest` is where it lies unzoomed. */
export function settled(v: View, rest: Rect, area: Rect): View {
  const z = Math.min(MOST, Math.max(1, v.z));
  const axis = (at: number, from: number, size: number, lo: number, room: number) => (size * z <= room + 0.01 ? lo + (room - size * z) / 2 : Math.min(lo, Math.max(lo + room - size * z, from + at))) - from;
  return { z, x: axis(v.x, rest.x, rest.w, area.x, area.w), y: axis(v.y, rest.y, rest.h, area.y, area.h) };
}
/** Zoomed to `z` with the point under (x, y) staying where it is. */
export function around(v: View, z: number, x: number, y: number, rest: Rect): View {
  const a = x - rest.x, b = y - rest.y;
  return { z, x: a - ((a - v.x) * z) / v.z, y: b - ((b - v.y) * z) / v.z };
}

type Finger = { x: number; y: number };
class Zoom {
  el: HTMLElement | null = null;
  rest!: Rect; area!: Rect;
  /** Screen px per stage px. */
  k = 1;
  tell: (near: boolean, still: boolean) => void = () => {};
  private at: View = { x: 0, y: 0, z: 1 };
  private fingers = new Map<number, Finger>();
  private from: { at: View; mid: Finger; far: number } | null = null;
  private trail: { t: number; x: number; y: number }[] = [];
  private tap = { t: 0, x: 0, y: 0, still: false, last: 0, lx: 0, ly: 0 };

  private place(e: { clientX: number; clientY: number }): Finger {
    const b = this.el!.closest('.stage')!.getBoundingClientRect();
    return { x: (e.clientX - b.left) / this.k, y: (e.clientY - b.top) / this.k };
  }
  private draw(v: View, moving = 'none') {
    if (!this.el) return;
    this.el.style.transition = isCalm() ? 'none' : moving;
    this.el.style.transform = `translate(${v.x.toFixed(2)}px, ${v.y.toFixed(2)}px) scale(${v.z.toFixed(4)})`;
  }
  private letGo(v: View) { this.at = settled(v, this.rest, this.area); this.draw(this.at, SETTLE); this.tell(this.at.z > 1.01, true); }
  home() { this.fingers.clear(); this.from = null; this.letGo({ x: 0, y: 0, z: 1 }); }
  /** The screen changed size: stay as close as before, inside the new limits. */
  fit() { this.at = settled(this.at, this.rest, this.area); this.draw(this.at); }

  /** Everything is measured from here again, whenever a finger comes or goes. */
  private begin() {
    const f = [...this.fingers.values()], mid = { x: f.reduce((s, p) => s + p.x, 0) / f.length, y: f.reduce((s, p) => s + p.y, 0) / f.length };
    this.from = { at: this.at, mid, far: f.length > 1 ? Math.hypot(f[0].x - f[1].x, f[0].y - f[1].y) || 1 : 0 };
    this.trail = [];
  }
  down = (e: PointerEvent) => {
    if (!this.el || (e.target as Element).closest('button') || this.fingers.size > 1 || (e.pointerType === 'mouse' && e.button)) return;
    if (!this.fingers.size) {
      // Catch it where it is, even while it settles.
      const m = new DOMMatrix(getComputedStyle(this.el).transform);
      this.at = { x: m.e, y: m.f, z: m.a };
      this.draw(this.at);
    }
    const p = this.place(e);
    this.fingers.set(e.pointerId, p);
    this.tap = { ...this.tap, t: e.timeStamp, x: p.x, y: p.y, still: this.fingers.size === 1 };
    this.begin();
    try { (e.currentTarget as Element).setPointerCapture(e.pointerId); } catch { /* it still works without */ }
  };
  move = (e: PointerEvent) => {
    if (!this.fingers.has(e.pointerId) || !this.from) return;
    this.fingers.set(e.pointerId, this.place(e));
    const f = [...this.fingers.values()], { at, mid, far } = this.from, two = f.length > 1;
    const x = two ? (f[0].x + f[1].x) / 2 : f[0].x, y = two ? (f[0].y + f[1].y) / 2 : f[0].y;
    if (Math.hypot(f[0].x - this.tap.x, f[0].y - this.tap.y) > 8) this.tap.still = false;
    if (!two && (this.tap.still || at.z < 1.01)) return;
    let z = two ? (at.z * Math.hypot(f[0].x - f[1].x, f[0].y - f[1].y)) / far : at.z;
    if (z < 1) z = 1 - (1 - z) * 0.35; else if (z > MOST) z = MOST + (z - MOST) * 0.25;
    const v = around(at, z, mid.x, mid.y, this.rest), free = { z, x: v.x + x - mid.x, y: v.y + y - mid.y }, held = settled(free, this.rest, this.area);
    // Past an edge it follows a third of the way. While two fingers hold it, it goes where they go.
    this.at = two ? free : { z, x: held.x + (free.x - held.x) * 0.35, y: held.y + (free.y - held.y) * 0.35 };
    this.draw(this.at);
    this.trail.push({ t: e.timeStamp, x, y });
    while (this.trail.length > 2 && e.timeStamp - this.trail[0].t > 90) this.trail.shift();
    this.tell(this.at.z > 1.01, false);
  };
  up = (e: PointerEvent) => {
    if (!this.fingers.delete(e.pointerId)) return;
    if (this.fingers.size) return this.begin();
    this.from = null;
    const { tap, trail } = this, last = trail[trail.length - 1], span = last ? last.t - trail[0].t : 0;
    if (tap.still && e.type === 'pointerup' && e.timeStamp - tap.t < 300) {
      const twice = e.timeStamp - tap.last < 350 && Math.hypot(tap.x - tap.lx, tap.y - tap.ly) < 36;
      this.tap = { ...tap, last: twice ? 0 : e.timeStamp, lx: tap.x, ly: tap.y };
      if (twice) return this.at.z > 1.01 ? this.home() : this.letGo(around(this.at, TAP, tap.x, tap.y, this.rest));
    }
    // It coasts on a little from a flick, not from a finger that had come to rest.
    const coast = span > 15 && e.timeStamp - last.t < 60 && this.at.z > 1.01 ? 180 / span : 0;
    this.letGo({ z: this.at.z, x: this.at.x + (coast ? (last.x - trail[0].x) * coast : 0), y: this.at.y + (coast ? (last.y - trail[0].y) * coast : 0) });
  };
  /** A trackpad or a mouse wheel. */
  wheel = (e: WheelEvent) => {
    if (!this.el || (!e.ctrlKey && this.at.z < 1.01)) return;
    e.preventDefault();
    const p = this.place(e), z = Math.min(MOST, Math.max(1, this.at.z * Math.exp(-e.deltaY * 0.01)));
    this.at = settled(e.ctrlKey ? around(this.at, z, p.x, p.y, this.rest) : { ...this.at, x: this.at.x - e.deltaX / this.k, y: this.at.y - e.deltaY / this.k }, this.rest, this.area);
    this.draw(this.at);
    this.tell(this.at.z > 1.01, true);
  };
  /** Two fingers, or one while it is close, are the page's own: the browser must not scroll or zoom with them. */
  touch = (e: TouchEvent) => { if (e.cancelable && (e.touches.length > 1 || this.at.z > 1.01)) e.preventDefault(); };
}

/** `rest` and `area` are in stage px. `tell` hears whether it is close, and whether it has been let go. */
export function useZoom(rest: Rect, area: Rect, k: number, tell: (near: boolean, still: boolean) => void) {
  const own = useRef<Zoom>(), it = (own.current ??= new Zoom()), field = useRef<HTMLElement>(null);
  it.rest = rest; it.area = area; it.k = k; it.tell = tell;
  useLayoutEffect(() => it.fit(), [rest.x, rest.y, rest.w, rest.h, area.w, area.h]);
  useLayoutEffect(() => {
    const el = field.current!;
    el.addEventListener('wheel', it.wheel, { passive: false });
    el.addEventListener('touchmove', it.touch, { passive: false });
    return () => { el.removeEventListener('wheel', it.wheel); el.removeEventListener('touchmove', it.touch); };
  }, []);
  return { home: () => it.home(), page: (el: HTMLElement | null) => { it.el = el; }, field: { ref: field, onPointerDown: it.down, onPointerMove: it.move, onPointerUp: it.up, onPointerCancel: it.up } };
}
