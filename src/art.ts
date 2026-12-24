// The art arrives in story order, a few files at a time, while she is busy with the scene before it.
// On a weak connection a small copy of every picture comes first, so that the story never stops, and the full one replaces
// it as soon as there is time. With Data Saver on, it stays with the small ones.
const full = import.meta.glob<string>('./art/*.webp', { query: '?url', import: 'default', eager: true });
/** The cutouts of the friends are small already: there is one copy of each. */
const friends = import.meta.glob<string>(['./friends/sleigh.webp', './friends/house.webp'], { query: '?url', import: 'default', eager: true });
const light = import.meta.glob<string>('./art/light/*.webp', { query: '?url', import: 'default', eager: true });

/** What a scene cannot open without. */
export const NEEDS: Record<number, string[]> = {
  2: ['sleigh', 'earth', 'earth_east', 'g_t360'],
  3: ['cover', 'tokyo_day', 'g_t90', 'g_t22'],
  4: ['page', 'stamp_tokyo'],
  5: ['sensoji', 'skytree', 'ttower', 'shibuya'],
  6: ['tokyo_night'],
  7: ['stamp_yoko', 'yoko_day', 'yoko_day_north', 'g_y22', 'g_y5'],
  8: ['landmark', 'cosmo', 'brick', 'china'],
  9: ['yoko_night', 'yoko_night_north'],
  12: ['narita', 'house'],
};
/** What is looked at only once she is in that city. Until a close-up is in, the map itself is simply enlarged. */
export const EXTRA: Record<number, string[]> = {
  5: ['z_sensoji', 'z_skytree', 'z_ttower', 'z_shibuya', 'snoopy_map'],
  8: ['z_landmark', 'z_cosmo', 'z_brick', 'z_china'],
};
/** Slower than this counts as a weak connection, kilobits a second. */
const WEAK = 2500;
/** With a full picture still missing after this long, the small one is fetched instead, ms. */
const PATIENCE = 1200;

type Kind = 'full' | 'light';
interface Job { name: string; kind: Kind }
const here = { full: new Map<string, HTMLImageElement>(), light: new Map<string, HTMLImageElement>() };
/** Which of the two a scene draws. The full picture takes over only between animations. */
const drawn = new Map<string, string>(), given = new Set<string>();
const flying = new Map<string, { job: Job; img: HTMLImageElement }>();
const watchers = new Set<() => void>(), waiters = new Set<() => void>();
let queue: Job[] = [], at = 0, weak = false, saver = false, started = false, stillAt = 0, timer = 0;

const friend = (name: string) => friends[`./friends/${name}.webp`];
const url = ({ name, kind }: Job) => friend(name) ?? (kind === 'full' ? full[`./art/${name}.webp`] : light[`./art/light/${name}.webp`]);
const key = ({ name, kind }: Job) => `${kind} ${name}`;
const moving = () => performance.now() < stillAt;
const settled = (name: string) => drawn.has(name) || given.has(name);

/** Something moves for this long: what can wait does not get in its way. */
export function stir(ms: number) { stillAt = Math.max(stillAt, performance.now() + ms); }
/** Tell the scene, but not in the middle of an animation. */
function tell() {
  waiters.forEach((w) => w());
  clearTimeout(timer);
  timer = window.setTimeout(() => (moving() ? tell() : watchers.forEach((w) => w())), Math.max(0, stillAt - performance.now()));
}
/** In the queue, or on its way, or done. */
const asked = (j: Job) => here[j.kind].has(j.name) || flying.has(key(j)) || queue.some((q) => q.name === j.name && q.kind === j.kind);
/** For this scene or the next two: the time she spends on one is the time to fetch the ones after it. */
const soon = (name: string) => [at, at + 1, at + 2].some((s) => NEEDS[s]?.includes(name));

function pump() {
  while (flying.size < 4 && queue.length) {
    // On a weak connection full pictures come one at a time, so that each is there sooner.
    if (weak && queue[0].kind === 'full' && flying.size) return;
    // While something moves only what the next scene needs is fetched. A weak connection cannot afford the pause.
    if (!weak && moving() && !soon(queue[0].name)) { window.setTimeout(pump, stillAt - performance.now() + 20); return; }
    const job = queue.shift()!;
    if (!here[job.kind].has(job.name)) get(job, 0);
  }
}
function get(job: Job, tries: number) {
  const img = new Image(), k = key(job), mine = () => flying.get(k)?.img === img;
  flying.set(k, { job, img });
  img.onload = () => {
    if (!mine()) return;
    flying.delete(k);
    here[job.kind].set(job.name, img);
    show(job, img);
    pump();
  };
  // A dropped connection gets three more chances. After that the story goes on without the picture.
  img.onerror = () => {
    if (!mine()) return;
    if (tries < 3) { window.setTimeout(() => { if (mine()) get(job, tries + 1); }, 600 * 2 ** tries); return; }
    flying.delete(k);
    given.add(job.name);
    tell();
    pump();
  };
  img.src = url(job);
}
/** The first copy shows at once. The full one takes the place of a small one when nothing moves and it is decoded. */
async function show(job: Job, img: HTMLImageElement) {
  if (job.kind === 'light' && here.full.has(job.name)) return;
  if (drawn.has(job.name)) {
    while (moving()) await new Promise((go) => setTimeout(go, stillAt - performance.now() + 20));
    await img.decode().catch(() => {});
  }
  drawn.set(job.name, url(job));
  tell();
}

