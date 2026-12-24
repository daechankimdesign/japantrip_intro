import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { art, decode } from '../art';
import { EARLY, FAR, HAZE, journey, MIRROR, NEAR, veil, type At } from '../far';
import { ART, cutOff, camera, CARD, drift, frame, labels, layers, LIST, mapAt, MARK, nameShift, OVER_JAPAN, overview, REST, rest, rise, satAt, sight, stay, tie, zoomOf, type Cam, type City, type Fit, type Pin, type Stop } from '../geo';
import { DIVE, EASE, FAINT, FALLING, isCalm, NIGHTFALL, PANNING, PULL } from '../motion';
import { usePan } from '../pan';
import { NIGHT } from '../night';
import type { Reveal, State } from '../Reveal';
import { CityCard } from './CityCard';
import { Dot, Stem } from './Connector';
import { MiniTiles, Reel } from './Places';

interface Props { app: Reveal; s: State; tr: (v: string) => string; fit: Fit; city: City; days: string[]; index: number }

/** The step on which the camera falls into the city, behind the passport: when it is taken out, and when it comes back for its second stamp. */
const diveStep = (index: number) => (index ? 7 : 3);

/** The photo that stands over the dot of an open place, the line down to the dot, and where the title ends. Screen px. */
const SHOT = { w: 244, h: 186, line: 24 }, TITLE = 140;
/** Between a landmark, or the dot under a photo, and the card. */
const AIR = 8;
/** How far a dot reaches below its middle. Screen px. */
const DOT = 8;

/** One city: the satellite squares that lead down to it, its map by day and night, and the camera over it. */
export function CityMap(p: Props) {
  // On the page before it is needed, high above the ground, so that there is something to fall from. Tokyo is laid out
  // while the ticket waits to be torn, not when the crossing starts.
  const early = !p.index && p.s.step === 1 && p.s.look === 3;
  return (p.s.step < diveStep(p.index) - 1 && !early) || (!p.index && p.s.step > 8) ? null : <Ground {...p} />;
}

