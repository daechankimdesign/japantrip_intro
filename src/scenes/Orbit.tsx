import type { CSSProperties } from 'preact';
import { art } from '../art';
import { orbitAt, type Fit } from '../geo';
import { EASE } from '../motion';
import type { State } from '../Reveal';

const ROUTE = 'M76 426 C 140 338 282 344 347 461';
interface Props { s: State; tr: (v: string) => string; fit: Fit; box: CSSProperties; down: number; pulled: number; falling: (e: number) => string }

/** Korea and Japan from orbit: the camera starts over Seoul and pulls back as the plane crosses. */
export function Orbit({ s, tr, fit, box, down, pulled, falling }: Props) {
  const { step, wide } = s, here = step === 2;
  if (step > 5) return null;
  const e = step >= 5 ? 1 : step === 4 ? pulled : 0, shown = wide && here;
  const visible = (step >= 2 && step <= 4) || (step < 2 && s.torn);
  const label = { opacity: shown ? 1 : 0, transition: tr(here ? `opacity .5s 4.1s, transform .6s 4.1s ${EASE}` : 'opacity .2s') };
  const rise = `translateY(${wide ? 0 : 10}px)`;
  // Only the pull-back is animated. Going in close happens unseen, behind the ticket.
  const out = (v: string) => (wide ? tr(v) : 'none');

  return (
    <section aria-hidden={!here} class="fill" style={{ visibility: visible ? 'visible' : 'hidden', transition: tr(step === 5 && s.dive ? 'visibility 0s 1.2s' : 'none') }}>
      <div class="origin" style={box}>
        <div class="origin art" style={{ transform: orbitAt(e), transition: tr(falling(step >= 5 ? 1 : 0)) }}>
          <div class="origin art" style={{ transform: wide || step > 2 ? 'translate(0px, 0px) scale(1)' : 'translate(-185px, -1708px) scale(5)', transition: out('transform 3.6s cubic-bezier(.6,0,.12,1)') }}>
            <img src={art('earth')} alt="Korea and Japan seen from orbit" draggable={false} class="origin art" />
            <img src={art('near')} alt="" draggable={false} style={{ position: 'absolute', left: 16, top: 320, width: 140, height: 210 }} />
            <svg aria-hidden="true" width="390" height="844" viewBox="0 0 390 844" class="origin" style={{ overflow: 'visible', opacity: step > 4 || down ? 0 : 1, transition: 'opacity .25s' }}>
              <path d={ROUTE} fill="none" stroke="#FFFFFF" stroke-opacity=".9" stroke-width="1.4" stroke-linecap="round" pathLength={100} stroke-dasharray="100 100" stroke-dashoffset={wide ? 0 : 100} style={{ transition: out('stroke-dashoffset 3.2s 1s cubic-bezier(.45,0,.3,1)') }} />
              <circle cx="76" cy="426" r="2.6" fill="#FFFFFF" />
              <g style={label}><circle cx="347" cy="461" r="9" fill="#FFFFFF" fill-opacity=".28" /><circle cx="347" cy="461" r="3.6" fill="#FFFFFF" /><path d="M347 466 V 512" stroke="#FFFFFF" stroke-opacity=".7" stroke-width="1" /></g>
            </svg>
            <svg aria-hidden="true" class="plane" width="30" height="30" viewBox="-22 -22 44 44" style={{ offsetPath: `path('${ROUTE}')`, offsetDistance: wide ? '100%' : '0%', opacity: wide && s.live ? 0 : 1, transition: out('offset-distance 3.2s 1s cubic-bezier(.45,0,.3,1), opacity .4s 4.1s') }}>
              <defs><linearGradient id="wing" x1="0" y1="-1" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF" /><stop offset=".5" stop-color="#E3E8EF" /><stop offset="1" stop-color="#C5CDD9" /></linearGradient></defs>
              <path d="M6 -2 L-5 -18 L-8.5 -18.6 L-4 -2 Z M6 2 L-5 18 L-8.5 18.6 L-4 2 Z M-14 -1 L-18.5 -7 L-20.4 -7.2 L-18.4 -1 Z M-14 1 L-18.5 7 L-20.4 7.2 L-18.4 1 Z" fill="url(#wing)" />
              <path d="M3.4 -8.2 h4.2 v2.3 h-4.2 Z M3.4 5.9 h4.2 v2.3 h-4.2 Z" fill="#8E99AB" />
              <path d="M20 0 C20 -1.8 16 -2.7 11 -2.7 L-14 -2 C-18 -1.6 -21 -.6 -21 0 C-21 .6 -18 1.6 -14 2 L11 2.7 C16 2.7 20 1.8 20 0 Z" fill="#FFFFFF" />
              <path d="M17.2 -1.3 C18.2 -.9 18.6 -.4 18.6 0 C18.6 .4 18.2 .9 17.2 1.3 Z" fill="#46536A" /><path d="M-21 0 H-12" stroke="#B9C2CF" stroke-width="1" />
            </svg>
          </div>
        </div>
        <div class="seoul" style={label}>Seoul</div>
        <div class="stops glass-dark" style={{ ...label, transform: rise }}>
          <div><span>Tokyo</span><span lang="ja">東京</span></div>
          <div><span>Yokohama</span><span lang="ja">横浜</span></div>
        </div>
      </div>
      <div class="head on-dark" style={{ top: 68 - fit.lift, opacity: shown ? 1 : 0, transform: rise, transition: tr(step < 3 ? `opacity .8s 3s, transform .8s 3s ${EASE}` : 'opacity .2s') }}>
        <h1>Seoul to&nbsp;Tokyo</h1>
        <p>Then on to Yokohama.</p>
      </div>
    </section>
  );
}