/** How fast the connection is, by the first small picture. Phones other than Android ones do not say. */
async function measure() {
  const net = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  saver = !!net?.saveData;
  if (saver || /2g|3g/.test(net?.effectiveType ?? '')) return true;
  const address = light['./art/light/tokyo_day.webp'], from = performance.now();
  let first = 0, size = 0;
  try {
    // Every part's own time: the wait before the first one says how far away the server is, not how fast it sends.
    const reader = (await fetch(address)).body!.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!first) first = performance.now(); else size += value.length;
      // Slow enough to know. The rest may still come in: the picture is needed anyway.
      if (performance.now() - from > 1500) { void (async () => { while (!(await reader.read()).done); })().catch(() => {}); return true; }
    }
  } catch { return true; }
  return size > 0 && (size * 8) / Math.max(1, performance.now() - first) < WEAK;
}
export async function startLoading(from = 0) {
  if (started) return;
  started = true; at = from;
  weak = await measure();
  const steps = Object.keys(NEEDS).map(Number), ordered = [...steps.filter((s) => s >= from), ...steps.filter((s) => s < from)].flatMap((s) => NEEDS[s]);
  queue.push(...ordered.map((name): Job => ({ name, kind: weak ? 'light' : 'full' })));
  arrive(at);
}
/** She is in this scene now. Its city's close-ups are fetched, and on a weak connection the full pictures of this scene and the next. */
export function arrive(step: number) {
  at = step;
  if (!queue.length && !flying.size && !drawn.size) return;
  const more = (names: string[], kind: Kind) => names.map((name): Job => ({ name, kind })).filter((j) => !asked(j) && !(kind === 'light' && here.full.has(j.name)));
  const city = step === 6 || step === 9 ? step - 1 : step, near = [step, step + 1].flatMap((s) => NEEDS[s] ?? []), close = EXTRA[city] ?? [];
  // Full pictures of a scene that she has left are no longer worth the wait.
  if (weak) {
    queue = queue.filter((j) => j.kind === 'light');
    for (const [k, { job, img }] of flying) if (job.kind === 'full' && !near.includes(job.name) && !close.includes(job.name)) { flying.delete(k); img.src = ''; }
  }
  queue.push(...more(close, weak ? 'light' : 'full'), ...(weak && !saver ? more([...near, ...close], 'full') : []));
  // First what the next scene needs, and all else as it came.
  const first = (j: Job) => (soon(j.name) && (j.kind === 'light') === weak ? 0 : j.kind === 'full' && weak ? 2 : 1);
  queue = queue.map((j, i) => ({ j, i })).sort((a, b) => first(a.j) - first(b.j) || a.i - b.i).map(({ j }) => j);
  pump();
}
/** This scene is needed within `patience` ms. When the full pictures take too long, the connection is weaker than it seemed: small ones, now. */
export function rescue(step: number, patience = PATIENCE) {
  const id = window.setTimeout(() => {
    if (ready(step)) return;
    weak = true;
    // What has not begun to arrive makes way, but not a friend: there is no smaller copy of it.
    for (const [k, { job, img }] of flying) if (job.kind === 'full' && !friend(job.name)) { flying.delete(k); img.src = ''; }
    const rest = Object.keys(NEEDS).map(Number).filter((s) => s >= step).flatMap((s) => NEEDS[s]).filter((n) => !drawn.has(n) && !flying.has(key({ name: n, kind: 'full' })));
    queue = rest.map((name): Job => ({ name, kind: 'light' }));
    pump();
  }, patience);
  return () => clearTimeout(id);
}

/** Calls back when a picture can be drawn, once nothing moves. */
export const onArt = (fn: () => void) => { watchers.add(fn); return () => void watchers.delete(fn); };
/** Calls back the moment a picture is in, for a scene that waits for it. */
export const onArrival = (fn: () => void) => { waiters.add(fn); return () => void waiters.delete(fn); };
/** The picture's address once it is here. Before that, nothing: a scene must not jump the queue. */
export const art = (name: string) => drawn.get(name);
const picture = (name: string) => here.full.get(name) ?? here.light.get(name);
/** Decode these now, so that they are there the moment they show. */
export const decode = (...names: string[]) => names.forEach((n) => picture(n)?.decode().catch(() => {}));
export const ready = (step: number) => (NEEDS[step] ?? []).every(settled);

/** The scene's pictures are decoded, or half a second is over: an animation that shows them all at once waits for this. */
export const poised = (step: number) => Promise.race([Promise.allSettled((NEEDS[step] ?? []).map((n) => picture(n)?.decode())), new Promise((go) => setTimeout(go, 500))]);

/** Decode the next scene's pictures ahead of time: once this scene has come to rest, and one after the other, so that no animation has to wait for them. */
let turn = 0;
export async function warm(step: number) {
  const mine = ++turn;
  for (const n of NEEDS[step] ?? []) {
    do await new Promise((go) => setTimeout(go, Math.max(60, stillAt - performance.now()))); while (moving() && mine === turn);
    if (mine !== turn) return;
    await picture(n)?.decode().catch(() => {});
  }
}
