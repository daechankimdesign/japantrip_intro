import { art } from '../art';
import type { CityKey, Fit } from '../geo';
import { DIVE, EASE, JET } from '../motion';
import { isStampStep, type Reveal, type State } from '../Reveal';
import type { Trip } from '../trip';

// Each wooden stamp stands on a rubber cut to the exact outline of the mark it leaves: same size, same shape, same turn.
export const MARK: Record<CityKey, { x: number; y: number; turn: number; art: string; rest: [number, number] }> = {
  tokyo: { x: 172, y: 292, turn: -7, art: 'stamp_tokyo', rest: [26, 182] },
  yokohama: { x: 172, y: 298, turn: 6, art: 'stamp_yoko', rest: [34, 164] },
};
/** Where the middle of the rubber is in the stamp picture. */
const FOOT = { x: 180, y: 270 };

interface Props { app: Reveal; s: State; tr: (v: string) => string; fit: Fit; trip: Trip; tug: number | null; down: number; exit: number; pace: number }
/** The passport: comes up closed, opens, takes a stamp, and is pulled down to reach the city. */
export function Passport({ app, s, tr, fit, trip, tug, down, exit, pace }: Props) {
  const { step } = s, atStamp = isStampStep(step), up = step === 3 || atStamp, city = app.city(), ink = s.ink[city], held = tug !== null;
  const done = atStamp && ink === 'yes', place = city === 'tokyo' ? 'Tokyo' : 'Yokohama';
  const book = !up ? `translateY(${exit}px) scale(1)` : step === 3 ? 'translateY(8px) scale(.94)' : `translateY(${(tug ?? 0).toFixed(1)}px) scale(1)`;
  const bookMove = held ? 'none'
    : step === 5 || step === 8 ? `transform ${(DIVE.book * pace).toFixed(2)}s ${pace < 1 ? 'cubic-bezier(.3,.18,.72,.8)' : 'cubic-bezier(.5,0,.74,.66)'}`
      : step === 6 || step === 9 ? 'transform .6s cubic-bezier(.5,0,.8,.4)' : up ? `transform .85s ${EASE}` : 'none';
  const seen = step >= 3 && step <= 8, how = 'Tap the stamp, or drag it onto the page.';
  const mark = MARK[city], [rx, ry] = mark.rest;
  const put = (dx: number, dy: number, turn: number, scale: number) => `translate(${(mark.x - FOOT.x + dx).toFixed(1)}px, ${(mark.y - FOOT.y + dy).toFixed(1)}px) rotate(${turn}deg) scale(${scale})`;
  const tool = ink === 'no'
    ? s.tool ? put(rx + s.tool.dx, ry + s.tool.dy, s.tool.over ? mark.turn : mark.turn / 2, 1.04) : put(rx, ry, 4, 1)
    : ink === 'yes' ? put(200, -470, 14, 1.06) : put(0, 0, mark.turn, 1);
  const toolMove = s.tool ? 'none' : tr(ink === 'yes' ? 'transform .7s cubic-bezier(.5,0,.8,.6), opacity .3s .35s' : ink === 'no' ? `transform .45s ${EASE}` : 'transform .4s cubic-bezier(.6,0,.8,.3)');

  return (
    <>
      <div
        class="book" onPointerDown={app.tugDown} onPointerMove={app.tugMove} onPointerUp={app.tugUp} onPointerCancel={app.tugUp}
        style={{ top: fit.bookTop, cursor: done ? 'grab' : 'default', visibility: seen ? 'visible' : 'hidden', transform: book, transition: tr(bookMove), pointerEvents: up ? 'auto' : 'none' }}
      >
        <div aria-hidden="true" class="fill still"><div class="book-back" /><div class="book-pages" /></div>
        <Visa city="tokyo" app={s} trip={trip} shown={step < 6} current={step === 4} />
        <Visa city="yokohama" app={s} trip={trip} shown={step >= 6} current={step === 7} />
        <div aria-hidden={step !== 3} class="cover" style={{ transform: `rotateY(${step > 3 ? -180 : 0}deg)`, transition: tr('transform 1.05s cubic-bezier(.45,.05,.3,1)') }}>
          <div class="cover-inside" />
          <img src={art('cover')} alt="Navy leather passport with a gold globe" draggable={false} />
        </div>
        <button
          type="button" class="tool" aria-label={`Stamp ${place}`} tabIndex={atStamp && ink === 'no' ? 0 : -1}
          onPointerDown={app.toolDown} onPointerMove={app.toolMove} onPointerUp={app.toolUp} onPointerCancel={app.toolUp} onClick={app.toolTap}
          style={{ transform: tool, opacity: ink === 'yes' ? 0 : 1, visibility: atStamp ? 'visible' : 'hidden', transition: toolMove }}
        >
          <img src={art(mark.art)} alt="" draggable={false} /><span style={{ pointerEvents: atStamp && ink === 'no' ? 'auto' : 'none' }} />
        </button>
      </div>

      <div aria-hidden={!up} class="book-head" style={{ top: Math.max(18, 54 - fit.lift), opacity: up ? Math.max(0, 1 - down / 110) : 0, transition: tr(held ? 'none' : up ? 'opacity .5s .3s' : 'opacity .15s') }}>
        <h2>{step <= 3 ? 'You’ll need this' : city === 'yokohama' ? 'Next, Yokohama' : 'First, Tokyo'}</h2>
        <p aria-live="polite">{step <= 3 ? 'Two stamps to collect.' : !done ? how : city === 'yokohama' ? 'Half an hour down the coast by train.' : 'You’re in.'}</p>
      </div>
      <button type="button" class="tug" onClick={app.next} aria-label={`Put the passport down and go to ${place}`} style={{ top: fit.hintTop, opacity: done ? Math.max(0, 1 - down / 50) : 0, visibility: done ? 'visible' : 'hidden', transition: tr(held ? 'none' : atStamp ? 'opacity .5s .3s' : 'none') }}>
        <span>Pull the passport down</span>
        <svg aria-hidden="true" class="nudge" width="24" height="14" viewBox="0 0 24 14"><path d="M4 3.5 L12 10.5 L20 3.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" /></svg>
      </button>
    </>
  );
}

