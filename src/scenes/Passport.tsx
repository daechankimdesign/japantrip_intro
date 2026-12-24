import { useRef } from 'preact/hooks';
import { art, ready } from '../art';
import paw from '../friends/paw.webp';
import type { CityKey, Fit } from '../geo';
import { EASE, FAINT, JET, PULL, PEEKS } from '../motion';
import { isStampStep, type Ink, type Reveal, type State } from '../Reveal';
import type { Trip } from '../trip';

// Each wooden stamp stands on a rubber cut to the exact outline of the mark it leaves: same size, same shape, same turn.
// Both land on one page, the second a little over the first. `box`: the dashed place for it, before `size`. `rest`: where the wood waits.
export const MARK: Record<CityKey, { x: number; y: number; turn: number; size: number; art: string; rest: [number, number]; box: [number, number]; round: string }> = {
  tokyo: { x: 150, y: 216, turn: -7, size: 0.88, art: 'stamp_tokyo', rest: [30, 236], box: [284, 172], round: '29px' },
  yokohama: { x: 226, y: 380, turn: 6, size: 0.86, art: 'stamp_yoko', rest: [-34, 126], box: [228, 228], round: '50%' },
};
const landed = (ink: Ink) => ink === 'inked' || ink === 'yes';
/** How much of the passport looks up from the foot of the screen before she takes it. */
const PEEK = 0.55, TALL = 492;
/** Where the middle of the rubber is in the stamp picture. */
const FOOT = { x: 180, y: 270 };

