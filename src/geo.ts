// Everything about where things are: the fall from orbit to street map, the cities, and how the design fits a phone.
import type { Place, Spot, Trip } from './trip';

// ---------------------------------------------------------------- the fall
// Everything on the ground shares one list of transforms, so it stays lined up all the way down.
// [x, y, skew, tilt, turn] go from `a` (matches the orbit picture) to `b` (matches the city map)
// while the scale grows by grow^4. km = px per km.
type Pose = [x: number, y: number, skew: number, tilt: number, turn: number];
interface Sat { img: string; half: number; box: number; x: number; y: number }
export interface Fall { a: Pose; b: Pose; km: number; end: number; sats: Sat[] }

const FALL: Record<CityKey, Fall> = {
  tokyo: {
    a: [346, 459.4, 12.713, 0.80235, 0.114], b: [188, 398, 0, 0.69466, -42], km: 0.2347, end: 37,
    sats: [
      { img: 'g_t360', half: 360, box: 700, x: 0, y: 0 },
      { img: 'g_t90', half: 90, box: 750, x: 0, y: 0 },
      { img: 'g_t22', half: 24, box: 850, x: 0, y: 0 },
    ],
  },
  yokohama: {
    a: [182, 440, 0, 0.8, 0], b: [195, 400, 0, 0.69466, 38], km: 3, end: 205,
    sats: [
      { img: 'g_t360', half: 360, box: 700, x: 10.52, y: -25.96 },
      { img: 'g_t90', half: 90, box: 750, x: 10.52, y: -25.96 },
      { img: 'g_y22', half: 22, box: 700, x: 0, y: 0 },
      { img: 'g_y5', half: 5, box: 500, x: 0, y: 0 },
    ],
  },
};

const ground = (f: Fall, e: number) => {
  const [x, y, k, t, h] = f.a.map((v, i) => (v + (f.b[i] - v) * e).toFixed(4));
  const g = ` scale(${(1 + (Math.pow(f.end / f.km, 0.25) - 1) * e).toFixed(5)})`;
  return `translate(${x}px, ${y}px) skewX(${k}deg) scale(1, ${t}) rotate(${h}deg)${g}${g}${g}${g} `;
};
export const orbitAt = (e: number) => {
  const f = FALL.tokyo, [x, y, k, t, h] = f.a;
  return `${ground(f, e)}rotate(${-h}deg) scale(1, ${(1 / t).toFixed(5)}) skewX(${-k}deg) translate(${-x}px, ${-y}px)`;
};
export const mapAt = (f: Fall, e: number) => {
  const [x, y, , t, h] = f.b;
  return `${ground(f, e)}scale(${(f.km / f.end).toFixed(7)}) rotate(${-h}deg) scale(1, ${(1 / t).toFixed(5)}) translate(${-x}px, ${-y}px)`;
};
export const satAt = (f: Fall, e: number, s: Sat) =>
  `${ground(f, e)}scale(${f.km}) translate(${s.x}px, ${s.y}px) scale(${((2 * s.half) / s.box).toFixed(5)})`;

/** The city map rests enlarged, so there is some of it on every side to drag into view. */
export const REST = 1.3;
/** Dragged past its limit the map gives, but never by more than this: there is always this much of it left beyond the
    limit, so its edge cannot come into view. */
export const GIVE = 22;
/** Where the map rests, and how far it can be dragged from there, in map px. `focus`: the middle of the landmarks from
    left to right, and the lowest of them, which stands just above the card. */
export const rest = (f: Fit, [mid, low]: [number, number], north = 0): Cam => lay(f, 195 - mid * REST, (f.h - CARD - f.y) / f.m - 58 - low * REST, REST, north);
/** The furthest the camera can go back: any further and the sides of the map would show when she drags. */
export const WIDE = 1.16;
/** The camera for the landmarks: back far enough that the most northern ones stand clear of the title, and the name of the
    lowest one clear of the card. */
export function overview(f: Fit, [mid, low]: [number, number], north = 0): Cam {
  const foot = (f.h - CARD - f.y) / f.m - 54, bottom = (f.h - f.y) / f.m;
  // Not so far back that the bottom of the map would push that name under the card.
  const z = Math.min(REST, Math.max(WIDE, (bottom + GIVE + 8 - foot) / (ART.h - low)));
  return lay(f, 195 - mid * z, foot - low * z, z, north);
}
/** A landmark's picture and name around its spot, on the screen, in art px. */
export const MARK = { side: 27, up: 62, down: 47, size: 0.86 * REST };
/** Half the width of a landmark's name, in the tile's own px. */
export const nameHalf = (name: string) => name.length * 3.3 + 12;
/** How far a name moves aside so that all of it shows, in the tile's own px. */
export function nameShift(f: Fit, cam: Cam, q: Pin): number {
  const left = (-f.x / f.m - cam.x) / cam.z, right = left + f.w / f.m / cam.z, half = nameHalf(q.name);
  return Math.max((left - q.at[0]) / 0.86 + half, Math.min((right - q.at[0]) / 0.86 - half, q.tag ?? 0));
}
/** Half the width of each name on the screen, and how far it stands aside, in art px. */
export const labels = (f: Fit, cam: Cam, pins: Pin[]) => pins.map((q) => ({ half: nameHalf(q.name) * MARK.size * 0.9 + 4, by: nameShift(f, cam, q) * MARK.size }));
type Label = ReturnType<typeof labels>[number];
/** Where the landmarks stand while the map moves under them. `want`: where each would, `places`: where they really are, `last`:
    where they stood a moment ago. One that would leave the part that shows waits at its edge, with space for its arrow there.
    When another is in its way it takes the nearest free spot, and stays there as long as that is free. */