function Ground({ app, s, tr, fit, city: c, days, index }: Props) {
  const { step } = s, day = 5 + index * 3, start = diveStep(index), here = step === day || step === day + 1, night = step > day;
  const seen = step >= start && step <= (index ? 10 : 7), high = step < start,
    // The next scene lies over all of it now. A hidden picture gives its memory back.
    covered = step === (index ? 10 : 7), dive = s.dive && step >= start && step <= day;
  const view = night ? 'food' : s.tab, spots: (Pin | Stop)[] = c[view], on = here && s.pick ? spots[s.pick - 1] : null;
  const mark = view === 'landmarks' ? (on as Pin | null) : null, stop = view === 'landmarks' ? null : (on as Stop | null);
  const leads = useRef<SVGSVGElement>(null), marks = useRef<HTMLDivElement>(null), ground = useRef<HTMLDivElement>(null), out = useRef<HTMLDivElement>(null), haze = useRef<HTMLDivElement>(null), past = useRef<HTMLDivElement>(null), trip = useTrip(!!stop?.far, { marks, ground, out, haze, past });
  // "About 35 min by express from Shibuya"
  const ride = stop?.far && trip.far && trip.live ? /(\d+) min by .*?from ([^.,]+)/.exec(stop.station ?? '') : null;
  // Half way between two places the camera steps back a little, unless one of them is the far one.
  const from = on && s.via && !trip.far && !trip.live ? spots[s.via - 1] : null, spot = stop && (trip.far ? stop.real : stop.at);

  // The photo and its dot stand together in the middle of the map that shows, between the title and the card.
  const head = TITLE - fit.lift, dotY = Math.min(fit.h - CARD - 26, (head + fit.h - CARD + SHOT.h + SHOT.line) / 2);
  // The camera: the whole city, one place, or half way between two places. None of them reaches past the edge of the map,
  // and neither does any moment on the way from one to another, because map and drag always travel together.
  // As the card grows the camera moves too, so that what she is looking at stays in the middle of what is left of the map.
  const [card, setCard] = useState({ short: LIST, room: LIST }), up = (mid: number) => (here ? rise(fit, mid, card.short, card.room) : 0);
  // What must stay in sight, from top to bottom in map px over the small card: the landmark itself, or the photo and its dot.
  const y = (dotY - fit.y) / fit.m, whole = mark?.near ?? (stop && { top: y - (SHOT.h + SHOT.line) / fit.m, bottom: y + DOT / fit.m });
  // It stays whole: under the title, and above the card however tall that is.
  const lifted = ({ top, bottom }: { top: number; bottom: number }) => {
    const floor = (fit.h - CARD - (card.room - LIST) - AIR - fit.y) / fit.m, roof = (head - fit.y) / fit.m;
    return Math.min(top - roof, Math.max(bottom - floor, up((top + bottom) / 2)));
  };
  const most = whole ? Math.min(fit.h - 292, fit.h - CARD + LIST - head - AIR - (whole.bottom - whole.top) * fit.m) : fit.h - 292;
  const base = rest(fit, c.focus, c.north);
  // Places and restaurants lie elsewhere than the landmarks, so each set has a camera of its own.
  const cams = useMemo(() => {
    const over = (stops: Stop[]) => { const near = stops.filter((q) => !q.away); return stops.length ? frame(fit, (near.length ? near : stops).map((q) => q.at), c.north) : base; };
    return { landmarks: overview(fit, c.focus, c.north), places: over(c.places), food: over(c.food) };
  }, [c, fit.w, fit.h, fit.lift]);
  // The fall from orbit ends on `base`. From there the camera settles on the set she looks at.
  const cam = step >= day && !dive ? cams[view] : base;
  let { z, x: cx, y: cy } = cam;
  const low = (y: number) => Math.min(c.north * z, Math.max(ART.h - ART.h * z, y)), side = (x: number) => Math.min(0, Math.max(ART.w - ART.w * z, x));
  if (from && on) { z = 1.9; cx = side(195 - ((from.at[0] + on.at[0]) / 2) * z); cy = low(380 - up(380) - ((from.at[1] + on.at[1]) / 2) * z); }
  else if (mark?.near) { z = zoomOf(c, mark); cx = side(195 - mark.at[0] * z); cy = low(mark.near.foot - lifted(mark.near) - mark.at[1] * z); }
  else if (spot && whole && trip.far) { z = NEAR; cx = 195 - spot[0] * z; cy = y - lifted(whole) - spot[1] * z; }
  else if (spot && whole) { z = c.dish; cx = side(195 - spot[0] * z); cy = low(y - lifted(whole) - spot[1] * z); }
  else if (here) cy = Math.max(cam.y + cam.min[1] + 8, cam.y - up((fit.h * 0.42 - fit.y) / fit.m));
  // Where the dot really comes to lie. Near the edge of the map that is not the middle, and on a very short screen the photo gets smaller.
  const dot = spot && !from ? [fit.x + (cx + spot[0] * z) * fit.m, fit.y + (cy + spot[1] * z) * fit.m] : null;
  const fits = dot ? Math.min(1, (dot[1] - head) / (SHOT.h + SHOT.line)) : 0, half = (SHOT.w * fits) / 2 + 12;
  // A new place takes the camera its own time. When only the card changes size, the map keeps step with it.
  const shot = `${step} ${view} ${s.pick} ${s.via}`, aim = useRef({ shot, since: 0, card, along: false });
  if (aim.current.shot !== shot) aim.current = { shot, since: performance.now(), card, along: false };
  else if (aim.current.card !== card) Object.assign(aim.current, { card, along: performance.now() - aim.current.since > 150 });
  const move = trip.live ? 'none' : aim.current.along ? `transform .45s ${EASE}` : from ? 'transform .6s .1s cubic-bezier(.3,0,.3,1)' : mark ? 'transform 1.35s cubic-bezier(.66,0,.2,1)' : `transform .95s .1s ${EASE}`;
  // What the camera has already moved up is no longer there to drag.
  const risen = on ? 0 : cam.y - cy, moved = useRef(new Set<() => void>()).current;
  const pan = usePan(here && !on && !trip.live, view, { min: [cam.min[0], cam.min[1] + risen], max: [cam.max[0], cam.max[1] + risen] }, fit.k * fit.m, tr(move), moved);
  trip.fly({ x: cx, y: cy, z }, base);
  // What waits at a place comes up as the camera arrives.
  const opened = `${stop?.id} ${trip.far}`, arrival = useRef({ opened: '', late: 0 });
  if (arrival.current.opened !== opened) arrival.current = { opened, late: trip.live ? Math.max(0, trip.time - EARLY) : 0 };
  const { late } = arrival.current;
  useEffect(() => { if (here && view === 'places' && c.places.some((q) => q.far)) decode('snoopy_map'); }, [here, view]);
  // Once nothing moves on the scene before, the map is drawn, too faint to see. So the fall can begin at once.
  const [primed, prime] = useState(false), last = step === start - 1 && (index > 0 || s.arrived);
  useEffect(() => {
    if (!last) return prime(false);
    const t = window.setTimeout(() => prime(true), index ? 2300 : 1300);
    return () => clearTimeout(t);
  }, [last]);
  // And so is the night, while she looks at the places, but not while she moves the map or the list.
  const [dusk, setDusk] = useState(false), eve = here && !night && view === 'places';
  useEffect(() => {
    if (!eve) return setDusk(false);
    if (dusk) return;
    let t = 0;
    const wait = () => { clearTimeout(t); t = window.setTimeout(() => setDusk(true), 1500); }, off = new AbortController(), how = { signal: off.signal, capture: true, passive: true };
    for (const what of ['pointerdown', 'pointermove', 'touchmove', 'scroll'] as const) addEventListener(what, wait, how);
    moved.add(wait);
    wait();
    return () => { clearTimeout(t); off.abort(); moved.delete(wait); };
  }, [eve, dusk]);
  // The tiles are laid out ahead of time, unseen, once she looks at the city and nothing moves.
  const [laid, lay] = useState(0);
  useEffect(() => { if (!here || laid > 1) return; const t = window.setTimeout(() => lay(laid + 1), laid ? 250 : 1900); return () => clearTimeout(t); }, [here, laid]);
  const waiting = here && view === 'landmarks' && !on;
  useWaiting(marks, leads, cams.landmarks, c.landmarks, fit, card.room - LIST, waiting, `${shot} ${card.room} ${trip.live}`, moved);

  // Two moves on top of each other, both from orbit to street: the ground itself, and the camera over it.
  const falling = dive ? FALLING : 'transform 0s', over = high ? (index ? camera(0, 0, 1) : OVER_JAPAN) : camera(base.x, base.y, REST);
  // Over Japan the view goes up with the passport after the landing. The fall starts from wherever that has got to.
  const panned = !index && step === 2 && s.arrived, panning = panned ? PANNING : dive ? FALLING.replace('transform', 'translate') : 'translate 0s';
  // Once down, the map lies still. (Easing from the end of the fall to "none" would unwind the whole fall in a swirl.)
  const fall = high || dive ? mapAt(c.fall, high ? 0 : 1) : 'none';
  const uiOn = here || step === 10, wait = s.shown ? PULL * s.pace * 0.6 : 0;
  const hue = NIGHT[c.key], turn = s.turning ? `${NIGHTFALL}s ease-in-out` : '.8s', ink = `color ${turn}, background ${turn}, box-shadow ${turn}`, glass = night ? hue.glass : 'rgba(255,255,255,.78)';
  const hair = night ? hue.hair : 'rgba(255,255,255,.9)', label = night ? hue.text : '#1C1C1E';
  const nightFade = { opacity: night ? 1 : 0, transition: tr(`opacity ${NIGHTFALL}s ease-in-out`) };
  // Only during the fade both maps are there. Afterwards the one that does not show is hidden, and gives its memory back.
  const only = (on: boolean) => ({ visibility: on ? 'inherit' : 'hidden', fade: `visibility 0s ${on ? 0 : NIGHTFALL}s` } as const), byDay = only(!night), byNight = only(night);

  // More map to the north. It lies a little over the top of the map, where the two are the same, so no gap can show.
  const strip = (name: string, style = {}) => c.north > 0 && <img src={art(`${name}_north`)} alt="" draggable={false} class="origin" style={{ top: -c.north, width: ART.w, height: c.north + 36, ...style }} />;

  return (
    <section aria-hidden={!here} inert={!here} aria-label={c.title} class="fill" style={{ '--glow': hue.glow, '--late': `${late.toFixed(2)}s`, overflow: 'hidden', opacity: seen || primed ? 1 : 0, visibility: (seen && !covered) || primed ? 'visible' : 'hidden', transition: tr(index && step < 8 ? `opacity .6s, visibility 0s ${seen ? 0 : 0.6}s` : covered ? 'visibility 0s .8s' : 'none') }}>
      <div class="origin" style={{ width: ART.w, height: ART.h, transform: `translate(${fit.x.toFixed(2)}px, ${fit.y.toFixed(2)}px) scale(${fit.m.toFixed(5)})` }}>
        <div class="origin art pan" {...pan}>
          <div class="origin art" style={{ transform: over, translate: !index && step <= 2 ? drift(fit, panned) : '0px 0px', transition: tr(`${falling}, ${panning}`) }}>
            {(high || dive) && (
              <div aria-hidden="true" class="fill still" style={{ opacity: primed ? FAINT : index || !high ? 1 : 0, visibility: high ? 'inherit' : 'hidden', transition: tr(`opacity .3s, visibility 0s ${dive ? DIVE.fall - 0.03 : 0}s`) }}>
                {c.fall.sats.map((g) => (
                  <img key={g.img} src={art(g.img)} alt="" draggable={false} style={{ position: 'absolute', left: -g.box / 2, top: -g.box / 2, width: g.box, height: g.box, maxWidth: 'none', visibility: primed && (!index || g.half > 50) ? 'hidden' : 'inherit', transform: satAt(c.fall, high ? 0 : 1, g), transition: tr(falling) }} />
                ))}
                <img src={art(c.day)} alt="" draggable={false} class="origin art soft" style={{ transform: fall, opacity: high ? 0 : 1, transition: tr(`${falling}, opacity ${DIVE.softFor}s ${DIVE.soft}s ease-in-out`) }} />
              </div>
            )}

            {/* The whole map. It shows only once it is large enough to fill the screen. */}
            <div class="origin art" style={{ transform: fall, opacity: high ? (primed ? FAINT : 0) : 1, transition: tr(`${falling}, opacity ${dive ? `${(DIVE.fall - DIVE.crisp).toFixed(2)}s ${DIVE.crisp}s ease-in-out` : '0s'}`) }}>
              <div ref={ground} class="origin art" style={{ transform: camera((cx - base.x) / REST, (cy - base.y) / REST, z / REST), transition: tr(move) }}>
                <img src={art(c.day)} alt={c.alt} draggable={false} class="origin art sharp" style={{ visibility: byDay.visibility, transition: tr(byDay.fade) }} />
                {strip(c.day, { visibility: byDay.visibility, transition: tr(byDay.fade) })}
                {step >= day && <div class="origin art still sharp" style={{ opacity: night ? 1 : dusk ? FAINT : 0, visibility: dusk ? 'inherit' : byNight.visibility, transition: tr(dusk && !night ? 'none' : `opacity ${NIGHTFALL}s ease-in-out, ${byNight.fade}`) }}><img src={art(c.night)} alt="" draggable={false} class="origin art" />{strip(c.night)}</div>}
                {step === day && c.places.some((q) => q.far) && <div aria-hidden="true" class="origin still" style={{ visibility: trip.live ? 'visible' : 'hidden' }}><Mirrored src={art(c.day)} map={MIRROR.city} /></div>}
                {step === day && c.places.some((q) => q.far) && (
                  <div ref={out} aria-hidden="true" class="origin still" style={{ left: FAR.at[0], top: FAR.at[1], transform: `scale(${FAR.scale})`, visibility: trip.far || trip.live ? 'visible' : 'hidden', opacity: trip.far ? 1 : 0 }}>
                    <img src={art('snoopy_map')} alt="" draggable={false} class="origin sharp" style={{ left: FAR.map.x, top: FAR.map.y, width: FAR.map.w, height: FAR.map.h, maxWidth: 'none' }} />
                    <div class="origin" style={{ visibility: trip.live ? 'visible' : 'hidden' }}><Mirrored src={art('snoopy_map')} map={MIRROR.far} /></div>
                  </div>
                )}
                {stop && spot && <Stem key={`${stop.id} ${trip.far}`} at={spot} line={SHOT.line + 14} bare={fits < 0.4} scale={1 / z} />}
                {on && <button type="button" class="fill zoom-out" style={trip.far ? { inset: 'auto', left: FAR.at[0] - 60, top: FAR.at[1] - 120, width: 120, height: 240 } : { top: -c.north, height: ART.h + c.north }} onClick={app.zoomOut} aria-label="Zoom back out" />}
                {step >= day && step <= day + 1 && (['places', 'food'] as const).map((v) => (
                  <MiniTiles key={v} dark={v === 'food' ? hue.tile : undefined} stops={c[v]} shown={here && view === v && !on && !trip.busy} current={here && view === v} mounted={laid > (v === 'food' ? 1 : 0) || (v === 'food' ? night : !night && s.tab === 'places')} wait={v === 'food' ? 0.5 : 0.4} fit={fit} cam={cams[v]} taller={card.room - LIST} moved={moved} tr={tr} pick={(k) => app.fly(k + 1)} />
                ))}
              </div>
            </div>
          </div>
          {step >= day && c.landmarks.map((q) => {
            const zq = zoomOf(c, q), show = mark === q && !from;
            return <img key={q.id} src={art(`z_${q.id}`)} alt={show ? `${q.name} and the streets around it` : ''} draggable={false} class={`origin art still sharp iris${show ? ' is' : ''}`} style={{
              '--foot': `${q.near!.foot}px`,
              transform: camera(cx + z * (q.at[0] - 195 / zq), cy + z * (q.at[1] - q.near!.foot / zq), z / zq),
              animation: tr(show ? 'iris 1.45s both' : s.touched ? 'iris-out .36s both' : 'none'),
              opacity: show ? 1 : 0, visibility: show ? 'visible' : 'hidden', transition: tr(move + (show ? ', opacity .15s, visibility 0s' : ', opacity .2s .16s, visibility 0s .4s')),
            }} />;
          })}
          {/* The landmarks stand over everything, so the close-up opens up behind them. They go only when it is all there. */}
          <div ref={marks} class="origin art still" style={{ transform: camera(cx, cy, z), transition: tr(move) }}>
            {step >= day - 1 && (
              <svg ref={leads} aria-hidden="true" class="leads still" width="390" height="844" viewBox="0 0 390 844" style={{ opacity: waiting ? 1 : 0, transition: tr(waiting ? `opacity .4s ${(s.touched ? 0.6 : wait + 0.75).toFixed(2)}s` : 'opacity .15s') }}>
                {['lead-ring', 'lead-core'].map((of) => <g key={of}>{c.landmarks.map((q) => <path key={q.id} class={`${of} off`} />)}</g>)}
                <g>{c.landmarks.map((q) => <g key={q.id} class="off"><Dot /></g>)}</g>
              </svg>
            )}
            {step >= day - 1 && c.landmarks.map((q, k) => (
              <Tile key={q.id} q={q} shown={view === 'landmarks' && step >= day} close={!!mark && !from} pressed={mark === q} z={z} move={move} order={k} wait={0.2 + wait} touched={s.touched} tag={nameShift(fit, cams.landmarks, q)} tr={tr} pick={() => app.fly(on === q ? null : k + 1)} />
            ))}
          </div>
        </div>
        {step === day && c.places.some((q) => q.far) && (
          <div ref={past} aria-hidden="true" class="origin art still past" style={{ visibility: trip.live ? 'visible' : 'hidden' }}><img src={art(c.day)} alt="" draggable={false} class="origin art" /><Mirrored src={art(c.day)} map={MIRROR.city} /></div>
        )}
      </div>

      {/* The change of maps happens in a haze, and meanwhile a note says how she gets there. */}
      {step === day && c.places.some((q) => q.far) && <div ref={haze} aria-hidden="true" class="fill still haze" style={{ visibility: trip.live ? 'visible' : 'hidden' }} />}
      {ride && (
        <div role="status" class="ride still" style={{ top: (head + fit.h - CARD) / 2, animationDuration: `${(trip.time * 0.86).toFixed(2)}s` }}>
          <svg aria-hidden="true" width="30" height="30" viewBox="0 0 30 30"><path d="M9 4.5 H21 A3.5 3.5 0 0 1 24.5 8 V18 A3.5 3.5 0 0 1 21 21.5 H9 A3.5 3.5 0 0 1 5.5 18 V8 A3.5 3.5 0 0 1 9 4.5 Z M5.5 13.5 H24.5 M15 4.5 V13.5 M10.5 21.5 L7.5 26 M19.5 21.5 L22.5 26" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" /><circle cx="10.2" cy="17.5" r="1.3" fill="currentColor" /><circle cx="19.8" cy="17.5" r="1.3" fill="currentColor" /></svg>
          <span><b>{ride[1]}-minute train ride</b><small>From {ride[2]}</small></span>
        </div>
      )}

      <div class="fill still" style={{ opacity: uiOn ? 1 : step === day - 1 ? FAINT : 0, transition: tr(here ? `opacity .45s ${wait.toFixed(2)}s` : 'opacity .2s') }}>
        {dot && stop && (
          <div class="shot" key={`${stop.id} ${trip.far}`} style={{ width: SHOT.w, height: SHOT.h + SHOT.line, opacity: fits < 0.4 ? 0 : 1, visibility: fits < 0.4 ? 'hidden' : 'visible', transform: `translate(${(dot[0] - SHOT.w / 2).toFixed(1)}px, ${(dot[1] - SHOT.h - SHOT.line).toFixed(1)}px) scale(${Math.max(0.2, fits).toFixed(4)})`, transition: tr(`transform .45s ${EASE}, opacity .25s, visibility .25s`) }}>
            <div class="arriving" style={{ animationDelay: `${(0.6 + late).toFixed(2)}s` }}>
              {/* Beside the dot rather than over it when the dot is near the side of the screen */}
              <div class={`shot-frame${night ? ' by-night' : ''}`} style={{ '--tile': hue.tile, height: SHOT.h, transform: `translateX(${((Math.min(fit.w - half, Math.max(half, dot[0])) - dot[0]) / fits).toFixed(1)}px)` }}><Reel stop={stop} on={here} /></div>
            </div>
          </div>
        )}
        <div class="veil veil-day" style={{ top: -fit.lift, ...nightFade, opacity: night ? 0 : 1 }} />
        <div class="veil veil-night" style={{ '--night': hue.veil, top: -fit.lift, ...nightFade }} />
        <div class="city-head" style={{ top: 62 - fit.lift, color: label, transition: tr(ink) }}>
          <h2>{c.title}</h2>
        </div>
        <div role="img" aria-label={`Compass. North is turned ${Math.abs(c.turn)} degrees to the ${c.turn < 0 ? 'left' : 'right'}.`} class="compass" style={{ top: 66 - fit.lift, background: glass, boxShadow: `0 1px 6px rgba(20,24,44,.14), inset 0 0 0 .5px ${hair}`, transition: tr(ink) }}>
          <svg aria-hidden="true" width="38" height="38" viewBox="0 0 38 38" style={{ transform: `rotate(${c.turn}deg)` }}><path d="M19 5.5 L22.3 12.5 H15.7 Z" fill="#E5432F" /><text x="19" y="26" text-anchor="middle" font-size="15" font-weight="600" fill={label}>N</text></svg>
        </div>
        <CityCard app={app} tr={tr} view={view} spots={spots} days={days} on={on} here={here} tall={Math.min(346, fit.h - 370)} most={most} night={night} hue={hue} label={label} hair={hair} ink={ink} turn={turn} sized={(short, room) => setCard((was) => (was.short === short && was.room === room ? was : { short, room }))} />
      </div>
    </section>
  );
}

