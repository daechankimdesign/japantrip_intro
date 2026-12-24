import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { arrange, BARE, crowded, CUT, cutOff, edging, layers, lean, LINE, MINI, near, peek, sight, spread, tangled, tip, within, type Cam, type Fit, type Stop } from '../geo';
import { Dot } from './Connector';
import { FAINT, isCalm } from '../motion';
import { usePhoto } from '../photos';

type Point = [x: number, y: number];
const PAINT = ['#C8553D', '#2F6B62', '#3B5A8C', '#8A5A83', '#B07A2A', '#4C6B3C'];
type Tr = (v: string) => string;
/** How heavy the tiles are. `pull` draws a tile to where it belongs: lower is heavier and slower. `lag` is how far, at most,
    a drag of the map carries it off that spot, and `give` how far past the edge, where it still shows whole. Screen px. */
const WEIGHT = { pull: 8, lag: 18, give: 8 };
/** After a place closes the tiles wait until the camera has nearly stopped, so that they come up where they belong. Seconds. */
const LAND = 0.5;
/** While the map moves the tiles keep the arrangement they are in and only stay on the screen. Afterwards too, unless something is
    wrong with it: then they take a better one, once the map has been `still` this long, or on a long drag after `long`. Seconds.
    Wrong is a tile on another or on its own dot, one with too long a line, or, at rest, lines that cross. Only the whole
    tiles count: those that are cut off follow the edge at every moment. */
const SETTLE = { still: 0.25, long: 0.6 };

/** One framed photo. Until there is one, its name in Japanese fills the frame like a shop sign.
    While the photo is still coming there is only the colour: the first Japanese letters alone take a phone a third of a second. */
export function Photo({ stop, n = 0, wanted = true }: { stop: Stop; n?: number; wanted?: boolean }) {
  const url = usePhoto(stop.photos?.[n]?.file, wanted), hue = PAINT[[...stop.id].reduce((a, c) => (a * 7 + c.charCodeAt(0)) % 997, 7) % PAINT.length], words = (stop.local || stop.short || stop.name).split(' '), sign = words[0].length > 2 ? words[0] : words.join('');
  // Two lines at most, as large as the frame allows.
  const size = Math.min(22, 80 / (sign.length > 5 ? Math.ceil(sign.length / 2) + (/^[\x00-\x7f]/.test(sign) ? -1 : 0.3) : sign.length));
  return (
    <span class="photo">
      {url ? <img src={url} alt="" draggable={false} /> : <span aria-hidden="true" class="sign" style={{ background: hue, fontSize: `${size.toFixed(1)}cqw` }} lang="ja">{url === null && sign}</span>}
    </span>
  );
}
export function Stars({ stop, small }: { stop: Stop; small?: boolean }) {
  if (!stop.rating) return null;
  const count = stop.reviews ? stop.reviews.toLocaleString('en') : '';
  return (
    <div class="stars" aria-label={`Rated ${stop.rating} out of 5 on Google${count && `, ${count} reviews`}`}>
      <svg aria-hidden="true" width="14" height="14" viewBox="0 0 14 14"><path d="M7 .8 L8.9 4.8 L13.3 5.3 L10 8.3 L10.9 12.6 L7 10.4 L3.1 12.6 L4 8.3 L.7 5.3 L5.1 4.8 Z" fill="#F5A300" /></svg>
      <b>{stop.rating.toFixed(1)}</b>{!small && <span>{count && `(${count}) `}on Google</span>}
    </div>
  );
}

interface Tiles { stops: Stop[]; /** The colour of the frames by night. */ dark?: string; shown: boolean; /** It is their turn, also while one of them is open. */ current: boolean; mounted: boolean; wait: number; fit: Fit; /** Where the camera rests for these. */ cam: Cam; /** How much the card has grown. */ taller: number; moved: Set<() => void>; tr: Tr; pick: (k: number) => void }
/** An arrangement of the tiles: how each stands from its place, the space it leaves at the edge, and how much further the others have pushed it. */
interface Kept { leans: Point[]; out: number[]; more: Point[] }
/** The small framed tiles on the whole-city map, each tied to its real spot by a line. */
export const MiniTiles = (p: Tiles) => (p.mounted && p.stops.length ? <Tiles {...p} /> : null);

