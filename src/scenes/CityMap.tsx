import { art } from '../art';
import { ART, mapAt, satAt, type City, type Fit, type Pin } from '../geo';
import { EASE } from '../motion';
import type { Reveal, State } from '../Reveal';
import { CityCard } from './CityCard';

interface Props {
  app: Reveal; s: State; tr: (v: string) => string; fit: Fit; city: City; index: number;
  tug: number | null; down: number; pulled: number; shot: number; falling: (e: number) => string;
}
const px = (x: number, y: number) => `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px)`;

/** One city: the satellite squares that lead down to it, its map by day and night, and the camera over it. */
export function CityMap({ app, s, tr, fit, city: c, index, tug, down, pulled, shot, falling }: Props) {
  const { step } = s, day = 5 + index * 3, here = step === day || step === day + 1, night = step > day;
  const seen = step >= day - 1 && step <= (index ? 10 : 7), lift = step === day - 1;
  // Tokyo waits behind the closed passport and Yokohama fades over it, so each is on the page a little before it shows.
  if (index ? step < day - 2 : step < day - 2 || step > day + 3) return null;

  const e = step >= day ? 1 : lift ? pulled : 0, dive = s.dive && step === day, held = tug !== null;
  const spots = night ? c.food : c.places, on = here && s.pick ? spots[s.pick - 1] : null, open = here && s.list, from = on && s.via ? spots[s.via - 1] : null;

  // The camera: the whole city, one place, or half way between two places.
  let z = 1, cx = 0, cy = open ? -52 : 0;
  const rise = open ? 150 : 0;
  const low = (y: number) => Math.min(0, open ? y : Math.max(ART.h - ART.h * z, y)), side = (x: number) => Math.min(0, Math.max(ART.w - ART.w * z, x));
  if (from && on) { z = 1.9; cx = side(195 - ((from.at[0] + on.at[0]) / 2) * z); cy = low(380 - rise - ((from.at[1] + on.at[1]) / 2) * z); }
  else if (on?.near) { z = on.near.px / c.px; cx = 195 - on.at[0] * z; cy = on.near.foot - rise - on.at[1] * z; }
  else if (on) { z = c.dish; cx = side(195 - on.at[0] * z); cy = low(400 - rise - on.at[1] * z); }
  const move = from ? 'transform .6s cubic-bezier(.3,0,.3,1)' : on?.near ? 'transform 1.35s cubic-bezier(.66,0,.2,1)' : `transform .95s ${EASE}`;

  const fall = e === 1 && !dive ? 'none' : mapAt(c.fall, e);
  const uiOn = here || step === 10;
  const ink = 'color .8s, background .8s, box-shadow .8s', glass = night ? 'rgba(36,40,64,.74)' : 'rgba(255,255,255,.78)';
  const hair = night ? 'rgba(255,255,255,.2)' : 'rgba(255,255,255,.9)', label = night ? '#FFFFFF' : '#1C1C1E';
  const nightFade = { opacity: night ? 1 : 0, transition: tr('opacity 1.1s ease-in-out') };

  return (
    <section aria-hidden={!here} inert={!here} aria-label={c.title} class="fill" style={{ overflow: 'hidden', opacity: seen ? 1 : 0, visibility: seen ? 'visible' : 'hidden', transition: tr(index && step < 8 ? `opacity .5s, visibility 0s ${seen ? 0 : 0.5}s` : 'none') }}>
      <div class="origin" style={{ width: ART.w, height: ART.h, transform: `${px(fit.x, open ? fit.yOpen : fit.y)} scale(${fit.m.toFixed(5)})`, transition: tr(`transform .95s ${EASE}`) }}>
        <div aria-hidden="true" class="fill still" style={{ opacity: step === day || index ? 1 : lift && down ? Math.min(1, down / 40) : 0, visibility: lift ? 'visible' : 'hidden', transition: tr(held ? 'none' : step === day ? 'opacity .25s, visibility 0s 2.8s' : lift ? 'opacity .3s .3s, visibility 0s' : 'none') }}>
          {(lift || dive) && c.fall.sats.map((g, k) => (
            <img key={g.img} src={art(g.img)} alt="" draggable={false} style={{ position: 'absolute', left: -g.box / 2, top: -g.box / 2, width: g.box, height: g.box, maxWidth: 'none', transform: satAt(c.fall, e, g), visibility: k || lift ? 'visible' : 'hidden', transition: tr(held ? 'none' : `${falling(e)}, visibility 0s ${k || lift ? 0 : 1.5}s`) }} />
          ))}
        </div>
        {(lift || dive) && <img src={art(c.day)} alt="" draggable={false} class="origin art still soft" style={{ transform: fall, opacity: step >= day || shot > 0.8 ? 1 : 0, visibility: lift ? 'visible' : 'hidden', transition: tr(held ? 'none' : `${falling(e)}, opacity ${dive ? '.75s 1.15s' : '.25s'}, visibility 0s ${lift ? 0 : 2.8}s`) }} />}

        <div class="origin art" style={{ background: night ? '#141B38' : '#EEE6D3', transform: fall, opacity: step >= day || shot > 0.9 ? 1 : 0, transition: tr(held ? 'none' : `${falling(e)}, opacity ${dive ? '.6s 1.85s' : '.3s'}, background .8s`) }}>
          <div class="origin art" style={{ transform: `${px(cx, cy)} scale(${z.toFixed(5)})`, transition: tr(move) }}>
            <img src={art(c.day)} alt={c.alt} draggable={false} class="origin art" />
            {step >= day && <img src={art(c.night)} alt="" draggable={false} class="origin art" style={nightFade} />}
            <div class="fill still dusk" style={{ opacity: s.dusk && here ? 0.62 : 0, transition: tr(s.dusk ? 'opacity .5s ease-out' : 'opacity .8s ease-in') }} />
            {(on || open) && <button type="button" class="fill zoom-out" onClick={app.zoomOut} aria-label={on ? 'Zoom back out' : 'Close the list'} />}
            {[...c.places.map((q, k) => ({ q, k, food: false })), ...c.food.map((q, k) => ({ q, k, food: true }))].map(({ q, k, food }) => (
              <Tile key={q.id} q={q} food={food} shown={food === night && step >= day} on={on} from={from} z={z} order={k} dive={dive} touched={s.touched} crop={-fit.x / fit.m} tr={tr} pick={() => app.fly(on === q ? null : k + 1)} />
            ))}
          </div>
        </div>
        {step >= day && c.places.map((q) => {
          const zq = q.near!.px / c.px, show = on === q && !from;
          return <img key={q.id} src={art(`z_${q.id}`)} alt={show ? `${q.name} and the streets around it` : ''} draggable={false} class="origin art still" style={{
            transform: `${px(cx + z * (q.at[0] - 195 / zq), cy + z * (q.at[1] - q.near!.foot / zq))} scale(${(z / zq).toFixed(5)})`,
            opacity: show ? 1 : 0, visibility: show ? 'visible' : 'hidden', transition: tr(move + (show ? ', opacity .4s .68s, visibility 0s' : ', opacity .22s, visibility 0s .22s')),
          }} />;
        })}
      </div>

      <div class="fill still" style={{ opacity: uiOn ? 1 : 0, transition: tr(here ? `opacity .5s ${dive ? 1.75 : 0}s` : 'opacity .2s') }}>
        <div class="veil veil-day" style={{ top: -fit.lift }} />
        <div class="veil veil-night" style={{ top: -fit.lift, ...nightFade }} />
        <div class="city-head" style={{ top: 62 - fit.lift, color: label, transition: tr(ink) }}>
          <h2>{c.title}</h2>
          <p>{night ? 'Where to eat' : 'Places to go'}</p>
        </div>
        <div role="img" aria-label={`Compass. North is turned ${Math.abs(c.turn)} degrees to the ${c.turn < 0 ? 'left' : 'right'}.`} class="compass" style={{ top: 66 - fit.lift, background: glass, boxShadow: `0 1px 6px rgba(20,24,44,.14), inset 0 0 0 .5px ${hair}`, transition: tr(ink) }}>
          <svg aria-hidden="true" width="38" height="38" viewBox="0 0 38 38" style={{ transform: `rotate(${c.turn}deg)` }}><path d="M19 5.5 L22.3 12.5 H15.7 Z" fill="#E5432F" /><text x="19" y="26" text-anchor="middle" font-size="13" font-weight="500" fill={label}>N</text></svg>
        </div>
        <CityCard app={app} tr={tr} spots={spots} on={on} open={open} here={here} night={night} day={day} label={label} hair={hair} ink={ink} />
      </div>
    </section>
  );
}