interface Props { app: Reveal; s: State; tr: (v: string) => string; fit: Fit; trip: Trip; tug: number | null; down: number; exit: number; pace: number }
/** The passport: looks up from below, is taken out, opens, takes a stamp, and is pulled down to reach the city. */
export function Passport({ app, s, tr, fit, trip, tug, down, exit, pace }: Props) {
  const { step } = s, atStamp = isStampStep(step), up = step === 3 || atStamp, /* The next stamp already lies on it while it waits under the screen. */ city = step === 6 ? 'yokohama' : app.city(), ink = s.ink[city], held = tug !== null;
  const done = atStamp && ink === 'yes', hint = done && !s.auto, place = city === 'tokyo' ? 'Tokyo' : 'Yokohama';
  // The round stamp reaches further down than the first. Its hint goes under it, or has a dark ground of its own where the screen ends too soon.
  const under = fit.bookTop + 605, low = city === 'yokohama' ? Math.min(under, fit.h - 70) : fit.hintTop, over = city === 'yokohama' && low < under - 10;
  const peek = step === 2 && s.arrived && ready(3), closed = peek || step === 3, from = useRef<number | null>(null);
  const pose = (y: number, turn: number, size: number) => `translateY(${y.toFixed(1)}px) rotate(${turn}deg) scale(${size})`;
  const book = peek ? pose(fit.h - TALL * PEEK - fit.bookTop, -6, 1) : !up ? pose(exit + (step <= 2 ? 60 : 0), step <= 2 ? -10 : 0, 1) : step === 3 ? pose(8, 0, 0.94) : pose(tug ?? 0, 0, 1);
  const bookMove = held ? 'none'
    : step === 5 || step === 8 ? `transform ${(PULL * pace).toFixed(2)}s ${pace < 1 ? 'cubic-bezier(.3,.18,.72,.8)' : 'cubic-bezier(.5,0,.6,1)'}`
      : step === 6 || step === 9 ? 'transform .6s cubic-bezier(.5,0,.8,.4)' : peek ? `transform ${PEEKS}` : up ? `transform .95s ${EASE}` : 'none';
  // Until the second stamp it waits just under the screen, drawn already. Then it is hidden, and gives its memory back.
  const seen = step <= 7, leaves = step === 8 ? PULL * pace + 0.1 : 0, struck = s.auto && landed(ink) && s.live;
  const mark = MARK[city], [rx, ry] = mark.rest;
  const put = (dx: number, dy: number, turn: number, scale: number) => `translate(${(mark.x - FOOT.x + dx).toFixed(1)}px, ${(mark.y - FOOT.y + dy).toFixed(1)}px) rotate(${turn}deg) scale(${scale})`;
  const tool = ink === 'no'
    ? s.tool ? put(rx + s.tool.dx, ry + s.tool.dy, s.tool.over ? mark.turn : mark.turn / 2, mark.size * 1.06) : put(rx, ry, 4, mark.size)
    : ink === 'up' ? put(10, -46, mark.turn + 5, mark.size * 1.26) : ink === 'yes' ? put(200, -560, 16, mark.size * 1.2) : put(0, 0, mark.turn, mark.size * (ink === 'inked' ? 0.985 : 1));
  const toolMove = s.tool ? 'none' : tr({ no: `transform .45s ${EASE}`, up: 'transform .22s cubic-bezier(.2,.8,.4,1)', down: 'transform .09s cubic-bezier(.7,0,1,.7)', inked: 'transform .05s', yes: 'transform .6s cubic-bezier(.4,0,.8,.6), opacity .25s .35s' }[ink]);

  return (
    <>
      <div
        class={`book${peek ? ' waiting' : ''}${struck ? ' struck' : ''}`} onPointerDown={app.tugDown} onPointerMove={app.tugMove} onPointerUp={app.tugUp} onPointerCancel={app.tugUp}
        style={{ top: fit.bookTop, cursor: done ? 'grab' : 'default', visibility: seen ? 'visible' : 'hidden', transform: book, transition: tr(held ? 'none' : `${bookMove === 'none' ? 'transform 0s' : bookMove}, visibility 0s ${seen ? 0 : leaves.toFixed(2)}s`), pointerEvents: up || peek ? 'auto' : 'none' }}
      >
        <div aria-hidden="true" class="fill still"><div class="book-back" /><div class="book-pages" /></div>
        <Visa s={s} trip={trip} city={city} current={atStamp} />
        <div aria-hidden={step !== 3} class="cover" style={{ transform: `rotateY(${step > 3 ? -180 : 0}deg)`, transition: tr('transform 1.05s cubic-bezier(.45,.05,.3,1)') }}>
          <div class="cover-inside" />
          <img src={art('cover')} alt="Navy leather passport with a gold globe" draggable={false} style={{ visibility: step > 3 ? 'hidden' : 'inherit', transition: tr(`visibility 0s ${step > 3 ? 1.1 : 0}s`) }} />
        </div>
        <button
          type="button" class="tool" aria-label={`Stamp ${place}`} tabIndex={atStamp && ink === 'no' ? 0 : -1}
          onPointerDown={app.toolDown} onPointerMove={app.toolMove} onPointerUp={app.toolUp} onPointerCancel={app.toolUp} onClick={app.toolTap}
          style={{ transform: tool, opacity: ink === 'yes' ? 0 : 1, visibility: atStamp || step === 6 ? 'visible' : 'hidden', transition: toolMove }}
        >
          <img src={art(mark.art)} alt="" draggable={false} /><span style={{ pointerEvents: atStamp && ink === 'no' ? 'auto' : 'none' }} />
        </button>
        {/* Tap it, or pull it up, to take it out. Then tap to open it. */}
        <button type="button" class="fill take" aria-label={step === 3 ? 'Open the passport' : 'Take out the passport'} tabIndex={closed ? 0 : -1} style={{ visibility: closed ? 'visible' : 'hidden' }}
          onPointerDown={(e) => { from.current = e.clientY; }} onPointerUp={(e) => { if (from.current !== null && e.clientY - from.current < 30) app.next(); from.current = null; }} onClick={(e) => { if (!e.detail) app.next(); }} />
      </div>

      <div aria-hidden={!up} class="book-head" style={{ left: step >= 6 ? 74 : 24, top: Math.max(18, 54 - fit.lift), opacity: up ? Math.max(0, 1 - down / 110) : 0, transition: tr(held ? 'none' : up ? 'opacity .5s .3s' : 'opacity .15s') }}>
        <h2>{step <= 3 ? 'Passport, please!' : city === 'yokohama' ? 'Hello, Yokohama' : 'First stop: Tokyo'}</h2>
      </div>
      <p class={`tug still${over ? ' over' : ''}`} aria-live="polite" style={{ top: low, opacity: atStamp && (s.waiting || (ink === 'no' && !s.tool)) ? 1 : 0, transition: tr(atStamp && ink === 'no' ? 'opacity .4s .5s' : 'opacity .15s') }}>{atStamp && (s.waiting ? <span>One moment</span> : !done && <span>Tap the stamp, or drag it onto the page</span>)}</p>
      <button type="button" class="tug" onClick={app.next} aria-label={`Put the passport down and go to ${place}`} style={{ top: fit.hintTop, opacity: hint && !s.waiting ? Math.max(0, 1 - down / 50) : 0, visibility: hint && !s.waiting ? 'visible' : 'hidden', transition: tr(held ? 'none' : atStamp ? 'opacity .5s .3s' : 'none') }}>
        <span>Pull the passport down</span>
      </button>
    </>
  );
}

/** Paw prints across the foot of the page: middle and turn. */
const PAWS = [[38, 446, 18], [68, 414, -6], [46, 376, 14]];
const STAMP = { 'font-family': "'Barlow Condensed', sans-serif", 'font-weight': 500, 'text-anchor': 'middle' } as const;