type Layers = Record<'marks' | 'ground' | 'out' | 'haze' | 'past', { current: HTMLDivElement | null }>;
/** A map going on past its edges, as in a mirror. */
function Mirrored({ src, map: { x, y, w, h, trim, east, south, rows } }: { src?: string; map: (typeof MIRROR)['city' | 'far'] }) {
  const flip = (across: boolean, down: number) => {
    const ax = east ? x + w - trim : x + trim, ay = south ? y + h - trim : y + trim;
    return { left: x, top: y, width: w, height: h, maxWidth: 'none', clipPath: `inset(${trim}px)`, transformOrigin: `${ax - x}px ${ay - y}px`, transform: `translateY(${down === 2 ? (south ? 2 : -2) * (h - 2 * trim) : 0}px) scale(${across ? -1 : 1}, ${down === 1 ? -1 : 1})` };
  };
  return <>{Array.from({ length: rows + 1 }, (_, d) => [false, true].map((a) => (a || d > 0) && <img key={`${a}${d}`} src={src} alt="" draggable={false} class="origin" style={flip(a, d)} />))}</>;
}
/** The trip to the far place and back, with a change of maps in the haze, which no CSS transition can make. It starts from
    wherever the camera is, also half way through another trip. `live`: on its way. `busy`: not nearly there yet. */