export function stay(want: Point[], places: Point[], names: Label[], box: Box, last: Point[] = []): Point[] {
  const [l, t, r, b] = box, wide = names.map(({ half, by }) => [Math.max(MARK.side, half - by), Math.max(MARK.side, half + by)]);
  // The arrow needs its space once the place comes out from under the picture.
  const room = (over: number, most: number) => most * Math.min(1, Math.max(0, (over - 14) / 40));
  const lim = places.map(([x, y], i) => {
    const [w, e] = wide[i], x0 = l + w, x1 = r - e, y0 = t - 12 + MARK.up, y1 = b - MARK.down;
    return [x0 + room(x0 - x, Math.max(0, 48 - w)), y0 + room(y0 - y - 26, 29), x1 - room(x - x1, Math.max(0, 48 - e)), y1 - room(y - y1, 17)];
  });
  const into = (i: number, [x, y]: Point): Point => [Math.max(lim[i][0], Math.min(lim[i][2], x)), Math.max(lim[i][1], Math.min(lim[i][3], y))];
  const at = want.map((p, i) => into(i, p)), moved = at.map((p, i) => Math.hypot(p[0] - places[i][0], p[1] - places[i][1]));
  // The picture, the name, and what stands at the end of the line.
  const parts = (i: number, p: Point): Box[] => {
    const [x, y] = p, { half, by } = names[i], end = tie(p, places[i], names[i], box)?.at;
    return [[x - MARK.side, y - MARK.up, x + MARK.side, y + 20], [x + by - half, y + 21, x + by + half, y + MARK.down], ...(end ? [[end[0] - 6, end[1] - 6, end[0] + 6, end[1] + 6] as Box] : [])];
  };
  const touch = (one: Box[], two: Box[]) => one.reduce((sum, a) => sum + two.reduce((s, c) => s + Math.max(0, Math.min(a[2], c[2]) - Math.max(a[0], c[0])) * Math.max(0, Math.min(a[3], c[3]) - Math.max(a[1], c[1])), 0), 0);
  const stand = at.map((p, i) => parts(i, p));
  // Those furthest from their places give way to the others.
  const order = at.map((_, i) => i).sort((i, j) => moved[i] - moved[j]);
  order.forEach((i, n) => {
    if (moved[i] <= 1) return;
    const others = order.filter((j, m) => m < n || moved[j] <= 1).map((j) => stand[j]).filter((o) => o !== stand[i]);
    const over = (p: Point) => { const mine = parts(i, p); return others.reduce((sum, o) => sum + touch(mine, o), 0); };
    if (over(at[i]) < 12) return;
    const kept = last[i] && into(i, last[i]);
    if (kept && Math.hypot(kept[0] - at[i][0], kept[1] - at[i][1]) < 220 && over(kept) < 1) at[i] = kept;
    else {
      let least = Infinity, best = at[i];
      for (let y = lim[i][1]; y <= lim[i][3]; y += 9) for (let x = lim[i][0]; x <= lim[i][2]; x += 9) {
        const o = over([x, y]), cost = Math.hypot(x - at[i][0], y - at[i][1]) + (o ? 500 + o : 0);
        if (cost < least) { least = cost; best = [x, y]; }
      }
      at[i] = best;
    }
    stand[i] = parts(i, at[i]);
  });
  return at;
}
/** What ties a landmark to its place when it does not stand on it: the end of its line, on the place, or an arrow just outside
    the landmark while the place is out of sight. Nothing while the place is under the landmark itself. */
export function tie([x, y]: Point, place: Point, { half, by }: Label, [l, t, r, b]: Box): (Tip & { from: Point }) | null {
  const from: Point = [x, y - 20], dx = place[0] - x, dy = place[1] - from[1], long = Math.hypot(dx, dy) || 1;
  const on = (s: number) => { const u = (dx / long) * s, v = (dy / long) * s - 20; return (Math.abs(u) < MARK.side && v > -MARK.up && v < 21) || (Math.abs(u - by) < half && v >= 19 && v < MARK.down); };
  let out = 0;
  for (let s = 0; s < 170; s += 3) if (on(s)) out = s + 3;
  if (long < out + 4) return null;
  if (place[0] >= l + 2 && place[0] <= r - 2 && place[1] >= t - 6 && place[1] <= b) return { from, at: place };
  const s = out + 11;
  return { from, at: [Math.min(r - 8, Math.max(l + 8, from[0] + (dx / long) * s)), from[1] + (dy / long) * s], turn: (Math.atan2(dy, dx) * 180) / Math.PI };
}
/** On a short screen the northern landmarks lie behind the title. They wait just under it, each in a free spot and in
    their true order from left to right, until she
    drags the map down to where they really are. Gives how far each stands from its place, in art px. */
