// The one place that lies far off the Tokyo map has a small map of its own. It hangs where it truly is, 24 km down the same
// ground. The camera does not run all that way: it sets off towards it, a haze comes over the map, the maps change while
// the ground runs, and when the haze clears it comes to rest at the other place.
import { onTokyo, type Fit } from './geo';

type Point = [x: number, y: number];
/** Where the camera is over the city map: map px times `z`, plus x and y. */
export interface At { x: number; y: number; z: number }

/** The picture. `at`: the middle of the small map, on the Tokyo map. `scale`: Tokyo map px per px of its own, in which the rest is given. */
export const FAR = { at: onTokyo([35.510029, 139.468094]), scale: 37 / 205, map: { x: -160, y: -320, w: 320, h: 610 } };
/** How close the camera is there, and the point of the screen that it leans towards. Art px. */
export const NEAR = 2.2 / FAR.scale, EYE: Point = [195, 420];
/** Seconds: all the way there, all the way back, a change of mind on the way, and how early what waits for the arrival may come up. */
export const THERE = 2.6, BACK = 1.8, TURN = 0.6, EARLY = 0.45;
/** The haze: when it is all there, and when it begins to clear, as parts of the trip. The camera changes maps in between, at `CUT`. */
export const HAZE = { full: 0.26, clear: 0.62 }, CUT = 0.44;
/** Which way the ground runs on the way there: up and to the right, for the museum lies to the south-west. */
const WAY: Point = [0.33, -0.944];
/** How far the ground runs before the change of maps, art px, and how many times that after it. It gathers speed as a square and loses it as a cube,
    and with these two the speed is the same on both sides of the change. */
const ON = 660, OFF = (2 * (1 - CUT)) / (3 * CUT);
/** How long the two maps show over each other, as a part of the trip, while both run alike. */
const BLEND = 0.17;
/** Past its edges each map goes on as in a mirror, so that it can run: the city to the south and the west, the other to the north and
    the east. `trim`: a thin line along the edge of the picture stays out, in its own px. */
export const MIRROR = { city: { x: 0, y: 0, w: 390, h: 844, trim: 0.75, east: false, south: true, rows: 2 }, far: { ...FAR.map, trim: 3, east: true, south: false, rows: 1 } };

const clamp = (v: number) => Math.min(1, Math.max(0, v)), isFar = (c: At) => c.z > 5.5;
/** How much of the small map shows: all of it there, nothing of it over the city. */
export const veil = (z: number) => clamp((z - 5.5) / 3);
const mix = (a: At, b: At, t: number): At => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t });

/** The ground run on by `by` art px, the way there. */
const ran = (c: At, by: number): At => ({ x: c.x + WAY[0] * by, y: c.y + WAY[1] * by, z: c.z });
/** Whether there is still map in the corner that the camera runs towards: south-west over the city, north-east from the far place. */
const shows = (c: At) => { const [x, y] = isFar(c) ? [560, -100] : [-170, 950]; return covered([(x - c.x) / c.z, (y - c.y) / c.z], c.z); };

/** The whole trip as one move: the ground gathers speed, the maps change in the haze while it runs, and it comes to rest at the
    other place. `path`: the moments of the camera, when each of them is (0 to 1), how long it takes, and whether it changes maps.
    `over`: the city lies over the far map for a moment around the change, running at the same speed. How much of it shows, and where.
    Broken off before the change, it only has to come to rest again. */
export function journey(from: At, to: At, steps = 60): { path: At[]; when: number[]; time: number; cut: boolean; over: { at: At; seen: number }[] } {
  const rest = (t: number) => 1 - (1 - t) ** 3;
  if (isFar(from) === isFar(to)) {
    const when = Array.from({ length: steps + 1 }, (_, i) => i / steps);
    return { path: when.map((t) => mix(from, to, rest(t))), when, time: TURN, cut: false, over: [] };
  }
  const there = isFar(to), sign = there ? 1 : -1, half = steps / 2, part = Array.from({ length: half + 1 }, (_, i) => i / half);
  // Turned back on the way it may already be far out. Then it runs only as far as there is map.
  let on = ON;
  while (on > 0 && !shows(ran(from, sign * on))) on -= 60;
  on = Math.max(0, on);
  const after = on * OFF, off = part.map((t) => ran(from, sign * on * t * t)), back = part.map((t) => ran(to, -sign * after * (1 - rest(t))));
  const speed = (t: number) => (t * (1 - CUT)) / CUT;
  // There, the city runs on past the change and fades. Back, it is already running before the change, and fades in.
  const over = there
    ? [...off.map((at) => ({ at, seen: 0 })), ...part.map((t) => ({ at: ran(off[half], after * rest(t)), seen: Math.max(0, 1 - speed(t) * (CUT / BLEND)) }))]
    : [...part.map((t) => ({ at: ran(back[0], on * (1 - t * t)), seen: Math.max(0, 1 - ((1 - t) * CUT) / BLEND) })), ...back.map((at) => ({ at, seen: 0 }))];
  return { path: [...off, ...back], when: [...part.map((t) => t * CUT), ...part.map((t) => CUT + t * (1 - CUT))], time: there ? THERE : BACK, cut: true, over };
}
/** Whether a point of the city map, in map px, has a picture under it on the trip. For the tests: no edge may ever show. */
export function covered([x, y]: Point, z: number): boolean {
  if (!isFar({ x: 0, y: 0, z })) return x >= -390 && x <= 390 && y >= 0 && y <= 844 * 3 - 4;
  const u = (x - FAR.at[0]) / FAR.scale, v = (y - FAR.at[1]) / FAR.scale, { map } = FAR;
  return u >= map.x && u <= map.x + map.w * 2 - 6 && v >= map.y - map.h + 6 && v <= map.y + map.h;
}
/** The part of the art that shows on a phone: left, top, right, bottom. */
export const screenOf = (f: Fit): [number, number, number, number] => [-f.x / f.m, -f.y / f.m, (f.w - f.x) / f.m, (f.h - f.y) / f.m];
