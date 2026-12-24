import { useEffect, useState } from 'preact/hooks';
import house from '../friends/house.webp';
import type { City, Fit } from '../geo';
import { EASE, FAINT, JET } from '../motion';
import type { Reveal, State } from '../Reveal';
import { ticketPdf } from '../pdf';
import type { Ticket, Trip } from '../trip';
import { Itinerary } from './Itinerary';
import { Narita } from './Narita';

/** The itinerary as a PDF, made as soon as the page has come to rest, so that a tap saves it at once. */
function Download({ ticket, here }: { ticket: Ticket; here: boolean }) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    if (!here) return;
    let on = true, made = '';
    const later = window.setTimeout(() => ticketPdf(ticket).then((pdf) => { if (on) setUrl(made = URL.createObjectURL(pdf)); }).catch(() => {}), 1100);
    return () => { on = false; clearTimeout(later); if (made) URL.revokeObjectURL(made); setUrl(''); };
  }, [here, ticket]);
  return (
    <a class="download" href={url || undefined} download="Jeju-Air-itinerary.pdf" aria-disabled={!url}>
      Download itinerary<span>PDF</span>
      <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16"><path d="M8 2 V10.4 M4.4 7 L8 10.6 L11.6 7 M2.6 13.6 H13.4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" /></svg>
    </a>
  );
}

interface Props { app: Reveal; s: State; tr: (v: string) => string; fit: Fit; trip: Trip; cities: City[] }
/** The last two pages: the days as they could go, and the flight home, both on the paper of the day maps. */
export function Home({ app, s, tr, fit, trip, cities }: Props) {
  // Between the two comes the ticket home (ReturnTicket.tsx), on the same paper.
  const plan = s.step === 10, here = s.step === 12, on = s.step >= 10, h = trip.home;
  // The days are drawn while she still looks at the last map, too faint to see.
  const [primed, prime] = useState(false), last = s.step === 9;
  useEffect(() => {
    if (!last) return prime(false);
    const t = window.setTimeout(() => prime(true), 2600);
    return () => clearTimeout(t);
  }, [last]);
  const page = (up: boolean) => ({ visibility: up ? 'visible' : 'hidden', opacity: up ? 1 : 0, transition: tr(`opacity ${up ? '.45s .15s' : '.25s'}, visibility 0s ${up ? 0 : 0.25}s`) });
  const times = <ul class="plan">{trip.plan.map((r) => <li key={r.what}><span>{r.what}</span><span>{r.at}</span></li>)}</ul>;
  return (
    <section aria-hidden={!plan && !here} inert={!on || s.sheet} class="fill home" style={{ visibility: on || primed ? 'visible' : 'hidden', opacity: on ? 1 : primed ? FAINT : 0, transition: tr(primed && last ? 'none' : `opacity .6s, visibility 0s ${on ? 0 : 0.6}s`) }}>
      <div class="fill" inert={!plan} style={page(plan || primed)}><Itinerary here={plan} soon={primed} fit={fit} trip={trip} cities={cities} /></div>
      <div class="fill" inert={!here} style={page(here)}>
      <button type="button" class="back again" onClick={app.restart} aria-label="Start again from the beginning" style={{ top: 61 - fit.lift }}>
        <svg aria-hidden="true" width="22" height="22" viewBox="0 0 22 22"><path d="M17.8 11 A6.8 6.8 0 1 1 15.4 5.8 M15.9 2.4 V6.3 H12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" /></svg>
      </button>
      <div class="home-list" style={{ top: 62 - fit.lift, transform: `translateY(${here ? 0 : 60}px)`, transition: tr(`transform .8s ${EASE}`) }}>
        <h2>Heading home</h2>
        {/* On the top edge of the first card */}
        <img class="friend" src={house} alt="" draggable={false} />
        <div class="pane flight">
          <div class="flight-top"><span>{h.code}</span><span>{h.date}</span></div>
          <div class="flight-route">
            <div><b>{h.from}</b><span>{h.departs}</span></div>
            <svg aria-hidden="true" width="92" height="30" viewBox="0 0 92 30"><path d="M2 15 H90" stroke="#1C1C1E" stroke-opacity=".22" stroke-width="1" /><path d={JET} fill="#FF5000" transform="translate(46 15) scale(.68)" /></svg>
            <div style={{ alignItems: 'flex-end' }}><b>{h.to}</b><span>{h.arrives}</span></div>
          </div>
          {trip.ticket && <Download ticket={trip.ticket} here={here} />}
        </div>
        {/* As tall as the phone leaves room for */}
        {h.from === 'NRT' ? <Narita terminal={h.terminal} height={Math.max(64, Math.min(214, fit.h - (trip.ticket ? 600 : 552) + fit.lift))}>{times}</Narita> : <div class="pane">{times}</div>}
      </div>
      </div>
    </section>
  );
}