export function perch(f: Fit, cam: Cam, pins: Pin[]): Point[] {
  const [l, , r] = sight(f), top = (152 - f.lift - f.y) / f.m + MARK.up, floor = (f.h - CARD - f.y) / f.m - MARK.down;
  const real = pins.map((q): Point => [cam.x + q.at[0] * cam.z, cam.y + q.at[1] * cam.z]), at = real.map(([x, y]): Point => [x, y]);
  const name = labels(f, cam, pins);
  // Two landmarks touch when the picture or the name of one meets the picture or the name of the other.
  const parts = (i: number, [x, y]: Point): Box[] => [[x - MARK.side, y - MARK.up, x + MARK.side, y + 20], [x + name[i].by - name[i].half, y + 21, x + name[i].by + name[i].half, y + MARK.down]];
  const touch = (i: number, p: Point, j: number, q: Point) => parts(i, p).reduce((sum, a) => sum + parts(j, q).reduce((s, b) => s + Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1])), 0), 0);
  const held = pins.map((_, i) => i).filter((i) => real[i][1] < top - 1);
  held.forEach((i) => { at[i][1] = top; });
  for (let round = 0; round < 6; round++) for (const i of held) {
    const wide = Math.max(MARK.side, name[i].half - name[i].by), far = Math.max(MARK.side, name[i].half + name[i].by);
    let least = Infinity, best = at[i];
    for (let y = top; y <= Math.min(floor, top + 150); y += 6) for (let x = l + wide; x <= r - far; x += 6) {
      const p: Point = [x, y], cost = Math.abs(x - real[i][0]) + (y - top) * 1.2 + at.reduce((sum, q, j) => { const o = j === i ? 0 : touch(i, p, j, q); return sum + (o ? 500 + o : 0) + (j !== i && held.includes(j) && (x - q[0]) * (real[i][0] - real[j][0]) < 0 ? 300 : 0); }, 0);
      if (cost < least) { least = cost; best = p; }
    }
    at[i] = best;
  }
  return at.map((p, i): Point => (held.includes(i) ? [p[0] - real[i][0], p[1] - real[i][1]] : [0, 0]));
}
/** A place for the camera: map px times `z`, plus x and y. `min` and `max`: how far the map can be dragged from there. */
export interface Cam { x: number; y: number; z: number; min: [number, number]; max: [number, number] }
/** The camera at x, y, or as near to it as the edges of the map allow, with a little room left to drag every way.
    `north`: how much more map there is above its top edge, in map px. */
function lay(f: Fit, x: number, y: number, z: number, north = 0): Cam {
  const left = -f.x / f.m, top = -f.y / f.m, right = left + f.w / f.m, bottom = top + f.h / f.m;
  const min = [right - ART.w * z + GIVE, bottom - ART.h * z + GIVE], max = [left - GIVE, top - GIVE + north * z];
  const cx = Math.min(max[0] - 8, Math.max(min[0] + 8, x)), cy = Math.min(max[1] - 8, Math.max(min[1] + 8, y));
  return { x: cx, y: cy, z, min: [min[0] - cx, min[1] - cy], max: [max[0] - cx, max[1] - cy] };
}

// ---------------------------------------------------------------- the photo tiles on the city map
type Point = [x: number, y: number];
type Box = [left: number, top: number, right: number, bottom: number];
/** A photo tile, with the space it keeps around it. */
export const MINI = { w: 92, h: 86, gap: 6 };
const HALF: Point = [(MINI.w + MINI.gap) / 2, (MINI.h + MINI.gap) / 2];
/** The most the camera goes in to spread places that lie close together: only a little, so that it still is the whole city. */
export const CLOSER = 1.75;
/** The part of the map that shows between the title and the card. */
export const sight = (f: Fit): Box => [(8 - f.x) / f.m, (164 - f.lift - f.y) / f.m, (f.w - 8 - f.x) / f.m, (f.h - CARD - 8 - f.y) / f.m];
/** The camera for a set of places: in the middle of them, and a little closer when they lie close together, or further back when far apart. Their tiles stand
    over them, so the places themselves come a little below the middle. */
export function frame(f: Fit, points: Point[], north = 0): Cam {
  const [l, t, r, b] = sight(f), xs = points.map((p) => p[0]), ys = points.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const z = Math.min(CLOSER, Math.max(WIDE, Math.min((r - l - MINI.w) / Math.max(1, x1 - x0), (b - t - MINI.h) / Math.max(1, y1 - y0))));
  return lay(f, (l + r) / 2 - ((x0 + x1) / 2) * z, (t + b) / 2 + MINI.h * 0.36 - ((y0 + y1) / 2) * z, z, north);
}
/** What stands at the end of a tile's line: a dot on its place, or an arrow towards it, turned by `turn` degrees. */
export interface Tip { at: Point; turn?: number }
/** How each tile stands from its own place, on the screen, given where the tiles rest. One whose place is out of sight at rest
    has only been put at the edge, which says nothing about the place: once that shows, its tile simply stands over it. */
export const lean = (home: Point[], places: Point[], [l, t, r, b]: Box): Point[] => home.map(([x, y], i) => {
  const [px, py] = places[i];
  return px < l || px > r || py < t || py > b ? [0, -HALF[1] - 21] : [x - px, y - py];
});
/** The space each tile leaves at the edge for its arrow: none while its place is well in sight. */
export const edging = (places: Point[], [l, t, r, b]: Box) => places.map(([x, y]) => 17 * Math.min(1, Math.max(0, l + 18 - x, x - r + 18, t + 10 - y, y - b + 16) / 16));
/** The nearest spot to `home` where each tile shows whole, whatever the others do, with `out` between it and the edge. */
export const within = (home: Point[], out: number[], [l, t, r, b]: Box) => home.map(([x, y], i): Point =>
  [Math.min(r - HALF[0] - out[i], Math.max(l + HALF[0] + out[i], x)), Math.min(b - HALF[1] - out[i], Math.max(t + HALF[1] + out[i], y))]);