function useTrip(wants: boolean, at: Layers) {
  const me = useRef({ far: false, live: false, busy: false, time: 0, from: null as At | null, to: '', way: null as ReturnType<typeof journey> | null, thick: 0, gone: { opacity: '0', transform: 'none' }, fresh: false, moves: [] as Animation[], timers: [] as number[] }).current, [, again] = useState(0);
  // Until its pictures are in, the place stands at the edge of the city map.
  const far = wants && !!art('snoopy_map');
  if (far !== me.far) {
    const el = at.marks.current, pan = el?.closest('.pan');
    me.far = far;
    me.live = me.busy = me.fresh = !!pan && !isCalm();
    if (el && pan) {
      const a = new DOMMatrix(getComputedStyle(el).transform), b = new DOMMatrix(getComputedStyle(pan).transform);
      me.thick = me.live && at.haze.current ? Number(getComputedStyle(at.haze.current).opacity) : 0;
      // Turned back on the way, what rushes past fades out where it is.
      if (at.past.current) { const { opacity, transform } = getComputedStyle(at.past.current); me.gone = { opacity: me.live ? opacity : '0', transform }; }
      me.from = { x: a.e + b.e, y: a.f + b.f, z: a.a };
    }
  }
  useEffect(() => () => { me.timers.forEach(clearTimeout); me.moves.forEach((a) => a.cancel()); }, []);
  /** Where it goes. That may still change a little on the way, when the card takes its size. */
  const fly = (to: At, base: Cam) => {
    const goal = `${to.x} ${to.y} ${to.z}`, turned = me.live && (me.fresh || goal !== me.to);
    if (turned) {
      const way = journey(me.from!, to);
      Object.assign(me, { way, to: goal, time: way.time });
    }
    useLayoutEffect(() => {
      if (!turned) return;
      const { path, when, cut } = me.way!, each = (of: (c: At) => Keyframe) => path.map((c, i) => ({ ...of(c), offset: when[i] }));
      const all: [HTMLDivElement | null, Keyframe[]][] = [
        [at.marks.current, each((c) => ({ transform: camera(c.x, c.y, c.z) }))],
        [at.ground.current, each((c) => ({ transform: camera((c.x - base.x) / REST, (c.y - base.y) / REST, c.z / REST) }))],
        [at.out.current, each((c) => ({ opacity: veil(c.z) }))],
        [at.haze.current, [{ opacity: me.thick, easing: 'ease-out' }, ...(cut ? [{ opacity: 1, offset: HAZE.full }, { opacity: 1, offset: HAZE.clear, easing: 'ease-in-out' }] : []), { opacity: 0 }]],
        // The city once more, over the change of maps.
        [at.past.current, cut ? me.way!.over.map(({ at: c, seen }, i) => ({ transform: camera(c.x, c.y, c.z), opacity: seen, offset: when[i] })) : [me.gone, { ...me.gone, opacity: 0 }]],
      ], frames = all.filter(([el]) => el);
      if (!me.fresh) { me.moves.forEach((a, i) => (a.effect as KeyframeEffect).setKeyframes(frames[i][1])); return; }
      me.fresh = false;
      me.moves.forEach((a) => a.cancel());
      me.timers.forEach(clearTimeout);
      me.moves = frames.flatMap(([el, path]) => (el ? [el.animate(path, { duration: me.time * 1000 })] : []));
      const mine = me.moves;
      me.timers = [window.setTimeout(() => { me.busy = false; again((n) => n + 1); }, Math.max(0, me.time - 0.7) * 1000)];
      // It ends when the move has really ended, so that nothing jumps on a slow phone.
      Promise.all(mine.map((a) => a.finished)).then(() => { if (me.moves === mine) { me.live = me.busy = false; again((n) => n + 1); } }, () => {});
    });
  };
  return Object.assign(me, { fly });
}

