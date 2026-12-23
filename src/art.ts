// The art arrives in story order, a few files at a time, while she is busy with the scene before it.
const files = import.meta.glob<string>('./art/*.webp', { query: '?url', import: 'default', eager: true });
const url = (name: string) => files[`./art/${name}.webp`];

const NEEDS: Record<number, string[]> = {
  2: ['earth', 'near', 'g_t360'],
  3: ['cover', 'tokyo_day', 'g_t90', 'g_t22'],
  4: ['page', 'stamp_tokyo'],
  5: ['sensoji', 'skytree', 'ttower', 'shibuya'],
  6: ['tokyo_night'],
  7: ['stamp_yoko', 'yoko_day', 'yoko_day_north', 'g_y22', 'g_y5'],
  8: ['landmark', 'cosmo', 'brick', 'china'],
  9: ['yoko_night', 'yoko_night_north'],
  12: ['narita'],
};
// Close-ups come after the map they belong to. Until one is in, the map itself is simply enlarged.
const EXTRA: Record<number, string[]> = {
  5: ['z_sensoji', 'z_skytree', 'z_ttower', 'z_shibuya', 'snoopy_map'],
  8: ['z_landmark', 'z_cosmo', 'z_brick', 'z_china'],
};

const loaded = new Map<string, HTMLImageElement>(), settled = new Set<string>();
const watchers = new Set<() => void>();
let queue: string[] = [], active = 0;

function pump() {
  while (active < 4 && queue.length) {
    const name = queue.shift()!;
    active++;
    fetchArt(name, 0);
  }
}
function fetchArt(name: string, tries: number) {
  const img = new Image();
  const done = () => { settled.add(name); active--; watchers.forEach((w) => w()); pump(); };
  img.onload = () => { loaded.set(name, img); done(); };
  // A dropped connection gets three more chances. After that the story goes on without the picture.
  img.onerror = () => (tries < 3 ? setTimeout(() => fetchArt(name, tries + 1), 600 * 2 ** tries) : done());
  img.src = url(name);
}

export function startLoading(from = 0) {
  if (queue.length || active || settled.size) return;
  const steps = [...new Set([...Object.keys(NEEDS)].map(Number))];
  const ordered = [...steps.filter((s) => s >= from), ...steps.filter((s) => s < from)];
  queue = [...new Set(ordered.flatMap((s) => [...NEEDS[s], ...(EXTRA[s] ?? [])]))];
  pump();
}
export const onArt = (fn: () => void) => { watchers.add(fn); return () => void watchers.delete(fn); };
/** The picture's address once it is here. Before that, nothing: a scene must not jump the queue. */
export const art = (name: string) => (loaded.has(name) ? url(name) : undefined);
/** Decode these now, so that they are there the moment they show. */
export const decode = (...names: string[]) => names.forEach((n) => loaded.get(n)?.decode().catch(() => {}));
export const ready = (step: number) => (NEEDS[step] ?? []).every((n) => settled.has(n));
export const allSettled = () => queue.length === 0 && active === 0;
/** Decode the next scene's pictures now, so its first frame does not have to. */
export const warm = (step: number) => (NEEDS[step] ?? []).forEach((n) => loaded.get(n)?.decode().catch(() => {}));