/** Whether the lines of two tiles cross. */
export const tangled = (at: Point[], places: Point[], box: Box) => {
  const ends = at.map((p, i) => tip(p, places[i], box).at), side = (a: Point, b: Point, c: Point) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  return at.some((p, i) => at.some((q, j) => j > i && side(p, ends[i], q) * side(p, ends[i], ends[j]) < 0 && side(q, ends[j], p) * side(q, ends[j], ends[i]) < 0));
};
/** Whether a tile stands on another, or on the end of its own line. */
export const crowded = (at: Point[], places: Point[], box: Box) => at.some((p, i) => {
  const on = (q: Point, w: number, h: number) => Math.abs(p[0] - q[0]) < w && Math.abs(p[1] - q[1]) < h;
  return on(tip(p, places[i], box).at, MINI.w / 2 + 2, MINI.h / 2 + 2) || at.some((q, j) => j > i && on(q, MINI.w - 1, MINI.h - 1));
});
/** Where the tiles stand while the map moves under them. `home`: where each would stand if it simply went along with its place,
    also far out of sight: from there it comes to the nearest edge.
    `trade`: two may change places when that untangles their lines.
    None leaves the part that shows, none covers another, and one whose place is out of sight leaves space for its arrow. */
export function hold(home: Point[], places: Point[], [l, t, r, b]: Box, trade = true): Point[] {
  const out = edging(places, [l, t, r, b]);
  const inX = (i: number, x: number) => Math.min(r - HALF[0] - out[i], Math.max(l + HALF[0] + out[i], x)), inY = (i: number, y: number) => Math.min(b - HALF[1] - out[i], Math.max(t + HALF[1] + out[i], y));
  const at = home.map(([x, y], i): Point => [inX(i, x), inY(i, y)]);
  // How much of a line runs behind another tile, and of its end under any. Two tiles trade spots when that leaves less hidden.
  const under = (p: Point, q: Point, by: number) => Math.abs(p[0] - q[0]) < MINI.w / 2 + by && Math.abs(p[1] - q[1]) < MINI.h / 2 + by;
  const hidden = (so: Point[]) => so.reduce((sum, p, i) => {
    const end = tip(p, places[i], [l, t, r, b]).at;
    return sum + so.reduce((s, q, j) => s + (j === i && under(end, q, 0) ? 100 : under(end, q, 5) ? 6 : 0) + (j === i ? 0 : [0.2, 0.4, 0.6, 0.8].filter((n) => under([p[0] + (end[0] - p[0]) * n, p[1] + (end[1] - p[1]) * n], q, 0)).length), 0);
  }, 0);
  // At another tile's spot, but a step up or down when it would cover its own dot there.
  const aside = (i: number, [x, y]: Point): Point => {
    const p: Point = [inX(i, x), inY(i, y)], v = places[i];
    return under(v, p, 8) ? [p[0], inY(i, v[1] + (p[1] < v[1] ? -1 : 1) * (MINI.h / 2 + 8))] : p;
  };
  // A trade must be worth the way: a long line across the map is worse than one that runs behind a tile.
  const reach = (so: Point[]) => so.reduce((sum, p, i) => { const end = tip(p, places[i], [l, t, r, b]).at; return sum + Math.max(0, Math.hypot(p[0] - end[0], p[1] - end[1]) - 60) / 25; }, 0);
  const clear = (so: Point[]): Point[] => {
    let now = so, least = trade && hidden(so) ? hidden(so) + reach(so) : 0;
    for (let i = 0; least && i < so.length; i++) for (let j = i + 1; j < so.length; j++) {
      const next = now.map((p, n): Point => (n === i ? aside(i, now[j]) : n === j ? aside(j, now[i]) : p));
      const crowded = next.some((p, n) => next.some((q, m) => m > n && Math.abs(p[0] - q[0]) < MINI.w && Math.abs(p[1] - q[1]) < MINI.h)), left = crowded ? Infinity : hidden(next) + reach(next);
      if (left < least) { now = next; least = left; }
    }
    return now;
  };
  // Still tangled, or with a line right across the map: every tile in turn takes the best spot that the others leave it.
  const tidy = (so: Point[]): Point[] => {
    const box: Box = [l, t, r, b], end = (i: number, p: Point) => tip(p, places[i], box).at, far = (i: number, p: Point) => { const e = end(i, p); return Math.hypot(p[0] - e[0], p[1] - e[1]); };
    if (!trade || so.length < 2 || (!tangled(so, places, box) && so.every((p, i) => far(i, p) < 125))) return so;
    const side = (a: Point, c: Point, d: Point) => (c[0] - a[0]) * (d[1] - a[1]) - (c[1] - a[1]) * (d[0] - a[0]);
    const spots = places.map((q, i) => {
      const [w, d] = [HALF[0] + 10, HALF[1] + 10], grid = Array.from({ length: 81 }, (_, n): Point => [l + ((n % 9) * (r - l)) / 8, t + (Math.floor(n / 9) * (b - t)) / 8]);
      return ([so[i], [q[0], q[1] - d], [q[0] - w, q[1]], [q[0] + w, q[1]], [q[0], q[1] + d], ...grid] as Point[]).map((v) => {
        const at: Point = [inX(i, v[0]), inY(i, v[1])], e = end(i, at);
        return { at, end: e, cost: far(i, at) + far(i, at) ** 2 / 150 + (under(e, at, 0) ? 2000 : under(e, at, 5) ? 80 : 0) };
      });
    });
    type Spot = (typeof spots)[0][0];
    const behind = (p: Spot, q: Spot) => (under(p.end, q.at, 0) ? 150 : 0) + [0.25, 0.5, 0.75].filter((n) => under([p.at[0] + (p.end[0] - p.at[0]) * n, p.at[1] + (p.end[1] - p.at[1]) * n], q.at, 0)).length * 40;
    const both = (p: Spot, q: Spot) => {
      const ox = HALF[0] * 2 - 1 - Math.abs(p.at[0] - q.at[0]), oy = HALF[1] * 2 - 1 - Math.abs(p.at[1] - q.at[1]);
      if (ox > 0 && oy > 0) return 3000 + ox * oy;
      return behind(p, q) + behind(q, p) + (side(p.at, p.end, q.at) * side(p.at, p.end, q.end) < 0 && side(q.at, q.end, p.at) * side(q.at, q.end, p.end) < 0 ? 300 : 0);
    };
    const total = (all: Spot[]) => all.reduce((sum, p, i) => sum + p.cost + all.reduce((n, q, j) => (j > i ? n + both(p, q) : n), 0), 0);
    let best = spots.map((v) => v[0]), least = total(best);
    // From where they are, and with each on its own best spot first.
    for (const start of [best, spots.map((v) => v.reduce((a, c) => (c.cost < a.cost ? c : a)))]) {
      const now = [...start];
      for (let n = 0, moved = true; moved && n < 8; n++) {
        moved = false;
        spots.forEach((v, i) => {
          const price = (p: Spot) => p.cost + now.reduce((sum, q, j) => (j === i ? sum : sum + both(p, q)), 0);
          let low = price(now[i]) - 0.5;
          for (const p of v) if (p.cost < low) { const c = price(p); if (c < low) { low = c; now[i] = p; moved = true; } }
        });
      }
      const sum = total(now);
      if (sum < least) { best = now; least = sum; }
    }
    // Two that are in each other's way may only come free when both move at once.
    const few = spots.map((v) => [...v].sort((p, q) => p.cost - q.cost).slice(0, 24));
    for (let n = 0, moved = true; moved && n < 3; n++) {
      moved = false;
      for (let i = 0; i < best.length; i++) for (let j = i + 1; j < best.length; j++) {
        if (both(best[i], best[j]) < 150) continue;
        const price = (p: Spot) => p.cost + best.reduce((sum, q, m) => (m === i || m === j ? sum : sum + both(p, q)), 0);
        let low = price(best[i]) + price(best[j]) + both(best[i], best[j]) - 0.5, pair: [Spot, Spot] | undefined;
        const second = few[j].map((q) => ({ q, cost: price(q) }));
        for (const p of few[i]) { const c = price(p); if (c < low) for (const { q, cost } of second) if (c + cost < low) { const sum = c + cost + both(p, q); if (sum < low) { low = sum; pair = [p, q]; } } }
        if (pair) { [best[i], best[j]] = pair; moved = true; }
      }
    }
    return best.map((p) => p.at);
  };
  for (let n = 0; n < 60; n++) {
    let calm = true;
    // Off its own place, so that the dot shows.
    at.forEach((p, i) => {
      const dx = p[0] - places[i][0], dy = p[1] - places[i][1], ox = HALF[0] + 10 - Math.abs(dx), oy = HALF[1] + 10 - Math.abs(dy);
      if (ox <= 0.5 || oy <= 0.5) return;
      calm = false;
      const up = places[i][1] - HALF[1] - 10, side = places[i][0] + (dx < 0 ? -1 : 1) * (HALF[0] + 10);
      if (inY(i, up) === up && oy < ox * 1.6) p[1] += (up - p[1]) * 0.5; else if (inX(i, side) === side) p[0] += (side - p[0]) * 0.5; else p[1] = inY(i, p[1] + oy * (dy < 0 ? -1 : 1) * 0.5);
    });
    for (let i = 0; i < at.length; i++) for (let j = i + 1; j < at.length; j++) {
      const p = at[i], q = at[j], dx = q[0] - p[0], dy = q[1] - p[1], ox = HALF[0] * 2 - Math.abs(dx), oy = HALF[1] * 2 - Math.abs(dy);
      if (ox <= 0.1 || oy <= 0.1) continue;
      calm = false;
      // Apart the short way, unless the sides of the screen leave no space that way.
      const a = dx < 0 ? -1 : 1, d = dy < 0 ? -1 : 1, wide = Math.abs(inX(i, p[0] - a * ox) - p[0]) + Math.abs(inX(j, q[0] + a * ox) - q[0]) >= ox - 0.1;
      if (wide && ox < oy) { p[0] = inX(i, p[0] - (a * ox) / 2); q[0] = inX(j, q[0] + (a * ox) / 2); }
      else { p[1] = inY(i, p[1] - (d * oy) / 2); q[1] = inY(j, q[1] + (d * oy) / 2); }
    }
    if (calm) return tidy(clear(at));
  }
  // Too crowded to nudge apart: the nearest arrangement in which everything has a spot of its own.
  const over = (p: Point, q: Point) => Math.max(0, HALF[0] * 2 - 3 - Math.abs(p[0] - q[0])) * Math.max(0, HALF[1] * 2 - 3 - Math.abs(p[1] - q[1]));
  const columns = Math.max(1, Math.floor((r - l) / (HALF[0] * 2))), rows = Math.max(1, Math.floor((b - t) / (HALF[1] * 2)));
  const cells = Array.from({ length: columns * rows }, (_, i): Point => [l + HALF[0] + ((i % columns) * (r - l - HALF[0] * 2)) / Math.max(1, columns - 1), t + HALF[1] + (Math.floor(i / columns) * (b - t - HALF[1] * 2)) / Math.max(1, rows - 1)]);
  const spots = home.map((h, i) => {
    const [x, y] = places[i], [w, d] = [HALF[0] + 10, HALF[1] + 10];
    return ([at[i], [x, y - d], [x - w, y], [x + w, y], [x, y + d], ...cells] as Point[]).map((s): { at: Point; cost: number } => {
      const p: Point = [inX(i, s[0]), inY(i, s[1])], hides = Math.abs(p[0] - x) < MINI.w / 2 + 3 && Math.abs(p[1] - y) < MINI.h / 2 + 3;
      return { at: p, cost: Math.hypot(p[0] - h[0], p[1] - h[1]) + (hides ? 400 : 0) };
    }).sort((p, q) => p.cost - q.cost);
  });
  let best = at, least = Infinity;
  const seek = (i: number, cost: number, so: Point[]) => {
    if (cost >= least) return;
    if (i === spots.length) { best = so; least = cost; return; }
    for (const s of spots[i]) seek(i + 1, cost + s.cost + so.reduce((sum, p) => { const o = over(p, s.at); return sum + (o ? 600 + o : 0); }, 0), [...so, s.at]);
  };
  // With very many tiles there would be too much to try.
  if (spots.length <= 5) seek(0, 0, []);
  return tidy(clear(best));
}
/** The end of a tile's line: at its place while that shows, otherwise where the way there leaves the screen. */
export function tip(tile: Point, place: Point, [l, t, r, b]: Box): Tip {
  const [x, y] = place, dx = x - tile[0], dy = y - tile[1];
  if (x >= l + 2 && x <= r - 2 && y >= t - 6 && y <= b) return { at: place };
  const leave = (from: number, by: number, lo: number, hi: number) => (by > 0 ? (hi - from) / by : by < 0 ? (lo - from) / by : Infinity);
  const edge = Math.min(leave(tile[0], dx, l + 8, r - 8), leave(tile[1], dy, t, b - 9));
  // Never under its own tile: from the frame outwards.
  const frame = Math.min((MINI.w / 2 + 11) / Math.abs(dx || 1e-6), (MINI.h / 2 + 11) / Math.abs(dy || 1e-6)), s = Math.min(1, Math.max(edge, frame));
  // A tile may lean past the side of the screen while she drags. Its pointer stays.
  return { at: [Math.min(r - 8, Math.max(l + 8, tile[0] + dx * s)), tile[1] + dy * s], turn: (Math.atan2(dy, dx) * 180) / Math.PI };
}
/** How far the map moves up, in map px, when the card grows from `short` to `room`, so that what she is looking at keeps its
    place between the title and the card. `mid`: the middle of that, in map px down the screen, over the small card. */