/** Keeps the landmarks on the screen, like the photos: one whose place is behind the title, or past an edge, waits there, with a
    line to its place, or to an arrow towards it. Once its place is back it stands on it again, and they move together. */
function useWaiting(layer: { current: HTMLDivElement | null }, leads: { current: SVGSVGElement | null }, cam: Cam, pins: Pin[], fit: Fit, taller: number, live: boolean, shot: string, moved: Set<() => void>) {
  const place = useRef(() => {}), run = useRef({ until: 0, frame: 0, last: 0, busy: false, off: [] as [number, number][], at: [] as [number, number][] }), names = useMemo(() => labels(fit, cam, pins), [cam, pins]);
  place.current = () => {
    const me = run.current, el = layer.current, still = el?.closest('.pan')?.parentElement;
    if (!el || !still) return;
    const a = el.getBoundingClientRect(), b = still.getBoundingClientRect(), k = b.width / ART.w, z = a.width / b.width, x = (a.left - b.left) / k, y = (a.top - b.top) / k;
    const [l, t, r, low] = sight(fit), box: [number, number, number, number] = [l, t, r, Math.max(low - taller / fit.m, Math.min(low, t + 2 * (MARK.up + MARK.down) + 30))];
    const real = pins.map((q): [number, number] => [x + q.at[0] * z, y + q.at[1] * z]);
    // Only on the whole map. When she opens one, each goes back to its own place on the way.
    const at = live ? stay(real, names, box, me.at) : real, now = performance.now(), step = isCalm() ? 1 : 1 - Math.exp(-8 * Math.min(0.05, (now - me.last) / 1000));
    me.last = now; me.busy = false; me.at = live ? at : [];
    const gone = cutOff(real, box), over = layers(at, gone);
    pins.forEach((_, i) => {
      const tile = el.querySelectorAll<HTMLElement>(':scope > .tile')[i];
      if (!tile) return;
      // On its place it moves with the map. How far it stands off changes softly.
      const own: [number, number] = [at[i][0] - real[i][0], at[i][1] - real[i][1]], was = me.off[i] ?? own, off: [number, number] = [was[0] + (own[0] - was[0]) * step, was[1] + (own[1] - was[1]) * step];
      if (Math.hypot(own[0] - off[0], own[1] - off[1]) > 0.2) me.busy = true; else { off[0] = own[0]; off[1] = own[1]; }
      me.off[i] = off;
      const p: [number, number] = [real[i][0] + off[0], real[i][1] + off[1]], dx = p[0] - real[i][0], dy = p[1] - real[i][1];
      tile.style.translate = dx || dy ? `${(dx / z).toFixed(2)}px ${(dy / z).toFixed(2)}px` : '';
      tile.style.zIndex = String(over[i]);
      // One that is cut off shows the way itself, without its name.
      const cut = live && gone[i];
      tile.classList.toggle('cut', cut);
      const end = cut ? null : tie(p, real[i], names[i], box), parts = [...(leads.current?.children ?? [])].map((g) => g.children[i]), [ring, core, dots] = parts;
      if (!dots) return;
      parts.forEach((part) => part.classList.toggle('off', !end));
      if (!end) return;
      const back = (v: [number, number]) => `${((v[0] - x) / z).toFixed(2)} ${((v[1] - y) / z).toFixed(2)}`;
      for (const path of [ring, core]) path.setAttribute('d', `M${back(end.from)} L${back(end.at)}`);
      dots.setAttribute('transform', `translate(${back(end.at)}) scale(${(1 / z).toFixed(4)}) rotate(${(end.turn ?? 0).toFixed(1)})`);
      dots.classList.toggle('far', end.turn !== undefined);
    });
    leads.current?.style.setProperty('--u', (1 / z).toFixed(4));
  };
  const wake = (ms: number) => {
    const me = run.current;
    me.until = Math.max(me.until, performance.now() + ms);
    const tick = () => { place.current(); me.frame = performance.now() < me.until || me.busy ? requestAnimationFrame(tick) : 0; };
    if (!me.frame) me.frame = requestAnimationFrame(tick);
  };
  const was = useRef(false);
  useLayoutEffect(() => { if (!live && !was.current) return; was.current = true; place.current(); wake(1700); }, [cam, shot, live]);
  useEffect(() => {
    const go = () => { place.current(); wake(500); };
    moved.add(go);
    return () => { moved.delete(go); cancelAnimationFrame(run.current.frame); };
  }, []);
}