const STAMP = { 'font-family': "'Barlow Condensed', sans-serif", 'font-weight': 500, 'text-anchor': 'middle' } as const;

function Visa({ city, app: s, trip, shown, current }: { city: CityKey; app: State; trip: Trip; shown: boolean; current: boolean }) {
  const ink = s.ink[city], marked = ink === 'inked' || ink === 'yes', id = (n: string) => `${city}-${n}`;
  return (
    <div aria-hidden={!current} class="fill" style={{ visibility: shown ? 'visible' : 'hidden' }}>
      <div class="visa">
        <img src={art('page')} alt="" draggable={false} />
        <svg role="img" aria-label={marked ? `Stamped: ${city === 'tokyo' ? 'Tokyo' : 'Yokohama'}, Japan` : 'An empty visa page'} width="346" height="492" viewBox="0 0 346 492" class="origin" style={{ mixBlendMode: 'multiply' }}>
          <defs>
            {/* Rubber on paper: rough edges, specks where the ink missed, faded patches */}
            <filter id={id('worn')} x="-10%" y="-10%" width="120%" height="120%">
              <feTurbulence type="fractalNoise" baseFrequency=".055" numOctaves="3" seed="7" result="big" /><feTurbulence type="fractalNoise" baseFrequency=".95" numOctaves="2" seed="3" result="fine" />
              <feDisplacementMap in="SourceGraphic" in2="fine" scale="1.6" xChannelSelector="R" yChannelSelector="G" result="rough" />
              <feColorMatrix in="fine" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 -6 0 0 4.35" result="speck" /><feColorMatrix in="big" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 -3 0 2.62" result="patch" />
              <feComposite in="rough" in2="speck" operator="in" result="a" /><feComposite in="a" in2="patch" operator="in" />
            </filter>
            <filter id={id('worn2')} x="-10%" y="-10%" width="120%" height="120%">
              <feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="5" result="fine" /><feDisplacementMap in="SourceGraphic" in2="fine" scale="1" xChannelSelector="R" yChannelSelector="G" result="rough" />
              <feColorMatrix in="fine" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 -5 0 0 4" result="speck" /><feComposite in="rough" in2="speck" operator="in" />
            </filter>
            <path id={id('jet')} d={JET} /><path id={id('top')} d="M-88 0 A88 88 0 0 1 88 0" /><path id={id('low')} d="M-96 0 A96 96 0 0 0 96 0" />
          </defs>
          {city === 'tokyo' && (
            <g {...STAMP} filter={`url(#${id('worn2')})`} opacity=".62" transform="translate(262 116) rotate(11)" fill="#5A4A9C">
              <path d="M-66 -34 H66 L78 0 L66 34 H-66 L-78 0 Z" fill="none" stroke="#5A4A9C" stroke-width="2" />
              <text y="-13" font-size="14" letter-spacing="1.5">DEPARTED</text><text y="8" font-size="21" letter-spacing="1.5">INCHEON</text><text y="25" font-size="13" letter-spacing="1">{trip.stamps.incheon}</text>
            </g>
          )}
          <g style={{ opacity: marked ? 1 : 0 }}>
            {city === 'tokyo' ? (
              <g {...STAMP} filter={`url(#${id('worn')})`} transform="translate(172 292) rotate(-7)" fill="#D3321F">
                <rect x="-140" y="-84" width="280" height="168" rx="27" fill="none" stroke="#D3321F" stroke-width="4.5" /><rect x="-131" y="-75" width="262" height="150" rx="20" fill="none" stroke="#D3321F" stroke-width="1.8" />
                <text y="-22" font-size="52" letter-spacing="2">TOKYO</text><text y="18" font-size="33" letter-spacing="3">JAPAN</text><text y="55" font-size="25" letter-spacing="1">ARRIVAL: {trip.stamps.tokyo}</text>
                <use href={`#${id('jet')}`} transform="translate(-94 4) rotate(-38) scale(1.15)" /><use href={`#${id('jet')}`} transform="translate(94 4) rotate(-142) scale(1.15 -1.15)" />
              </g>
            ) : (
              <g {...STAMP} filter={`url(#${id('worn')})`} transform="translate(172 298) rotate(6)" fill="#1F4F86">
                <circle r="112" fill="none" stroke="#1F4F86" stroke-width="4.5" /><circle r="104" fill="none" stroke="#1F4F86" stroke-width="1.5" /><circle r="74" fill="none" stroke="#1F4F86" stroke-width="1.5" />
                <text font-size="27" letter-spacing="5"><textPath href={`#${id('top')}`} startOffset="50%" text-anchor="middle">YOKOHAMA</textPath></text>
                <text font-size="19" letter-spacing="2.5"><textPath href={`#${id('low')}`} startOffset="50%" text-anchor="middle">JAPAN · {trip.stamps.yokohama}</textPath></text>
                <g fill="none" stroke="#1F4F86" stroke-width="2.2" stroke-linecap="round"><circle cx="20" cy="-16" r="33" /><circle cx="20" cy="-16" r="27" stroke-width="1.2" /><path d="M20 -49 V17 M-13 -16 H53 M-3.3 -39.3 L43.3 7.3 M43.3 -39.3 L-3.3 7.3" stroke-width="1.3" /><path d="M20 -16 L3 34 M20 -16 L37 34" /></g>
                <path d="M-52 34 V-34 H-47 V-42 H-29 V-34 H-24 V34 Z" /><path d="M-44 -26 V28 M-38 -26 V28 M-32 -26 V28" stroke="#F5F2E3" stroke-width="2" />
                <path d="M-62 40 q7.75 -7 15.5 0 t15.5 0 t15.5 0 t15.5 0 t15.5 0 t15.5 0 t15.5 0 t15.5 0" fill="none" stroke="#1F4F86" stroke-width="2.2" /><path d="M-46 50 q7.75 -7 15.5 0 t15.5 0 t15.5 0 t15.5 0 t15.5 0 t15.5 0" fill="none" stroke="#1F4F86" stroke-width="2.2" />
              </g>
            )}
          </g>
        </svg>
        <div class={`stamp-here at-${city}`} style={{ background: `rgba(190,60,40,${s.tool?.over ? 0.1 : 0})`, opacity: marked ? 0 : 1 }}>Stamp here</div>
      </div>
    </div>
  );
}