/** The visa page. Both cities stamp the same one. */
function Visa({ s, trip, city, current }: { s: State; trip: Trip; city: CityKey; current: boolean }) {
  const has = (c: CityKey) => landed(s.ink[c]), id = (n: string) => `visa-${n}`, m = MARK[city], [w, h] = m.box.map((v) => v * m.size);
  const place = (c: CityKey) => `translate(${MARK[c].x} ${MARK[c].y}) rotate(${MARK[c].turn}) scale(${MARK[c].size})`;
  const stamped = [has('tokyo') && 'Tokyo', has('yokohama') && 'Yokohama'].filter(Boolean).join(' and ');
  return (
    <div aria-hidden={!current} class="fill">
      <div class="visa">
        <img src={art('page')} alt="" draggable={false} />
        <svg role="img" aria-label={stamped ? `Stamped: ${stamped}, Japan` : 'An empty visa page'} width="346" height="492" viewBox="0 0 346 492" class="origin" style={{ mixBlendMode: 'multiply' }}>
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
          <g {...STAMP} filter={`url(#${id('worn2')})`} opacity=".62" transform="translate(262 116) rotate(11)" fill="#5A4A9C">
              <path d="M-66 -34 H66 L78 0 L66 34 H-66 L-78 0 Z" fill="none" stroke="#5A4A9C" stroke-width="2" />
              <text y="-13" font-size="14" letter-spacing="1.5">DEPARTED</text><text y="8" font-size="21" letter-spacing="1.5">INCHEON</text><text y="25" font-size="13" letter-spacing="1">{trip.stamps.incheon}</text>
            </g>
        </svg>
        {PAWS.map(([x, y, turn]) => <img key={y} class="paw" src={paw} alt="" draggable={false} style={{ left: x - 17, top: y - 15, rotate: `${turn}deg` }} />)}
        {/* Each mark on a layer of its own, drawn before it is needed: the rough edges take a phone a while, and the blow cannot wait. */}
        <svg aria-hidden="true" width="346" height="492" viewBox="0 0 346 492" class="origin mark" style={{ opacity: has('tokyo') ? 1 : FAINT }}>
              <g {...STAMP} filter={`url(#${id('worn')})`} transform={place('tokyo')} fill="#D3321F">
                <rect x="-140" y="-84" width="280" height="168" rx="27" fill="none" stroke="#D3321F" stroke-width="4.5" /><rect x="-131" y="-75" width="262" height="150" rx="20" fill="none" stroke="#D3321F" stroke-width="1.8" />
                <text y="-22" font-size="52" letter-spacing="2">TOKYO</text><text y="18" font-size="33" letter-spacing="3">JAPAN</text><text y="55" font-size="25" letter-spacing="1">ARRIVAL: {trip.stamps.tokyo}</text>
                <use href={`#${id('jet')}`} transform="translate(-94 4) rotate(-38) scale(1.15)" /><use href={`#${id('jet')}`} transform="translate(94 4) rotate(-142) scale(1.15 -1.15)" />
              </g>
        </svg>
        <svg aria-hidden="true" width="346" height="492" viewBox="0 0 346 492" class="origin mark" style={{ opacity: has('yokohama') ? 1 : FAINT }}>
              <g {...STAMP} filter={`url(#${id('worn')})`} transform={place('yokohama')} fill="#1F4F86">
                <circle r="112" fill="none" stroke="#1F4F86" stroke-width="4.5" /><circle r="104" fill="none" stroke="#1F4F86" stroke-width="1.5" /><circle r="74" fill="none" stroke="#1F4F86" stroke-width="1.5" />
                <text font-size="27" letter-spacing="5"><textPath href={`#${id('top')}`} startOffset="50%" text-anchor="middle">YOKOHAMA</textPath></text>
                <text font-size="19" letter-spacing="2.5"><textPath href={`#${id('low')}`} startOffset="50%" text-anchor="middle">JAPAN · {trip.stamps.yokohama}</textPath></text>
                <g fill="none" stroke="#1F4F86" stroke-width="2.2" stroke-linecap="round"><circle cx="20" cy="-16" r="33" /><circle cx="20" cy="-16" r="27" stroke-width="1.2" /><path d="M20 -49 V17 M-13 -16 H53 M-3.3 -39.3 L43.3 7.3 M43.3 -39.3 L-3.3 7.3" stroke-width="1.3" /><path d="M20 -16 L3 34 M20 -16 L37 34" /></g>
                <path d="M-52 34 V-34 H-47 V-42 H-29 V-34 H-24 V34 Z" /><path d="M-44 -26 V28 M-38 -26 V28 M-32 -26 V28" stroke="#F5F2E3" stroke-width="2" />
                <path d="M-62 40 q7.75 -7 15.5 0 t15.5 0 t15.5 0 t15.5 0 t15.5 0 t15.5 0 t15.5 0 t15.5 0" fill="none" stroke="#1F4F86" stroke-width="2.2" /><path d="M-46 50 q7.75 -7 15.5 0 t15.5 0 t15.5 0 t15.5 0 t15.5 0 t15.5 0" fill="none" stroke="#1F4F86" stroke-width="2.2" />
              </g>
        </svg>
        <div class="stamp-here" style={{ left: m.x - w / 2, top: m.y - h / 2, width: w, height: h, borderRadius: m.round, paddingTop: h * (city === 'tokyo' ? 0.13 : 0.3), transform: `rotate(${m.turn}deg)`, background: `rgba(190,60,40,${s.tool?.over ? 0.1 : 0})`, opacity: current && !has(city) ? 1 : 0 }}>Stamp here</div>
        {/* The blow: ink and dust thrown out from under the wood */}
        {s.auto && has(city) && <i aria-hidden="true" class="blow" style={{ left: m.x - w / 2, top: m.y - h / 2, width: w, height: h, borderRadius: m.round, rotate: `${m.turn}deg` }} />}
      </div>
    </div>
  );
}