export function rise(f: Fit, mid: number, short: number, room: number): number {
  const title = 118 - f.lift, top = f.h - CARD - (short - LIST), y = f.y + mid * f.m;
  return (Math.min(1, Math.max(0, (y - title) / (top - title))) * (room - short)) / f.m;
}
/** The camera over everything on the ground: from orbit to where the city map rests. */
export const camera = (x: number, y: number, z: number) => `translate(${x.toFixed(3)}px, ${y.toFixed(3)}px) scale(${z.toFixed(5)})`;
/** Close over Japan, with Tokyo at 245, 390, so that it and its label stand in the middle. The crossing ends here and the dive
    into Tokyo begins here. */
export const OVER_JAPAN = camera(-501, -601, 2.15);
/** The orbit picture ends just east of Tokyo. This strip of sea goes on from there, in px of the picture's 390 x 844. */
export const EAST = { left: 388, top: 200, width: 35, height: 644 };
/** Where the label of the two cities ends, in map px over Japan. */
const LABEL = 496;
/** How far the view hangs down during the flight, in map px: the plane lands well under the middle, so that Japan fills the
    screen and no space is kept for the passport. 160: any further and the strip of sea in the east would end above. */
export const land = (f: Fit) => Math.round(Math.min(160, (f.h * 0.78 - f.y) / f.m - LABEL));
/** Where it goes as the passport comes up: the label stands just over the passport, without a gap of sea, on every screen. */
export const settle = (f: Fit) => Math.round((f.h - 289 - 24 - f.y) / f.m - LABEL);
/** The same, as the scenes use it. */
export const drift = (f: Fit, arrived: boolean) => `0px ${arrived ? settle(f) : land(f)}px`;

