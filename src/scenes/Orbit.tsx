import type { CSSProperties } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import { art } from '../art';
import sleigh from '../friends/sleigh.webp';
import { camera, drift, EAST, NEAR_TOKYO, orbitAt, OVER_JAPAN, rest, REST, type Fit } from '../geo';
import { CROSSING, EASE, FALLING, isCalm, PANNING } from '../motion';
import type { State } from '../Reveal';
import type { Trip } from '../trip';

/** Over Korea, where the crossing starts. Any closer and the picture, 4 px to each of ours, goes soft on a phone. */
const KOREA = camera(0, -250, 1.4);
/** Quick at first, with most of its time left for Japan. */
const GLIDE = 'cubic-bezier(.4,0,.12,1)';
const ROUTE = 'M76 426 C 156 356 262 380 347 461';
interface Props { s: State; tr: (v: string) => string; fit: Fit; box: CSSProperties; trip: Trip; focus: [number, number] }

/** Minutes from take-off to landing. Korea and Japan share one time zone. 0 when the trip does not say. */
export function minutes(from: string, to = '') {
  const [a, b] = [from, to].map((v) => { const m = /^(\d{1,2}):(\d{2})$/.exec(v); return m ? +m[1] * 60 + +m[2] : NaN; });
  return a >= 0 && b >= 0 ? (b - a + 1440) % 1440 : 0;
}
const clock = (m: number) => `${Math.floor(m / 60)}h ${String(Math.round(m) % 60).padStart(2, '0')}m`;

/** Korea and Japan from orbit: one move from Korea down into Japan, ahead of the sleigh that flies the route.
    When the passport comes in, it falls on into Tokyo. */
