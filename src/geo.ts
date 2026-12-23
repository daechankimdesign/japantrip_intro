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

// ---------------------------------------------------------------- the cities
export type CityKey = 'tokyo' | 'yokohama';
export interface Pin extends Spot {
  id: string;
  /** Where it stands on the 390 x 844 map. */
  at: [number, number];
  /** Nudges the name so neighbours stay readable. */
  tag?: number;
  /** Their own close-up: px per km there, and how far down the screen the place stands. */
  near?: { px: number; foot: number };
}
export interface City {
  key: CityKey; title: string; alt: string; turn: number; px: number;
  /** How far the camera zooms on a stop, which has no close-up of its own. */
  dish: number;
  fall: Fall; day: string; night: string; landmarks: Pin[]; places: Stop[]; food: Stop[];
}
/** A place or restaurant from the trip, standing on the map. `away`: it lies off the map in this direction, in degrees. */
export interface Stop extends Place { id: string; at: [number, number]; away?: number }
export type View = 'landmarks' | 'places' | 'food';
type Slot = Omit<Pin, keyof Spot>;

const TOKYO: Slot[] = [
  { id: 'sensoji', at: [208.27, 267.59], near: { px: 1800, foot: 400 }, tag: -15 },
  { id: 'skytree', at: [254.82, 254.32], near: { px: 520, foot: 490 }, tag: 15 },
  { id: 'ttower', at: [233.93, 464.9], near: { px: 880, foot: 500 } },
  { id: 'shibuya', at: [119.66, 532.76], near: { px: 2300, foot: 430 } },
];
const YOKOHAMA: Slot[] = [
  { id: 'landmark', at: [163.58, 280.69], near: { px: 820, foot: 490 } },
  { id: 'cosmo', at: [251.85, 313.16], near: { px: 1250, foot: 440 } },
  { id: 'brick', at: [303.29, 400.63], near: { px: 1350, foot: 390 } },
  { id: 'china', at: [203.33, 529.32], near: { px: 3300, foot: 420 } },
];

// One known point per map (Senso-ji, Landmark Tower) ties latitude and longitude to the drawing.
const ANCHOR: Record<CityKey, { lat: number; lng: number; at: [number, number] }> = {
  tokyo: { lat: 35.71477, lng: 139.79665, at: [208.27, 267.59] },
  yokohama: { lat: 35.45475, lng: 139.6317, at: [163.58, 280.69] },
};
const toMap = (key: CityKey, px: number, turn: number, [lat, lng]: [number, number]): [number, number] => {
  const o = ANCHOR[key], r = (turn * Math.PI) / 180;
  const east = (lng - o.lng) * 111.32 * Math.cos((o.lat * Math.PI) / 180) * px, south = (o.lat - lat) * 110.95 * px;
  return [o.at[0] + east * Math.cos(r) - south * Math.sin(r), o.at[1] + (east * Math.sin(r) + south * Math.cos(r)) * FALL[key].b[3]];
};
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
    const stops = (view: 'places' | 'food'): Stop[] => trip[key][view].map((p, i) => {
      const id = `${key}-${view}-${i}`;
      if (!p.latlng) return { ...p, id, at: [195, 400] };
      const at = project(key, base.px, base.turn, p.latlng), real = toMap(key, base.px, base.turn, p.latlng), dx = real[0] - at[0], dy = real[1] - at[1];
      return { ...p, id, at, away: Math.hypot(dx, dy) > 25 ? (Math.atan2(dy, dx) * 180) / Math.PI : undefined };
    });
    // A landmark that is missing from the trip is simply not on the map.
    const landmarks = slots.filter((s) => trip[key].landmarks[s.id]).map((s) => ({ ...s, ...trip[key].landmarks[s.id] }));
    return { ...base, key, fall: FALL[key], landmarks, places: stops('places'), food: stops('food') };
  };
  return [
    make('tokyo', { title: 'Tokyo', alt: 'Map of central Tokyo built from real streets', turn: -42, px: 37, dish: 2.6, day: 'tokyo_day', night: 'tokyo_night' }, TOKYO),
    make('yokohama', { title: 'Yokohama', alt: 'Map of the Yokohama waterfront built from real streets', turn: 38, px: 205, dish: 2.2, day: 'yoko_day', night: 'yoko_night' }, YOKOHAMA),
  ];
}

// ---------------------------------------------------------------- the phone
// The design is drawn at 390 x 844. A real phone shows less of it (browser bars) or more. The stage keeps the
// design's width where it can, never gets shorter than everything needs, and the art covers whatever shape is left.
export const ART = { w: 390, h: 844 };
const SHORTEST = 700, CARD = 214, CARD_OPEN = 474;

export interface Fit {
  /** Screen px per stage px, and the stage's size in its own px. */
  k: number; w: number; h: number;
  /** How far the top can move up because there is no notch to clear. */
  lift: number;
  /** The art: scale, left, and top while the card is closed or open. */
  m: number; x: number; y: number; yOpen: number;
  bookTop: number; hintTop: number;
}
export function fit(vw: number, vh: number, notch: number): Fit {
  const k = Math.min(vw / ART.w, vh / SHORTEST, 1.15), w = Math.min(vw / k, 440), h = Math.min(vh / k, 920);
  const lift = Math.max(0, Math.min(42, 44 - notch / k, ART.h - h));
  const m = Math.max(w / ART.w, h / ART.h), low = (y: number) => Math.min(0, Math.max(h - ART.h * m, y));
  const bookTop = 150 - lift + Math.max(0, (h - ART.h) / 2);
  return {
    k, w, h, lift, m, x: (w - ART.w * m) / 2,
    y: low(h - CARD - 575 * m), yOpen: Math.min(0, h - CARD_OPEN - 370 * m),
    bookTop, hintTop: Math.min(bookTop + 526, h - 70),
  };
}