interface TileProps { q: Pin; shown: boolean; close: boolean; pressed: boolean; z: number; move: string; order: number; wait: number; touched: boolean; tag: number; tr: (v: string) => string; pick: () => void }
/** A landmark standing on the map, with its name under it. As the camera goes in it grows a little, and in the end
    gives way to the real building in the close-up behind it. */
function Tile({ q, shown, close, pressed, z, move, order, wait, touched, tag, tr, pick }: TileProps) {
  const seen = shown && !close, delay = (wait + order * 0.07).toFixed(2), size = (MARK.size * (1 + 0.17 * (z - REST))) / z;
  const settle = touched ? `${move}, opacity ${seen ? '.15s' : pressed ? '.35s .75s' : '.35s 1s'}` : `transform .7s ${delay}s cubic-bezier(.3,1.35,.5,1), opacity .35s ${delay}s`;
  return (
    <div class="tile" style={{ visibility: seen ? 'visible' : 'hidden', transition: tr(`visibility 0s ${seen ? 0 : close && shown ? 1.4 : 0.35}s`) }}>
      <button type="button" onClick={pick} aria-label={q.name} aria-pressed={pressed} style={{
        left: q.at[0] - 44, top: q.at[1] - 80, opacity: seen ? 1 : 0,
        transform: shown ? `translateY(0px) scale(${size.toFixed(4)})` : 'translateY(14px) scale(.62)',
        transition: tr(shown ? settle : 'transform .35s ease-in, opacity .3s'),
      }}>
        <span class="tile-hit" />
        <img src={art(q.id)} alt="" draggable={false} />
        <span class="tile-name" style={{ transform: `translateX(${tag.toFixed(1)}px)` }}>
          <span class="map-name">{q.name}</span>
        </span>
      </button>
    </div>
  );
}
