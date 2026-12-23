// Her details. They never sit in the page as readable text: the build carries a sealed copy,
// and the key that opens it is only in the QR code (the part of the link after #, which browsers never send to a server).
import example from '../trip.example.json';

export interface Spot {
  name: string;
  /** Short text beside the name: the day for a place, the shop for food. */
  side: string;
  about: string;
  station: string;
  /** Optional real position, [latitude, longitude]. Food uses this to stand in the right street. */
  latlng?: [number, number];
}
export interface CityPlan { places: Record<string, Spot>; food: Record<string, Spot> }
export interface Trip {
  passenger: string;
  there: { code: string; date: string; from: string; fromCity: string; to: string; toCity: string };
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
  if (!sealed) return example as unknown as Trip;
  try {
    const box = bytes(sealed);
    const key = await crypto.subtle.importKey('raw', bytes(hash.replace(/^#/, '')), 'AES-GCM', false, ['decrypt']);
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: box.slice(0, 12) }, key, box.slice(12));
    return JSON.parse(new TextDecoder().decode(plain)) as Trip;
  } catch {
    return null;
  }
}