// ---------------------------------------------------------------- the cities
/** The satellite square around Tokyo, laid on the orbit picture so that it stays crisp when the camera comes close. */
export const NEAR_TOKYO = { ...FALL.tokyo.sats[0], transform: satAt(FALL.tokyo, 0, FALL.tokyo.sats[0]) };
export type CityKey = 'tokyo' | 'yokohama';
export interface Pin extends Spot {
  id: string;
  /** Where it stands on the 390 x 844 map. */
  at: [number, number];
  /** Nudges the name so neighbours stay readable. */
  tag?: number;
  /** Their own close-up: px per km there, and how far down the screen the place stands. */
  near?: { px: number; foot: number; /** From where to where the landmark itself reaches on that screen. The card never covers it. */ top: number; bottom: number };
}
export interface City {
  key: CityKey; title: string; alt: string; turn: number; px: number;
  /** How far the camera zooms on a stop, which has no close-up of its own. */
  dish: number;
  /** How much more map there is above the 390 x 844 one, in map px. Its pictures end in `_north`. */
  north: number;
  fall: Fall;
  /** What the resting map is centred on: see `rest`. */
  focus: [number, number];
  day: string; night: string; landmarks: Pin[]; places: Stop[]; food: Stop[];
}
/** A place or restaurant from the trip, standing on the map. `real`: where it truly lies. `away`: too far out for the
    view of the whole city, or even off the map, and then `at` is the edge of it. */