/** While the map is dragged the tiles go with it, but stay on the screen, and their lines follow: to a dot on the place while
    it shows, to an arrow towards it when it does not. All of it is set by hand here, in step with the map. */
function Tiles({ stops, dark, shown, current, wait, fit, cam, taller, moved, tr, pick }: Tiles) {
  const layer = useRef<HTMLDivElement>(null), tiles = useRef<(HTMLButtonElement | null)[]>([]), leads = useRef<SVGSVGElement>(null);
  // Where each stands on the map when nothing has been dragged. Map px.
  const { home, leans } = useMemo(() => {
    const box = sight(fit), on = (v: Point): Point => [v[0] * cam.z + cam.x, v[1] * cam.z + cam.y], real = stops.map((q) => on(q.real));
    const near = real.map(([x, y]): Point => [Math.min(box[2], Math.max(box[0], x)), Math.min(box[3], Math.max(box[1], y))]);
    const at = arrange(spread(near, [MINI.w + 14, MINI.h + 12], box), real, box);
    return { home: at.map(([x, y]): Point => [(x - cam.x) / cam.z, (y - cam.y) / cam.z]), leans: lean(at, real, box) };
  }, [stops, cam]);
  const now = useRef({ home, leans, shown, taller, off: [] as Point[], want: [] as Point[], map: [0, 0] as Point, speed: [] as Point[], last: 0, busy: false, from: 0, kept: null as Kept | null, moved: 0, wrong: 0, tried: 0, stood: [] as Point[] });
  Object.assign(now.current, { home, leans, shown, taller });
  const place = useRef<(jump?: boolean) => void>(() => {});
  place.current = (jump) => {
    const me = now.current, map = layer.current?.parentElement, still = map?.closest('.pan')?.parentElement;
    if (!me.shown || !map || !still) return;
    // Where the map is at this very moment, also half way through a move of the camera.
    const a = map.getBoundingClientRect(), b = still.getBoundingClientRect(), k = b.width / 390, z = a.width / 390 / k, x = (a.left - b.left) / k, y = (a.top - b.top) / k;
    const on = (v: Point): Point => [v[0] * z + x, v[1] * z + y], back = (v: Point) => `${((v[0] - x) / z).toFixed(2)} ${((v[1] - y) / z).toFixed(2)}`;
    const [l, t, r, low] = sight(fit), rows = Math.ceil(stops.length / Math.max(1, Math.floor((r - l) / (MINI.w + MINI.gap)))), box: [number, number, number, number] = [l, t, r, Math.max(low - me.taller / fit.m, Math.min(low, t + rows * (MINI.h + MINI.gap) + 16))];
    const free = me.home.map(on), real = stops.map((q) => on(q.real)), go = (leans: Point[]) => real.map((q, i): Point => [q[0] + leans[i][0], q[1] + leans[i][1]]);
    // Worked out only when it is needed: it can take longer than a frame.
    const cut = cutOff(real, box), here = <T,>(all: T[]) => all.filter((_, i) => !cut[i]), seen = here(real);
    let found: Point[] | undefined;
    const best = () => (found ??= arrange(go(me.leans), real, box)), clock = performance.now();
    // How far the map itself has just moved.
    const went = Math.hypot(x - me.map[0], y - me.map[1]);
    me.map = [x, y];
    const stay = ({ leans, out, more }: Kept) => within(within(go(leans), out, box).map(([p, q], i): Point => [p + more[i][0], q + more[i][1]]), out, box);
    // The last slow bit of a glide counts as still.
    if (went > 1.2) me.moved = clock;
    const kept = !!me.kept && me.kept.leans.length === real.length && !(jump || isCalm() || clock < me.from);
    let at = kept ? arrange(stay(me.kept!), real, box, { kept: true, last: me.stood }) : best();
    const loose = (so: Point[]) => so.some((p, i) => { const q = near(real[i], box); return !cut[i] && Math.hypot(p[0] - q[0], p[1] - q[1]) > LINE + 5; });
    const rested = clock - me.moved > SETTLE.still * 1000 && (me.tried < me.moved || clock - me.tried > 400), crosses = (so: Point[]) => tangled(here(so), seen, box), bad = (so: Point[]) => crowded(here(so), seen, box) || loose(so), wrong = bad(at);
    if (!wrong) me.wrong = clock;
    const fresh = !kept;
    if (fresh || (rested && (wrong || crosses(at))) || (wrong && clock - me.wrong > SETTLE.long * 1000)) {
      // Only what is in the way moves, when that is enough. If nothing helps, it stays as it is.
      const fine = (so: Point[]) => !bad(so) && !crosses(so);
      let next = fresh ? at : arrange(at, real, box, { trade: false, last: me.stood });
      if (!fresh && !fine(next)) next = arrange(at, real, box, { last: me.stood });
      if (!fresh && !fine(next)) next = fine(best()) || wrong ? best() : at;
      at = next;
      me.tried = clock;
      const leans = lean(at, real, box), out = edging(real, box), bare = within(go(leans), out, box);
      me.kept = { leans, out, more: at.map((p, i): Point => (cut[i] ? [0, 0] : [p[0] - bare[i][0], p[1] - bare[i][1]])) };
      me.wrong = clock;
    }
    me.stood = at;
    const over = layers(at, cut);
    // What keeps a tile from simply moving with the map works on it like a spring without a bounce: it gathers speed, and slows down again.
    const t1 = performance.now(), rigid = jump || isCalm() || t1 < me.from || me.off.length !== at.length, dt = Math.min(0.05, (t1 - me.last) / 1000), fade = Math.exp(-WEIGHT.pull * dt);
    me.last = t1; me.busy = false;
    const out = peek(box, BARE, CUT), past = WEIGHT.lag;
    const shownAt: Point[] = [];
    at.forEach((p, i) => {
      const lo: Point = [cut[i] ? out.left : l + MINI.w / 2, t + MINI.h / 2], hi: Point = [cut[i] ? out.right : r - MINI.w / 2, cut[i] ? out.bottom : box[3] - MINI.h / 2];
      const off: Point = [0, 0], to: Point = [0, 0], speed: Point = [0, 0], seen: Point = [0, 0];
      for (const n of [0, 1] as const) {
        const want = p[n] - free[i][n], was = rigid ? 0 : me.off[i][n] - me.want[i][n], far = rigid ? 0 : me.off[i][n] - want;
        // The drag alone takes it only so far off its spot. A new arrangement of the tiles may be further away.
        const most = Math.abs(want - (me.want[i]?.[n] ?? want)) > went * 1.5 + 2 ? Infinity : Math.max(WEIGHT.lag, Math.abs(was)), gap = Math.min(most, Math.max(-most, far));
        const v = rigid || gap !== far ? 0 : me.speed[i][n], push = v + WEIGHT.pull * gap;
        const next = free[i][n] + want + (gap + push * dt) * fade, held = Math.min(hi[n] + past, Math.max(lo[n] - past, next));
        off[n] = held - free[i][n]; to[n] = want;
        speed[n] = held === next ? (v - WEIGHT.pull * push * dt) * fade : 0;
        // Past the side it goes on less and less.
        const side = Math.min(hi[n], Math.max(lo[n], held)), over = held - side;
        seen[n] = side + (over * WEIGHT.give) / (WEIGHT.give + Math.abs(over));
        if (Math.abs(off[n] - want) > 0.2 || Math.abs(speed[n]) > 2) me.busy = true;
      }
      me.off[i] = off; me.want[i] = to; me.speed[i] = speed; shownAt[i] = seen;
    });
    me.off.length = me.want.length = me.speed.length = at.length;
    layer.current!.style.setProperty('--u', (1 / z).toFixed(4));
    stops.forEach((_, i) => {
      const tile = shownAt[i], end = tip(tile, real[i], box), el = tiles.current[i], [ring, core, dots] = [...(leads.current?.children ?? [])].map((g) => g.children[i]);
      if (!el || !dots) return;
      el.style.translate = `${((tile[0] - free[i][0]) / z).toFixed(2)}px ${((tile[1] - free[i][1]) / z).toFixed(2)}px`;
      el.style.zIndex = String(over[i]);
      el.toggleAttribute('data-cut', cut[i]);
      for (const path of [ring, core]) path.setAttribute('d', `M${back(tile)} L${back(end.at)}`);
      dots.setAttribute('transform', `translate(${back(end.at)}) scale(${(1 / z).toFixed(4)}) rotate(${(end.turn ?? 0).toFixed(1)})`);
      dots.classList.toggle('far', end.turn !== undefined);
      // A tile that is cut off shows the way itself.
      for (const part of [ring, core, dots]) part.classList.toggle('off', cut[i]);
    });
  };
  // It keeps going for a moment after the last move, as the camera may still be on its way, and until every tile has come to rest.
  const run = useRef({ until: 0, frame: 0 });
  const wake = (ms: number) => {
    const me = run.current;
    me.until = Math.max(me.until, performance.now() + ms);
    const tick = () => { place.current(); me.frame = performance.now() < me.until || (now.current.busy && now.current.shown) ? requestAnimationFrame(tick) : 0; };
    if (!me.frame) me.frame = requestAnimationFrame(tick);
  };
  useLayoutEffect(() => { if (shown) { now.current.from = performance.now() + LAND * 1000; place.current(true); wake(1500); } }, [shown, home]);
  useLayoutEffect(() => { if (shown) wake(1500); }, [taller]);
  useEffect(() => {
    const go = () => { if (now.current.shown) { place.current(); wake(500); } };
    moved.add(go);
    return () => { moved.delete(go); cancelAnimationFrame(run.current.frame); };
  }, []);
  // They arrive one after the other each time it is their turn, but not when they only come back from an open place.
  const came = useRef(false), first = shown && !came.current, arriving = shown || (current && came.current) ? ' arriving' : '';
  useEffect(() => { came.current = current && (shown || came.current); }, [shown, current]);
  // Before their turn they are drawn already, too faint to see and out of reach.
  const see = { opacity: shown ? 1 : FAINT, pointerEvents: shown ? 'auto' : 'none' } as const;
  return (
    <div ref={layer} class="origin art minis still">
      <svg ref={leads} aria-hidden="true" class={`leads still${arriving}`} width="390" height="844" viewBox="0 0 390 844" style={{ opacity: see.opacity, animationDelay: `${wait}s`, transition: tr(first ? 'none' : shown ? `opacity .45s ${LAND}s` : 'opacity .25s') }}>
        {/* Every line first, then every dot, so that no line crosses a dot. The cards come after both. */}
        {['lead-ring', 'lead-core'].map((of) => <g key={of}>{stops.map((q) => <path key={q.id} class={of} />)}</g>)}
        <g>{stops.map((q) => <g key={q.id}><Dot /></g>)}</g>
      </svg>
      {stops.map((q, k) => (
        <button key={q.id} ref={(el) => { tiles.current[k] = el; }} type="button" tabIndex={shown ? 0 : -1} aria-hidden={!shown} class={`mini${arriving}${dark ? ' by-night' : ''}`} onClick={() => pick(k)} aria-label={[q.name, q.kind].filter(Boolean).join(', ')} style={{ '--tile': dark, left: home[k][0], top: home[k][1], ...see, animationDelay: `${(wait + k * 0.09).toFixed(2)}s`, transition: tr(first ? 'none' : `${shown ? `opacity .45s ${LAND}s` : 'opacity .25s'}, height .2s`) }}>
          <Photo stop={q} /><b>{q.short || q.name}</b>{q.kind && <small>{q.kind}</small>}
        </button>
      ))}
    </div>
  );
}

/** The photos of a place, to swipe through. */
export function Reel({ stop, on }: { stop: Stop; on: boolean }) {
  const reel = useRef<HTMLDivElement>(null), [n, setN] = useState(0), photos = stop.photos?.length ? stop.photos : [undefined];
  useEffect(() => { setN(0); if (reel.current) reel.current.scrollLeft = 0; }, [stop.id]);
  return (
    <div class="reel">
      <div class="reel-track" ref={reel} tabIndex={on && photos.length > 1 ? 0 : -1} role="group" aria-label={`${photos.length} photos of ${stop.name}`} onScroll={(e) => { const t = e.currentTarget; setN(Math.round(t.scrollLeft / t.clientWidth)); }}>
        {photos.map((_, i) => <Photo key={i} stop={stop} n={i} wanted={on && i <= n + 1} />)}
      </div>
      {photos[n]?.by && <span class="reel-by still">{photos[n]!.by}</span>}
      {photos.length > 1 && <span aria-hidden="true" class="dots still">{photos.map((_, i) => <i key={i} class={i === n ? 'is' : ''} />)}</span>}
    </div>
  );
}