interface TileProps { q: Pin; food: boolean; shown: boolean; on: Pin | null; from: Pin | null; z: number; order: number; dive: boolean; touched: boolean; crop: number; tr: (v: string) => string; pick: () => void }
/** A place or a dish standing on the map, with its handwritten name. */
function Tile({ q, food, shown, on, from, z, order, dive, touched, crop, tr, pick }: TileProps) {
  const mine = on === q, seen = shown && (!on || (mine && food && !from)), delay = (0.12 + order * 0.07 + (food ? 0.45 : dive ? 2 : 0.2)).toFixed(2);
  // A tall phone trims the sides of the map: names at the very edge move in by as much.
  const tag = (q.tag ?? 0) + (q.at[0] < 60 ? crop : q.at[0] > 330 ? -crop : 0);
  const settle = on || touched
    ? `transform .95s ${EASE}, opacity ${seen ? '.3s .4s' : '.15s'}`
    : `transform .7s ${delay}s cubic-bezier(.3,1.35,.5,1), opacity .35s ${delay}s`;
  return (
    <div class="tile" style={{ zIndex: mine ? 99 : Math.round(q.at[1] / 10), visibility: seen ? 'visible' : 'hidden', transition: tr(`visibility 0s ${seen ? 0 : 0.35}s`) }}>
      <button type="button" onClick={pick} aria-label={q.name} aria-pressed={mine} style={{
        left: q.at[0] - 44, top: q.at[1] - 80, opacity: seen ? 1 : 0,
        transform: shown ? `translateY(0px) scale(${mine && food ? (1.5 / z).toFixed(3) : 1})` : 'translateY(14px) scale(.72)',
        transition: tr(shown ? settle : 'transform .35s ease-in, opacity .3s'),
      }}>
        <span class="tile-hit" />
        <img src={art(q.id)} alt="" draggable={false} />
        <span class="tile-name" style={{ opacity: on ? 0 : 1, transform: `translateX(${tag.toFixed(1)}px)`, transition: tr(`opacity .2s${on ? '' : ' .4s'}`) }}>
          <span style={{ background: food ? 'rgba(30,34,58,.88)' : 'rgba(255,255,255,.93)', color: food ? '#FFF3DC' : '#2E2820' }}>{q.name}</span>
        </span>
      </button>
    </div>
  );
}
