// The one place that lies far off the Tokyo map has a small map of its own. It hangs where it truly is, 24 km down the same
// ground. The camera does not run all that way, which would make her dizzy: it leans in a little, a haze comes over the map,
// and when that clears the camera is there and slowly comes to rest.
import { onTokyo, type Fit } from './geo';

type Point = [x: number, y: number];
/** Where the camera is over the city map: map px times `z`, plus x and y. */
export interface At { x: number; y: number; z: number }

/** The picture. `at`: the middle of the small map, on the Tokyo map. `scale`: Tokyo map px per px of its own, in which the rest is given. */
export const FAR = { at: onTokyo([35.510029, 139.468094]), scale: 37 / 205, map: { x: -160, y: -320, w: 320, h: 610 } };
/** How close the camera is there, and the point of the screen that it leans towards. Art px. */
export const NEAR = 2.2 / FAR.scale, EYE: Point = [195, 420];
/** Seconds: all the way there, all the way back, a change of mind on the way, and how early what waits for the arrival may come up. */
export const THERE = 2, BACK = 1.5, TURN = 0.6, EARLY = 0.45;
/** How far the camera leans in as it leaves the city, and how far back it is over the far place. More makes her dizzy. */
const LEAN = 1.1, STAND = 0.93;
/** The haze: when it is all there, and when it begins to clear, as parts of the trip. The camera changes maps in between, at `CUT`. */
export const HAZE = { full: 0.26, clear: 0.62 }, CUT = 0.44;

const clamp = (v: number) => Math.min(1, Math.max(0, v)), isFar = (c: At) => c.z > 5.5;
/** How much of the small map shows: all of it there, nothing of it over the city. */
export const veil = (z: number) => clamp((z - 5.5) / 3);
/** The camera closer or further, with the same spot under its eye. */
const zoomed = (c: At, z: number): At => ({ x: EYE[0] - ((EYE[0] - c.x) * z) / c.z, y: EYE[1] - ((EYE[1] - c.y) * z) / c.z, z });
const mix = (a: At, b: At, t: number): At => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t });

/** The whole trip: the moments of the camera, when each of them is (0 to 1), how long it takes, and whether it changes maps.
    Broken off before the change, it only has to come to rest again. */
export function journey(from: At, to: At, steps = 60): { path: At[]; when: number[]; time: number; cut: boolean } {
  const rest = (t: number) => 1 - (1 - t) ** 3;
  if (isFar(from) === isFar(to)) {
    const when = Array.from({ length: steps + 1 }, (_, i) => i / steps);
    return { path: when.map((t) => mix(from, to, rest(t))), when, time: TURN, cut: false };
  }
  const there = isFar(to), half = steps / 2, part = Array.from({ length: half + 1 }, (_, i) => i / half);
  const off = zoomed(from, there ? Math.max(from.z, Math.min(from.z * LEAN, 3.4)) : Math.min(from.z, NEAR * STAND)), on = zoomed(to, to.z * (there ? STAND : LEAN));
  return {
    path: [...part.map((t) => mix(from, off, t * t * (3 - 2 * t))), ...part.map((t) => mix(on, to, rest(t)))],
    when: [...part.map((t) => t * CUT), ...part.map((t) => CUT + t * (1 - CUT))], time: there ? THERE : BACK, cut: true,
  };
}
/** Whether a point of the city map, in map px, has a picture under it on the trip. For the tests: no edge may ever show. */
export function covered([x, y]: Point, z: number): boolean {
  if (x >= 0 && x <= 390 && y >= 0 && y <= 844) return true;
  const u = (x - FAR.at[0]) / FAR.scale, v = (y - FAR.at[1]) / FAR.scale, { map } = FAR;
  return veil(z) === 1 && u >= map.x && u <= map.x + map.w && v >= map.y && v <= map.y + map.h;
}
/** The part of the art that shows on a phone: left, top, right, bottom. */
export const screenOf = (f: Fit): [number, number, number, number] => [-f.x / f.m, -f.y / f.m, (f.w - f.x) / f.m, (f.h - f.y) / f.m];
