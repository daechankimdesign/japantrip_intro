import { art } from '../art';
import type { Fit } from '../geo';
import { EASE, JET } from '../motion';
import type { State } from '../Reveal';
import type { Trip } from '../trip';

export function Home({ s, tr, fit, trip }: { s: State; tr: (v: string) => string; fit: Fit; trip: Trip }) {
  const here = s.step === 10, h = trip.home;
  return (
    <section aria-hidden={!here} class="fill home" style={{ visibility: here ? 'visible' : 'hidden', opacity: here ? 1 : 0, transition: tr(`opacity .6s, visibility 0s ${here ? 0 : 0.6}s`) }}>
      <img src={art('earth')} alt="" draggable={false} />
      <div class="fill" style={{ background: 'rgba(6,12,28,.34)' }} />
      <div class="home-list" style={{ top: 62 - fit.lift, transform: `translateY(${here ? 0 : 60}px)`, transition: tr(`transform .8s ${EASE}`) }}>
        <h2>Then home</h2>
        <div class="pane flight">
          <div class="flight-top"><span>{h.code}</span><span>{h.date}</span></div>
          <div class="flight-route">
            <div><b>{h.from}</b><span>{h.departs}</span></div>
            <svg aria-hidden="true" width="92" height="30" viewBox="0 0 92 30"><path d="M2 15 H90" stroke="#FFFFFF" stroke-opacity=".4" stroke-width="1" /><path d={JET} fill="#FFFFFF" transform="translate(46 15) scale(.68)" /></svg>
            <div style={{ alignItems: 'flex-end' }}><b>{h.to}</b><span>{h.arrives}</span></div>
          </div>
        </div>
        <div class="pane plan">{trip.plan.map((r) => <div key={r.what}><span>{r.what}</span><span>{r.at}</span></div>)}</div>
        <p class="credits">Map data © OpenStreetMap contributors, Overture Maps Foundation. Imagery © ESA WorldCover 2021, contains modified Copernicus Sentinel data.</p>
      </div>
    </section>
  );
}
