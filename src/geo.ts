// Everything about where things are: the fall from orbit to street map, the cities, and how the design fits a phone.
import type { Spot, Trip } from './trip';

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
  /** Places with their own close-up: px per km there, and how far down the screen the place stands. */
  near?: { px: number; foot: number };
}
export interface City {
  key: CityKey; title: string; alt: string; turn: number; px: number;
  /** How far the camera zooms on a dish, which has no close-up of its own. */
  dish: number;
  fall: Fall; day: string; night: string; places: Pin[]; food: Pin[];
}
type Slot = Omit<Pin, keyof Spot>;

const TOKYO: Slot[] = [
  { id: 'sensoji', at: [208.27, 267.59], near: { px: 1800, foot: 400 }, tag: -15 },
  { id: 'skytree', at: [254.82, 254.32], near: { px: 520, foot: 490 }, tag: 15 },
  { id: 'ttower', at: [233.93, 464.9], near: { px: 880, foot: 500 } },
  { id: 'shibuya', at: [119.66, 532.76], near: { px: 2300, foot: 430 } },
];
const TOKYO_FOOD: Slot[] = [
  { id: 'pudding', at: [223, 301] }, { id: 'ramen', at: [40, 456] }, { id: 'sushi', at: [278, 411] }, { id: 'yakitori', at: [123, 530] },
];
const YOKOHAMA: Slot[] = [
  { id: 'landmark', at: [163.58, 280.69], near: { px: 820, foot: 490 } },
  { id: 'cosmo', at: [251.85, 313.16], near: { px: 1250, foot: 440 } },
  { id: 'brick', at: [303.29, 400.63], near: { px: 1350, foot: 390 } },
  { id: 'china', at: [203.33, 529.32], near: { px: 3300, foot: 420 } },
];
const YOKOHAMA_FOOD: Slot[] = [
  { id: 'iekei', at: [40, 321], tag: 6 }, { id: 'soft', at: [348, 443] }, { id: 'beer', at: [89, 453] }, { id: 'buns', at: [214, 541] },
];

// One known point per map (Senso-ji, Landmark Tower) ties latitude and longitude to the drawing.
const ANCHOR: Record<CityKey, { lat: number; lng: number; at: [number, number] }> = {
  tokyo: { lat: 35.71477, lng: 139.79665, at: [208.27, 267.59] },
  yokohama: { lat: 35.45475, lng: 139.6317, at: [163.58, 280.69] },
};
/** Real position to map position, kept far enough inside the edges for the drawing and its name to show. */
export function project(key: CityKey, px: number, turn: number, [lat, lng]: [number, number]): [number, number] {
  const o = ANCHOR[key], r = (turn * Math.PI) / 180;
  const east = (lng - o.lng) * 111.32 * Math.cos((o.lat * Math.PI) / 180) * px, south = (o.lat - lat) * 110.95 * px;
  const x = o.at[0] + east * Math.cos(r) - south * Math.sin(r), y = o.at[1] + (east * Math.sin(r) + south * Math.cos(r)) * FALL[key].b[3];
  return [Math.min(350, Math.max(40, x)), Math.min(545, Math.max(230, y))];
}

export function citiesFor(trip: Trip): City[] {
  const make = (key: CityKey, base: Omit<City, 'key' | 'fall' | 'places' | 'food'>, places: Slot[], food: Slot[]): City => {
    // A slot that is missing from the trip is simply not on the map, so 3 to 4 per page works.
    const fill = (slots: Slot[], spots: Record<string, Spot>, move: boolean): Pin[] => slots.filter((s) => spots[s.id]).map((s) => {
      const spot = spots[s.id];
      return { ...s, ...spot, at: move && spot.latlng ? project(key, base.px, base.turn, spot.latlng) : s.at };
    });
    return { ...base, key, fall: FALL[key], places: fill(places, trip[key].places, false), food: fill(food, trip[key].food, true) };
  };
  return [
    make('tokyo', { title: 'Tokyo', alt: 'Map of central Tokyo built from real streets', turn: -42, px: 37, dish: 2.6, day: 'tokyo_day', night: 'tokyo_night' }, TOKYO, TOKYO_FOOD),
    make('yokohama', { title: 'Yokohama', alt: 'Map of the Yokohama waterfront built from real streets', turn: 38, px: 205, dish: 2.2, day: 'yoko_day', night: 'yoko_night' }, YOKOHAMA, YOKOHAMA_FOOD),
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