export interface Stop extends Place { id: string; at: [number, number]; real: [number, number]; away?: boolean; /** It has a small map of its own: see far.ts. */ far?: boolean }
export type View = 'landmarks' | 'places' | 'food';
type Slot = Omit<Pin, keyof Spot>;

const TOKYO: Slot[] = [
  { id: 'sensoji', at: [208.27, 267.59], near: { px: 1800, foot: 400, top: 262, bottom: 445 }, tag: -15 },
  { id: 'skytree', at: [254.82, 254.32], near: { px: 520, foot: 490, top: 260, bottom: 495 }, tag: 15 },
  { id: 'ttower', at: [233.93, 464.9], near: { px: 880, foot: 500, top: 295, bottom: 530 } },
  { id: 'shibuya', at: [119.66, 532.76], near: { px: 2300, foot: 430, top: 266, bottom: 480 } },
];
const YOKOHAMA: Slot[] = [
  { id: 'landmark', at: [163.58, 280.69], near: { px: 820, foot: 490, top: 295, bottom: 505 } },
  { id: 'cosmo', at: [251.85, 313.16], near: { px: 1250, foot: 440, top: 325, bottom: 452 } },
  { id: 'brick', at: [303.29, 400.63], near: { px: 1350, foot: 390, top: 300, bottom: 445 } },
  { id: 'china', at: [203.33, 529.32], near: { px: 3300, foot: 420, top: 345, bottom: 460 } },
];

// One known point per map (Senso-ji, Landmark Tower) ties latitude and longitude to the drawing.
const ANCHOR: Record<CityKey, { lat: number; lng: number; at: [number, number] }> = {
  tokyo: { lat: 35.71477, lng: 139.79665, at: [208.27, 267.59] },
  yokohama: { lat: 35.45475, lng: 139.6317, at: [168.83, 280.54] },
};
const toMap = (key: CityKey, px: number, turn: number, [lat, lng]: [number, number]): [number, number] => {
  const o = ANCHOR[key], r = (turn * Math.PI) / 180;
  const east = (lng - o.lng) * 111.32 * Math.cos((o.lat * Math.PI) / 180) * px, south = (o.lat - lat) * 110.95 * px;
  return [o.at[0] + east * Math.cos(r) - south * Math.sin(r), o.at[1] + (east * Math.sin(r) + south * Math.cos(r)) * FALL[key].b[3]];
};
/** A real place on the ground of the Tokyo map, however far out. */
export const onTokyo = (latlng: [number, number]) => toMap('tokyo', 37, -42, latlng);
/** The most a landmark enlarges the city map: beyond this its picture shows its pixels, so the close-up takes over. */
const SHARP = 3.4;
export const zoomOf = (c: City, q: Pin) => Math.min(SHARP, q.near!.px / c.px);
/** Real position to map position, kept far enough inside the edges for it to show. */
export function project(key: CityKey, px: number, turn: number, latlng: [number, number]): [number, number] {
  const [x, y] = toMap(key, px, turn, latlng);
  return [Math.min(372, Math.max(18, x)), Math.min(560, Math.max(215, y))];
}

/** Spreads tiles of w x h so none overlap and all stay inside [left, top, right, bottom], each as near its point as it can. */
export function spread(points: [number, number][], [w, h]: [number, number], [l, t, r, b]: [number, number, number, number]): [number, number][] {
  const inX = (x: number) => Math.min(r - w / 2, Math.max(l + w / 2, x)), inY = (y: number) => Math.min(b - h / 2, Math.max(t + h / 2, y));
  const at = points.map(([x, y], i): [number, number] => [inX(x + (i % 2 ? 7 : -7)), inY(y - h * 0.75 + i)]);
  for (let n = 0; n < 900; n++) {
    let calm = true;
    const pull = n < 500 ? 0.02 : 0;
    at.forEach((p, i) => { p[0] = inX(p[0] + (points[i][0] - p[0]) * pull); p[1] = inY(p[1] + (points[i][1] - h * 0.75 - p[1]) * pull); });
    // Keep off the pins too, while there is still room to choose.
    if (pull) for (const p of at) for (const [x, y] of points) {
      const dx = p[0] - x, dy = p[1] - y, ox = w / 2 + 5 - Math.abs(dx), oy = h / 2 + 5 - Math.abs(dy);
      if (ox <= 0 || oy <= 0) continue;
      if (ox < oy) p[0] = inX(p[0] + ox * 0.35 * (dx < 0 ? -1 : 1)); else p[1] = inY(p[1] + oy * 0.35 * (dy < 0 ? -1 : 1));
    }
    for (let i = 0; i < at.length; i++) for (let j = i + 1; j < at.length; j++) {
      const p = at[i], q = at[j], dx = q[0] - p[0], dy = q[1] - p[1], ox = w - Math.abs(dx), oy = h - Math.abs(dy);
      if (ox <= 0.01 || oy <= 0.01) continue;
      calm = false;
      // Move apart the short way. If one of them is against an edge, the other takes the rest on the next turn.
      if (ox / w < oy / h) { const m = (ox / 2 + 0.3) * (dx < 0 ? -1 : 1); p[0] = inX(p[0] - m); q[0] = inX(q[0] + m); if (ox > 2 && (p[0] === inX(-1e4) || p[0] === inX(1e4)) && (q[0] === inX(-1e4) || q[0] === inX(1e4))) q[1] = inY(q[1] + 3); }
      else { const m = (oy / 2 + 0.3) * (dy < 0 ? -1 : 1); p[1] = inY(p[1] - m); q[1] = inY(q[1] + m); }
    }
    if (calm && !pull) return at;
  }
  // Too crowded to settle: line them up in cells instead, each in the free one nearest its point.
  const cols = Math.floor((r - l) / w), rows = Math.floor((b - t) / h), cells: [number, number][] = [];
  for (let i = 0; i < cols * rows; i++) cells.push([l + ((i % cols) + 0.5) * ((r - l) / cols), t + (Math.floor(i / cols) + 0.5) * ((b - t) / rows)]);
  return points.map(([x, y]) => cells.splice(cells.reduce((m, c, i) => (Math.hypot(c[0] - x, c[1] - y) < Math.hypot(cells[m][0] - x, cells[m][1] - y) ? i : m), 0), 1)[0] ?? [inX(x), inY(y)]);
}

