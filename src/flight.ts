import { camera, OVER_JAPAN } from './geo';
import { CROSSING } from './motion';

/** Over Korea, where the crossing starts. Any closer and the picture, 4 px to each of ours, goes soft on a phone. */
export const KOREA = camera(0, -250, 1.4);
/** Quick at first, with most of its time left for Japan. */
const EASES = [0.4, 0, 0.12, 1] as const;
export const GLIDE = `cubic-bezier(${EASES.join()})`;
/** GLIDE itself: how far along at this part of the time, both 0 to 1. */
export function glide(part: number): number {
  if (part <= 0 || part >= 1) return Math.min(1, Math.max(0, part));
  const [a, b, c, d] = EASES, on = (p: number, q: number, u: number) => 3 * (1 - u) ** 2 * u * p + 3 * (1 - u) * u * u * q + u ** 3;
  let low = 0, high = 1;
  for (let n = 0; n < 30; n++) { const u = (low + high) / 2; if (on(a, c, u) < part) low = u; else high = u; }
  return on(b, d, low);
}

/** The line that the sleigh flies, in map px. */
const LINE = [[76, 426], [156, 356], [262, 380], [347, 461]] as const;
export const ROUTE = `M${LINE[0].join(' ')} C ${LINE.slice(1).map((p) => p.join(' ')).join(' ')}`;
const at = (u: number) => [0, 1].map((n) => (1 - u) ** 3 * LINE[0][n] + 3 * (1 - u) ** 2 * u * LINE[1][n] + 3 * (1 - u) * u * u * LINE[2][n] + u ** 3 * LINE[3][n]);
/** Points on the line, each with how much of its length lies behind it. */
const steps = Array.from({ length: 241 }, (_, i) => ({ u: i / 240, far: 0 }));
steps.forEach((s, i) => { if (i) { const [x, y] = at(s.u), [a, b] = at(steps[i - 1].u); s.far = steps[i - 1].far + Math.hypot(x - a, y - b); } });

/** The sleigh's picture with its shadow, and the spot in it, the nose of the first bird, that runs on the line. */
export const SLEIGH = { w: 149.88, h: 86.2, x: 0.93736, y: 0.29605 };
/** How the sleigh stands on the screen, `part` 0 to 1 of the way through the camera's move. It is one plain movement with the camera's
    worked in, on a layer of its own: inside the map, which moves too, Safari on iPhone draws it only once all has come to rest. */
export function sleighAt(part: number): string {
  const e = glide(part), far = glide(Math.min(1, (part * CROSSING.camera) / CROSSING.plane)) * steps[steps.length - 1].far;
  const i = Math.max(1, steps.findIndex((s) => s.far >= far - 1e-9)), a = steps[i - 1], b = steps[i], u = a.u + (b.u - a.u) * Math.min(1, (far - a.far) / (b.far - a.far));
  const [x, y] = at(u), [x0, y0] = at(Math.max(0, u - 0.002)), [x1, y1] = at(Math.min(1, u + 0.002));
  const [from, to] = [KOREA, OVER_JAPAN].map((v) => v.match(/-?[\d.]+/g)!.map(Number)), [cx, cy, z] = from.map((v, n) => v + (to[n] - v) * e);
  // It stays about the same size on the screen.
  return `translate(${(cx + z * x).toFixed(2)}px, ${(cy + z * y).toFixed(2)}px) rotate(${((Math.atan2(y1 - y0, x1 - x0) * 180) / Math.PI + 16).toFixed(2)}deg) scale(${(z * (0.8 - 0.28 * e)).toFixed(4)})`;
}
/** The whole flight, for the browser to play by itself. */
export const flight = () => Array.from({ length: 85 }, (_, i) => ({ transform: sleighAt(i / 84) }));
