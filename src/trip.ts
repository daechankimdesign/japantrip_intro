// Her details. They never sit in the page as readable text: the build carries a sealed copy,
// and the key that opens it is only in the QR code (the part of the link after #, which browsers never send to a server).
import example from '../trip.example.json';
import { setPhotoKey } from './photos';

/** A drawn landmark. Beyond these four it can carry the same details as a Place. */
export interface Spot extends Pick<Place, 'local' | 'open' | 'closed' | 'price' | 'address' | 'note' | 'order' | 'book' | 'pay' | 'site'> {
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
  /** What it is, in a word or two, under the name on that tile: "Bathhouse". */
  kind?: string;
  about?: string; open?: string; price?: string; address?: string;
  /** The days of the trip it is shut, e.g. "Mon 22 Feb". Greyed out in its row of days, so leave out days that do not matter. */
  closed?: string;
  /** More about it, shown when it is open: a sentence or two, what to order, booking, payment, the way there, its website. */
  note?: string; order?: string; book?: string; pay?: string; station?: string; site?: string;
  /** Real position, [latitude, longitude]: the tile points at this spot. */
  latlng?: [number, number];
  /** Google's score and how many people gave one. Left off the tile until both are known. */
  rating?: number; reviews?: number;
  /** Files in photos/, and who took them. */
  photos?: { file: string; by?: string }[];
}
export interface CityPlan { landmarks: Record<string, Spot>; places: Place[]; food: Place[] }
/** The airline's own itinerary, word for word, for the PDF on the last page. */
export interface Ticket {
  ref: string; booked: string; seats: string;
  legs: { name: string; fare: string; code: string; from: TicketStop; to: TicketStop; bag: string }[];
}
interface TicketStop { city: string; code: string; time: string; terminal: string }
export interface Trip {
  passenger: string;
  /** Her name, for the question on the first page. That page needs `ticket` too, and is left out without them. */
  name?: string;
  there: { code: string; date: string; /** The date as 2027-02-20, to open the flight in Flighty. */ day?: string; departs: string; /** Local time it lands, for the flight time on the globe. */ arrives?: string; boards: string; gate: string; seat: string; from: string; fromCity: string; to: string; toCity: string };
  home: { code: string; date: string; day?: string; from: string; departs: string; /** Where it leaves from, e.g. "Terminal 3". */ terminal?: string; to: string; arrives: string };
  /** Without it, the last page has no download. */
  ticket?: Ticket;
  stamps: { incheon: string; tokyo: string; yokohama: string };
  plan: { what: string; at: string }[];
  /** One way to spend the days. A `what` that is the name of a landmark, place or restaurant gets its picture. */
  itinerary: { day: string; where?: string; stops: { when?: string; what: string; note?: string }[] }[];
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
  if (!sealed) return null;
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