export function citiesFor(trip: Trip): City[] {
  const make = (key: CityKey, base: Omit<City, 'key' | 'fall' | View>, slots: Slot[]): City => {
    // The part of the map that shows before it is dragged, at the size it was designed for.
    const o = rest(fit(ART.w, ART.h, 47), base.focus), see = (v: number, by: number) => (v - by) / REST;
    const stops = (view: 'places' | 'food'): Stop[] => trip[key][view].map((p, i) => {
      const id = `${key}-${view}-${i}`;
      if (!p.latlng) return { ...p, id, at: [195, 400], real: [195, 400] };
      const at = project(key, base.px, base.turn, p.latlng), real = toMap(key, base.px, base.turn, p.latlng), dx = real[0] - at[0], dy = real[1] - at[1];
      if (Math.hypot(dx, dy) <= 25) return { ...p, id, at, real };
      // On the strip of map north of the city it stands where it is.
      if (base.north && real[0] >= 18 && real[0] <= 372 && real[1] >= -base.north + 60 && real[1] < 215) return { ...p, id, at: real, real, away: true };
      // Once open, a place off the map stands at the side it lies on.
      return { ...p, id, at: [Math.min(see(374, o.x), Math.max(see(16, o.x), at[0])), Math.min(see(545, o.y), Math.max(see(245, o.y), at[1]))], real, away: true, far: key === 'tokyo' && Math.hypot(real[0] + 46, real[1] - 1212) < 12 };
    });
    // A landmark that is missing from the trip is simply not on the map.
    const landmarks = slots.filter((s) => trip[key].landmarks[s.id]).map((s) => ({ ...s, ...trip[key].landmarks[s.id] }));
    return { ...base, key, fall: FALL[key], landmarks, places: stops('places'), food: stops('food') };
  };
  return [
    make('tokyo', { title: 'Tokyo', alt: 'Map of central Tokyo built from real streets', turn: -42, px: 37, focus: [187, 532], dish: 2.6, north: 0, day: 'tokyo_day', night: 'tokyo_night' }, TOKYO),
    make('yokohama', { title: 'Yokohama', alt: 'Map of the Yokohama waterfront built from real streets', turn: 38, px: 205, focus: [233, 529], dish: 2.2, north: 135, day: 'yoko_day', night: 'yoko_night' }, YOKOHAMA),
  ];
}

// ---------------------------------------------------------------- the phone
// The design is drawn at 390 x 844. A real phone shows less of it (browser bars) or more. The stage keeps the
// design's width where it can, never gets shorter than everything needs, and the art covers whatever shape is left.
export const ART = { w: 390, h: 844 };
const SHORTEST = 700;
/** The card and the gap under it. */
export const CARD = 302;
/** The part of it that is the list, before the list grows. */
export const LIST = 150;

export interface Fit {
  /** Screen px per stage px, and the stage's size in its own px. */
  k: number; w: number; h: number;
  /** How far the top can move up because there is no notch to clear. */
  lift: number;
  /** The art: scale, left and top. */
  m: number; x: number; y: number;
  bookTop: number; hintTop: number;
}
export function fit(vw: number, vh: number, notch: number): Fit {
  const k = Math.min(vw / ART.w, vh / SHORTEST, 1.15), w = Math.min(vw / k, 440), h = Math.min(vh / k, 920);
  const lift = Math.max(0, Math.min(42, 44 - notch / k, ART.h - h));
  const m = Math.max(w / ART.w, h / ART.h), low = (y: number) => Math.min(0, Math.max(h - ART.h * m, y));
  const bookTop = 150 - lift + Math.max(0, (h - ART.h) / 2);
  return {
    k, w, h, lift, m, x: (w - ART.w * m) / 2,
    y: low(h - CARD - 575 * m),
    bookTop, hintTop: Math.min(bookTop + 526, h - 70),
  };
}
