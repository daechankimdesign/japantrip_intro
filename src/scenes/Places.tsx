import { useEffect, useRef, useState } from 'preact/hooks';
import { spread, type Fit, type Stop } from '../geo';
import { EASE } from '../motion';
import { usePhoto } from '../photos';

/** How high above the foot of the stage the camera puts an open place: just above the card. */
export const TILE_FOOT = 236;
const MINI = { w: 90, h: 76 }, PAINT = ['#C8553D', '#2F6B62', '#3B5A8C', '#8A5A83', '#B07A2A', '#4C6B3C'];
type Tr = (v: string) => string;

/** One framed photo. Until there is one, its name in Japanese fills the frame like a shop sign. */
export function Photo({ stop, n = 0, wanted = true }: { stop: Stop; n?: number; wanted?: boolean }) {
  const url = usePhoto(stop.photos?.[n]?.file, wanted), hue = PAINT[[...stop.id].reduce((a, c) => (a * 7 + c.charCodeAt(0)) % 997, 7) % PAINT.length], words = (stop.local || stop.short || stop.name).split(' '), sign = words[0].length > 2 ? words[0] : words.join('');
  // Two lines at most, as large as the frame allows.
  const size = Math.min(22, 80 / (sign.length > 4 ? Math.ceil(sign.length / 2) + (/^[\x00-\x7f]/.test(sign) ? -1 : 0.3) : sign.length));
  return (
    <span class="photo">
      {url ? <img src={url} alt="" draggable={false} /> : <span aria-hidden="true" class="sign" style={{ background: hue, fontSize: `${size.toFixed(1)}cqw` }} lang="ja">{sign}</span>}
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

/** The small framed tiles on the whole-city map, each tied to its real spot by a line. */
export function MiniTiles({ stops, shown, mounted, wait, fit, tr, pick }: { stops: Stop[]; shown: boolean; mounted: boolean; wait: number; fit: Fit; tr: Tr; pick: (k: number) => void }) {
  if (!mounted) return null;
  const left = -fit.x / fit.m + 8, top = (164 - fit.lift - fit.y) / fit.m;
  const at = spread(stops.map((q) => q.at), [MINI.w + 5, MINI.h + 5], [left, top, 390 - left, (fit.h - 218 - fit.y) / fit.m]);
  const see = { opacity: shown ? 1 : 0, visibility: shown ? 'visible' : 'hidden' };
  return (
    <>
      <svg aria-hidden="true" class="leads still arriving" width="390" height="844" viewBox="0 0 390 844" style={{ ...see, animationDelay: `${wait}s`, transition: tr(`opacity .25s, visibility 0s ${shown ? 0 : 0.25}s`) }}>
        {stops.map((q, k) => (
          <g key={q.id}>
            <path d={`M${q.at[0]} ${q.at[1]} L${at[k][0].toFixed(1)} ${at[k][1].toFixed(1)}`} stroke="#fff" stroke-width="3.4" /><path d={`M${q.at[0]} ${q.at[1]} L${at[k][0].toFixed(1)} ${at[k][1].toFixed(1)}`} stroke="#FF5000" stroke-width="1.4" />
            {q.away === undefined ? <circle cx={q.at[0]} cy={q.at[1]} r="4" fill="#FF5000" stroke="#fff" stroke-width="1.8" />
              : <path d="M7 0 L-4 -6 L-1.5 0 L-4 6 Z" fill="#FF5000" stroke="#fff" stroke-width="1.8" paint-order="stroke" transform={`translate(${q.at[0]} ${q.at[1]}) rotate(${q.away.toFixed(0)})`} />}
          </g>
        ))}
      </svg>
      {stops.map((q, k) => (
        <button key={q.id} type="button" class="mini arriving" onClick={() => pick(k)} aria-label={q.name} style={{ left: at[k][0], top: at[k][1], ...see, animationDelay: `${(wait + k * 0.05).toFixed(2)}s`, transition: tr(`opacity .25s, visibility 0s ${shown ? 0 : 0.25}s`) }}>
          <Photo stop={q} /><b style={{ fontSize: (q.short || q.name).length > 12 ? 9.6 : 11.5 }}>{q.short || q.name}</b>
        </button>
      ))}
    </>
  );
}

/** An open place: its photos to swipe through, what Google visitors think of it, and where it is. */
export function BigTile({ stop, hidden, foot, w, x, tr }: { stop: Stop | null; hidden: boolean; foot: number; w: number; x: number; tr: Tr }) {
  const last = useRef<{ stop: Stop; x: number } | null>(null), reel = useRef<HTMLDivElement>(null), [n, setN] = useState(0);
  if (stop) last.current = { stop, x };
  const q = last.current?.stop;
  useEffect(() => { setN(0); if (reel.current) reel.current.scrollLeft = 0; }, [q?.id]);
  if (!q) return null;
  const on = !!stop && !hidden, px = Math.min(w - 40, Math.max(40, last.current!.x)), left = (w - 276) / 2, photos = q.photos?.length ? q.photos : [undefined];
  const map = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([q.local || q.name, q.address].filter(Boolean).join(' '))}`;
  const show = { opacity: on ? 1 : 0, visibility: on ? 'visible' : 'hidden' };
  return (
    <>
      <i aria-hidden="true" class="stem still" style={{ left: px, top: foot, ...show, transition: tr(on ? 'opacity .3s .6s' : 'opacity .15s, visibility 0s .15s') }} />
      <article aria-hidden={!on} aria-label={q.name} class="tile-big" style={{ left, bottom: `calc(100% - ${foot - 18}px)`, pointerEvents: on ? 'auto' : 'none', ...show, transform: on ? 'translateY(0px) scale(1)' : 'translateY(14px) scale(.94)', transition: tr(on ? `transform .6s .45s ${EASE}, opacity .3s .45s` : 'transform .2s, opacity .15s, visibility 0s .2s') }}>
        <div class="reel">
          <div class="reel-track" ref={reel} tabIndex={on && photos.length > 1 ? 0 : -1} role="group" aria-label={`${photos.length} photos of ${q.name}`} onScroll={(e) => { const t = e.currentTarget; setN(Math.round(t.scrollLeft / t.clientWidth)); }}>
            {photos.map((_, i) => <Photo key={i} stop={q} n={i} wanted={on && i <= n + 1} />)}
          </div>
          {photos[n]?.by && <span class="reel-by still">{photos[n]!.by}</span>}
          {photos.length > 1 && <span aria-hidden="true" class="dots still">{photos.map((_, i) => <i key={i} class={i === n ? 'is' : ''} />)}</span>}
        </div>
        <h3>{q.name}</h3>
        {q.local && <p class="local" lang="ja">{q.local}</p>}
        <Stars stop={q} />
        {q.address && <a class="where" href={map} target="_blank" rel="noopener" aria-label={`${q.address}. Open in Google Maps`}>{q.address}</a>}
      </article>
    </>
  );
}
