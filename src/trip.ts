// Her details. They never sit in the page as readable text: the build carries a sealed copy,
// and the key that opens it is only in the QR code (the part of the link after #, which browsers never send to a server).
import example from '../trip.example.json';
import { setPhotoKey } from './photos';

export interface Spot {
  name: string;
  /** Short text beside the name: the day for a place, the shop for food. */
  side: string;
  about: string;
  station: string;
}
/** A stop on the trip, shown as a framed photo tile. Everything but the name can be left out. */
export interface Place {
  name: string;
  /** A few letters for the small tile on the map, and the name in Japanese. */
  short?: string; local?: string;
  about?: string; open?: string; price?: string; address?: string;
  /** Real position, [latitude, longitude]: the tile points at this spot. */
  latlng?: [number, number];
  /** Google's score and how many people gave one. Left off the tile until both are known. */
  rating?: number; reviews?: number;
  /** Files in photos/, and who took them. */
  photos?: { file: string; by?: string }[];
}
export interface CityPlan { landmarks: Record<string, Spot>; places: Place[]; food: Place[] }
export interface Trip {
  passenger: string;
  there: { code: string; date: string; departs: string; boards: string; gate: string; seat: string; from: string; fromCity: string; to: string; toCity: string };
  home: { code: string; date: string; from: string; departs: string; to: string; arrives: string };
  stamps: { incheon: string; tokyo: string; yokohama: string };
  plan: { what: string; at: string }[];
  tokyo: CityPlan;
  yokohama: CityPlan;
}

const sealed = Object.values(import.meta.glob<string>('../trip.sealed', { query: '?raw', import: 'default', eager: true }))[0];
const bytes = (s: string) => Uint8Array.from(atob(s.trim().replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

/** The trip, or null when the page was opened without the key from her QR code. */
export async function loadTrip(hash: string): Promise<Trip | null> {
  // While developing, or in a private preview build, your own trip.json is used as it is. A published build never holds it.
  if (import.meta.env.MODE !== 'production') {
    const own = Object.values(import.meta.glob<Trip>('../trip.json', { import: 'default' })).at(0);
    return own && !location.search.includes('example') ? own() : (example as unknown as Trip);
  }
  if (!sealed) return example as unknown as Trip;
  try {
    const box = bytes(sealed);
    const key = await crypto.subtle.importKey('raw', bytes(hash.replace(/^#/, '')), 'AES-GCM', false, ['decrypt']);
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: box.slice(0, 12) }, key, box.slice(12));
    setPhotoKey(key);
    return JSON.parse(new TextDecoder().decode(plain)) as Trip;
  } catch {
    return null;
  }
}
