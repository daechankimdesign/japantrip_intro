import type { CSSProperties } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import { art } from '../art';
import { camera, drift, EAST, NEAR_TOKYO, orbitAt, OVER_JAPAN, rest, REST, type Fit } from '../geo';
import { CROSSING, EASE, FALLING, isCalm, PANNING } from '../motion';
import type { State } from '../Reveal';
import type { Trip } from '../trip';

/** Over Korea, where the crossing starts. Any closer and the picture, 4 px to each of ours, goes soft on a phone. */
const KOREA = camera(0, -250, 1.4);
/** Quick at first, with most of its time left for Japan. */
const GLIDE = 'cubic-bezier(.4,0,.12,1)';
const ROUTE = 'M76 426 C 140 338 282 344 347 461';
interface Props { s: State; tr: (v: string) => string; fit: Fit; box: CSSProperties; trip: Trip; focus: [number, number] }

/** Minutes from take-off to landing. Korea and Japan share one time zone. 0 when the trip does not say. */
export function minutes(from: string, to = '') {
  const [a, b] = [from, to].map((v) => { const m = /^(\d{1,2}):(\d{2})$/.exec(v); return m ? +m[1] * 60 + +m[2] : NaN; });
  return a >= 0 && b >= 0 ? (b - a + 1440) % 1440 : 0;
}
const clock = (m: number) => `${Math.floor(m / 60)}h ${String(Math.round(m) % 60).padStart(2, '0')}m`;

/** Korea and Japan from orbit: one move from Korea down into Japan, ahead of the plane.
    When the passport comes in, it falls on into Tokyo. */
export function Orbit({ s, tr, fit, box, trip, focus }: Props) {
  const { step, wide } = s, here = step === 2, down = step >= 3, t = trip.there, whole = minutes(t.departs, t.arrives);
  const plane = useRef<SVGSVGElement>(null), time = useRef<HTMLSpanElement>(null);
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
            <Plane me={plane} style={{ offsetPath: `path('${ROUTE}')`, transform: `scale(${wide ? 0.52 : 0.8})`, animation: fly ? `plane-size ${CROSSING.camera}s ${GLIDE} backwards` : 'none', offsetDistance: wide ? '100%' : '0%', opacity: wide && s.live ? 0 : 1, transition: out(`offset-distance ${CROSSING.plane}s ${GLIDE}, opacity .4s ${CROSSING.label}s`) }} />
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

// A Boeing 737-800 from above, to scale: 39.5 m long, 35.8 m across. One unit is about a metre, the nose is at 20.
const HULL = 'M20 0 C19.6 -.9 18.2 -1.65 15.6 -1.9 L-9 -1.9 C-13.5 -1.75 -17.5 -.95 -19.8 -.3 L-19.8 .3 C-17.5 .95 -13.5 1.75 -9 1.9 L15.6 1.9 C18.2 1.65 19.6 .9 20 0 Z';
const WING = 'M6.6 -1.7 L4.1 -4.2 L-4 -17 C-4.3 -17.6 -4.7 -17.9 -5.3 -17.9 L-5.9 -17.9 L-2.9 -6.4 L-2.7 -1.7 Z';
const TAIL = 'M-13.6 -1.2 L-17.6 -6.9 C-17.8 -7.2 -18.1 -7.3 -18.5 -7.3 L-19.3 -7.3 L-18 -.8 Z';

function Half() {
  return (
    <>
      <path d={TAIL} fill="url(#jet-tail)" />
      {/* the engine hangs ahead of the wing */}
      <path d="M7.6 -5.9 C7.8 -5.4 7.8 -4.4 7.6 -3.9 L3 -4 L2.6 -4.9 L3 -5.8 Z" fill="url(#jet-engine)" /><path d="M7.6 -5.9 C8 -5.4 8 -4.4 7.6 -3.9 L7 -3.9 C7.3 -4.5 7.3 -5.3 7 -5.9 Z" fill="#5D6675" />
      <path d={WING} fill="url(#jet-wing)" />
      <path d="M5.6 -2.6 L3.9 -4.3 L-4.1 -17" fill="none" stroke="#FFFFFF" stroke-width=".42" /><path d="M-1.4 -2.6 L-1.6 -6.5 L-4.6 -16.4" fill="none" stroke="#8F9AAB" stroke-width=".22" /><path d="M-2.7 -1.9 L-2.9 -6.4 L-5.7 -17.2" fill="none" stroke="#7D899B" stroke-width=".28" />
      {/* the winglet carries the airline's orange */}
      <path d="M-3.7 -17.1 L-4.5 -18.1 L-7 -18.3 L-5.9 -17.3 Z" fill="#FF5000" />
    </>
  );
}
function Plane({ me, style }: { me: { current: SVGSVGElement | null }; style: CSSProperties }) {
  return (
    <svg ref={me} aria-hidden="true" class="plane" width="30" height="30" viewBox="-22 -22 44 44" style={style}>
      <defs>
        <linearGradient id="jet-hull" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#B4BECC" /><stop offset=".22" stop-color="#F3F6F9" /><stop offset=".45" stop-color="#FFFFFF" /><stop offset=".74" stop-color="#E2E7EE" /><stop offset="1" stop-color="#97A2B3" /></linearGradient>
        <linearGradient id="jet-wing" x1="1" y1="1" x2=".1" y2="0"><stop offset="0" stop-color="#BFC8D4" /><stop offset=".3" stop-color="#E4E9EF" /><stop offset="1" stop-color="#CBD3DD" /></linearGradient>
        <linearGradient id="jet-tail" x1="1" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#D9420A" /><stop offset="1" stop-color="#FF6A22" /></linearGradient>
        <linearGradient id="jet-engine" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#C6CEDA" /><stop offset=".4" stop-color="#FFFFFF" /><stop offset="1" stop-color="#8D98AA" /></linearGradient>
        <linearGradient id="jet-fin" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#C93A00" /><stop offset=".45" stop-color="#FF7430" /><stop offset="1" stop-color="#B63400" /></linearGradient>
        <clipPath id="jet-clip"><path d={HULL} /></clipPath>
      </defs>
      <g><Half /></g><g transform="scale(1 -1)"><Half /></g>
      <path d={HULL} fill="url(#jet-hull)" />
      <g clip-path="url(#jet-clip)">
        <path d="M-20 -2 H-10.4 C-12.2 -.8 -12.2 .8 -10.4 2 H-20 Z" fill="url(#jet-fin)" />
        <path d="M17.6 -1.5 C18.5 -1 18.8 -.5 18.8 0 C18.8 .5 18.5 1 17.6 1.5 L17 1.2 C17.5 .6 17.5 -.6 17 -1.2 Z" fill="#27303F" />
        <path d="M14.6 -1.72 H-9 M14.6 1.72 H-9" stroke="#55617A" stroke-width=".26" stroke-dasharray=".34 .5" />
      </g>
      {/* the fin, seen from straight above */}
      <path d="M-11.6 0 L-18.6 -.34 L-20.6 -.2 V.2 L-18.6 .34 Z" fill="#8E2A00" />
    </svg>
  );
}
