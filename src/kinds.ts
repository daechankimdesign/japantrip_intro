/** What sort of stop it is: the colour of its circle on the itinerary's line, and the drawing in it. */
export type Icon = 'plane' | 'train' | 'bowl' | 'skewer' | 'cup' | 'glass' | 'museum' | 'tower' | 'building' | 'eye' | 'bag' | 'leaf' | 'bath';
export interface Kind { icon: Icon; color: string; label: string }

/** The app's own orange, passport blue and stamp purple, and one green for the slow parts of a day. */
const EAT = '#FF5000', RIDE = '#1F4F86', SEE = '#5A4A9C', REST = '#3B7A57';
const KINDS: Record<Icon, Kind> = {
  plane: { icon: 'plane', color: RIDE, label: 'Flight' }, train: { icon: 'train', color: RIDE, label: 'Train' },
  bowl: { icon: 'bowl', color: EAT, label: 'Food' }, skewer: { icon: 'skewer', color: EAT, label: 'Food' }, cup: { icon: 'cup', color: EAT, label: 'Café' }, glass: { icon: 'glass', color: EAT, label: 'Bar' },
  museum: { icon: 'museum', color: SEE, label: 'Museum' }, tower: { icon: 'tower', color: SEE, label: 'Sight' }, building: { icon: 'building', color: SEE, label: 'Sight' }, eye: { icon: 'eye', color: SEE, label: 'View' }, bag: { icon: 'bag', color: SEE, label: 'Shop' },
  leaf: { icon: 'leaf', color: REST, label: 'Garden' }, bath: { icon: 'bath', color: REST, label: 'Bath' },
};
/** The first that fits wins, so "Museum, café" is a museum and "Garden, tea" a garden. */
const WORDS: [RegExp, Icon][] = [
  [/museum|gallery/i, 'museum'], [/garden|park\b/i, 'leaf'], [/bath|onsen|sento/i, 'bath'], [/view/i, 'eye'], [/shop|store/i, 'bag'],
  [/caf[eé]|coffee|\btea\b/i, 'cup'], [/\bbars?\b|izakaya/i, 'glass'], [/yakitori/i, 'skewer'],
];
const TOWERS = ['skytree', 'ttower', 'landmark'];

/** From what the trip already says about it: `kind` for a place, `mark` for a drawn landmark's id, or else its words ("Train to Narita"). */
export function kindOf(what: string, about: { kind?: string; food?: boolean; mark?: string } = {}): Kind {
  if (about.mark) return KINDS[TOWERS.includes(about.mark) ? 'tower' : 'building'];
  const word = WORDS.find(([w]) => w.test(about.kind ?? what))?.[1];
  if (word) return KINDS[word];
  if (about.food) return KINDS.bowl;
  if (/\btrain\b/i.test(what)) return KINDS.train;
  return KINDS[/\b(land|fly|flight|airport)\b/i.test(what) ? 'plane' : 'building'];
}

/** Drawn in a 16 by 16 box, with a line 1.5 wide. */
export const DRAWN: Record<Icon, string> = {
  plane: 'M8 1.6 V14 M8 5.8 L1.8 9.6 M8 5.8 L14.2 9.6 M8 12.2 L5.6 14.2 M8 12.2 L10.4 14.2',
  train: 'M5 2 H11 A2 2 0 0 1 13 4 V9.6 A2 2 0 0 1 11 11.6 H5 A2 2 0 0 1 3 9.6 V4 A2 2 0 0 1 5 2 Z M3 7 H13 M5.4 11.8 L4 14.2 M10.6 11.8 L12 14.2',
  bowl: 'M1.8 8 H14.2 A6.2 5.4 0 0 1 10.4 13.2 H5.6 A6.2 5.4 0 0 1 1.8 8 Z M6.6 7.6 L10.4 1.8 M9.6 7.6 L13.6 2.8',
  skewer: 'M2 14 L14 2 M4.2 8.6 L7.4 11.8 M6.2 6.6 L9.4 9.8 M8.2 4.6 L11.4 7.8',
  cup: 'M2.6 6 H11 V10 A3 3 0 0 1 8 13 H5.6 A3 3 0 0 1 2.6 10 Z M11 7 H12 A1.7 1.7 0 0 1 12 10.4 H11 M5.4 1.8 V3.6 M8.2 1.8 V3.6',
  glass: 'M3 2.6 H13 L8 8.4 Z M8 8.4 V13.4 M5.2 13.4 H10.8',
  museum: 'M2 6 L8 2.2 L14 6 Z M4 8.2 V11.4 M8 8.2 V11.4 M12 8.2 V11.4 M2.2 13.6 H13.8',
  tower: 'M8 1.4 V4 M8 4 C7.6 8.4 6.2 11.6 3.8 14.2 M8 4 C8.4 8.4 9.8 11.6 12.2 14.2 M6.8 8 H9.2 M5.6 11.2 H10.4',
  building: 'M2.4 13.6 V6.4 L8 2.6 L13.6 6.4 V13.6 Z M6.4 13.4 V9.4 H9.6 V13.4',
  eye: 'M1.6 8 C4.6 3.2 11.4 3.2 14.4 8 C11.4 12.8 4.6 12.8 1.6 8 Z M8 6.4 A1.6 1.6 0 1 1 8 9.6 A1.6 1.6 0 1 1 8 6.4 Z',
  bag: 'M3.2 5.4 H12.8 L13.4 13.8 H2.6 Z M5.6 7.4 V4.4 A2.4 2.4 0 0 1 10.4 4.4 V7.4',
  leaf: 'M3.4 12.6 C1.8 6 6.4 2.6 13.4 2.6 C13.6 9.6 10 14 3.4 12.6 Z M2.2 13.8 L8.8 7.2',
  bath: 'M4.6 8.6 C2.4 9.2 1.6 10.4 2.2 11.6 C3.4 14.2 12.6 14.2 13.8 11.6 C14.4 10.4 13.6 9.2 11.4 8.6 M5.4 10.2 C4.4 8 6.4 6.8 5.4 4.4 M8 10.2 C7 7.4 9 5.6 8 2.2 M10.6 10.2 C9.6 8 11.6 6.8 10.6 4.4',
};