export function Orbit({ s, tr, fit, box, trip, focus }: Props) {
  const { step, wide } = s, here = step === 2, down = step >= 3, t = trip.there, whole = minutes(t.departs, t.arrives);
  const plane = useRef<HTMLImageElement>(null), time = useRef<HTMLSpanElement>(null);
  const fly = wide && s.live && !isCalm() && here;
  // The flight time counts with the plane: however far it is along its line.
  useEffect(() => {
    if (!fly || !whole) return;
    let frame = 0;
    const tick = () => {
      const part = Math.min(1, parseFloat(getComputedStyle(plane.current!).offsetDistance) / 100 || 0);
      if (time.current) time.current.textContent = clock(Math.floor(whole * part));
      if (part < 1) frame = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(frame);
  }, [fly]);
  if (step > 5) return null;

  const r = rest(fit, focus), ground = tr(s.dive ? FALLING : 'none');
  // The pan. The dive in CityMap starts from wherever it has got to, so both must move alike.
  const pan = { translate: step <= 2 ? drift(fit, here && s.arrived) : '0px 0px' }, panning = here ? (s.arrived ? PANNING : 'translate 0s') : s.dive ? FALLING.replace('transform', 'translate') : 'translate 0s';
  const label = { opacity: wide && here ? 1 : 0, transition: tr(here ? `opacity .5s ${CROSSING.label}s, transform .6s ${CROSSING.label}s ${EASE}` : 'opacity .2s') };
  const rise = `translateY(${wide ? 0 : 10}px)`;
  // Only the crossing is animated. Going in close happens unseen, behind the ticket.
  const out = (v: string) => (wide && here ? tr(v) : 'none');

  return (
    <section aria-hidden={!here} class="fill" style={{ visibility: here || (step < 2 && s.torn) ? 'visible' : 'hidden', transition: tr(down && s.dive ? 'visibility 0s 1.3s' : 'none') }}>
      <div class="origin" style={box}>
        <div class="origin art" style={{ transform: down ? camera(r.x, r.y, REST) : wide ? OVER_JAPAN : KOREA, '--from': KOREA, animation: fly ? `crossing ${CROSSING.camera}s ${GLIDE} backwards` : 'none', ...pan, transition: tr(s.dive ? `${FALLING}, ${panning}` : panning) }}>
          <div class="origin art" style={{ transform: orbitAt(down ? 1 : 0), transition: ground }}>
            <img src={art('earth')} alt="Korea and Japan seen from orbit" draggable={false} class="origin art sharp" />
            <img src={art('earth_east')} alt="" draggable={false} style={{ position: 'absolute', maxWidth: 'none', ...EAST }} />
            <img src={art(NEAR_TOKYO.img)} alt="" draggable={false} style={{ position: 'absolute', left: -NEAR_TOKYO.box / 2, top: -NEAR_TOKYO.box / 2, width: NEAR_TOKYO.box, height: NEAR_TOKYO.box, maxWidth: 'none', transform: NEAR_TOKYO.transform }} />
            <svg aria-hidden="true" width="390" height="844" viewBox="0 0 390 844" class="origin" style={{ overflow: 'visible', opacity: down || (s.live && s.arrived) ? 0 : 1, transition: tr(down ? 'opacity .25s' : s.arrived ? 'opacity 1.6s 1s' : 'none') }}>
              <path d={ROUTE} fill="none" stroke="#FFFFFF" stroke-opacity=".34" stroke-width=".8" stroke-linecap="round" stroke-dasharray="1.6 3.2" />
              <path d={ROUTE} fill="none" stroke="#FFFFFF" stroke-opacity=".92" stroke-width="1" stroke-linecap="round" pathLength={100} stroke-dasharray="100 100" stroke-dashoffset={wide ? 0 : 100} style={{ transition: out(`stroke-dashoffset ${CROSSING.plane}s ${GLIDE}`) }} />
              <circle cx="76" cy="426" r="2.6" fill="#FFFFFF" />
            </svg>
            <img ref={plane} class="plane" src={sleigh} alt="" draggable={false} style={{ offsetPath: `path('${ROUTE}')`, transform: `scale(${wide ? 0.52 : 0.8})`, animation: fly ? `plane-size ${CROSSING.camera}s ${GLIDE} backwards` : 'none', offsetDistance: wide ? '100%' : '0%', opacity: down ? 0 : 1, transition: out(`offset-distance ${CROSSING.plane}s ${GLIDE}`) }} />
          </div>
        </div>
        <svg aria-hidden="true" class="origin still" width="390" height="844" viewBox="0 0 390 844" style={{ ...label, ...pan, transition: tr(`${label.transition}, ${panning}`) }}><circle cx="245" cy="390" r="9" fill="#FFFFFF" fill-opacity=".28" /><circle cx="245" cy="390" r="3.6" fill="#FFFFFF" /><path d="M245 395 V 418" stroke="#FFFFFF" stroke-opacity=".7" stroke-width="1" /></svg>
        <div class="stops glass-dark" style={{ ...label, transform: rise, ...pan, transition: tr(`${label.transition}, ${panning}`) }}>
          <div><span>Tokyo</span><span lang="ja">東京</span></div>
          <div><span>Yokohama</span><span lang="ja">横浜</span></div>
        </div>
      </div>
      <div class="sky still" style={{ opacity: wide && here ? 1 : 0, transition: tr(here ? 'opacity .6s .2s' : 'opacity .2s') }} />
      <div class="head on-dark" style={{ top: 68 - fit.lift, opacity: wide && here ? 1 : 0, transform: rise, transition: tr(here ? `opacity .5s .3s, transform .5s .3s ${EASE}` : 'opacity .2s') }}>
        {whole > 0 && <h1 class="flown" aria-label={`Flight time ${clock(whole)}`}><span aria-hidden="true">Flight time <span ref={time}>{clock(whole)}</span></span></h1>}
        {whole > 0 ? <p>{t.from} to {t.to}</p> : <h1>{t.from} to&nbsp;{t.to}</h1>}
      </div>
    </section>
  );
}
