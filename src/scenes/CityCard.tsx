import type { ComponentChildren, JSX } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import bird from '../friends/bird.webp?inline';
import { art } from '../art';
import { CARD, LIST } from '../geo';
import type { Pin, Stop, View } from '../geo';
import { EASE } from '../motion';
import type { NIGHT } from '../night';
import type { Reveal } from '../Reveal';
import { Photo, Stars } from './Places';

interface Props { app: Reveal; tr: (v: string) => string; view: View; spots: (Pin | Stop)[]; /** "Sat 20 Feb" and so on. */ days: string[]; on: Pin | Stop | null; here: boolean; /** The most height the list may take, and the open place, which may cover the map up to the title. */ tall: number; most: number; night: boolean; /** The city's colours by night. */ hue: (typeof NIGHT)['tokyo']; label: string; hair: string; ink: string; turn: string; /** Told how tall the list or the open place is, and how tall it is when small. */ sized: (short: number, room: number) => void }
const TABS: [View, string, string][] = [
  ['landmarks', 'Landmarks', 'M8 1.5 L14 5.5 H2 Z M3.6 7.5 V12 M8 7.5 V12 M12.4 7.5 V12 M2 14.2 H14'],
  ['places', 'Places', 'M8 14.6 C4.6 10.9 3 8.6 3 6.4 A5 5 0 0 1 13 6.4 C13 8.6 11.4 10.9 8 14.6 Z M8 4.7 a1.7 1.7 0 1 0 .01 0'],
  ['food', 'Food', 'M4 1.8 V5.2 A2 2 0 0 0 8 5.2 V1.8 M6 1.8 V14.4 M12 14.4 V1.8 C10.4 2.8 9.9 5 9.9 8.6 H12'],
];
const isStop = (q: Pin | Stop): q is Stop => !('side' in q);
/** The line under a name in the list. What it is; when it opens and what it costs is inside. */
const facts = (q: Pin | Stop) => (isStop(q) ? [q.about || q.kind] : [q.side, q.about]).filter(Boolean).join(' · ');

type Scroller = Pick<JSX.HTMLAttributes<HTMLDivElement>, 'onWheel' | 'onTouchStart' | 'onTouchMove'>;
/** This leaves the page. */
const Out = () => <svg aria-hidden="true" width="11" height="11" viewBox="0 0 11 11"><path d="M2 9 L9 2 M3.6 2 H9 V7.4" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" /></svg>;
/** The days of the trip, each open or shut, from "Sat 20 Feb" and "Sun 21 and Mon 22 Feb". Null when either is not written as dates. */
function week(days: string[], closed = '') {
  const all = days.map((d) => /^(\S+) (\d{1,2}) (\S+)$/.exec(d)), shut: string[] = closed.match(/\d+/g) ?? [];
  if (!all.length || all.some((d) => !d) || (closed && !shut.length)) return null;
  return all.map((d) => ({ whole: d![0], day: d![1], date: d![2], shut: shut.includes(d![2]) }));
}
function Days({ all, soft, night }: { all: NonNullable<ReturnType<typeof week>>; soft: string; night: boolean }) {
  return (
    <ul class="days" aria-label="Open on">
      {all.map((d) => (
        <li key={d.whole} class={[d.shut && 'shut', d.day === 'Sun' && 'sun', night && 'by-night'].filter(Boolean).join(' ')} style={{ background: d.shut ? 'transparent' : soft, boxShadow: d.shut ? `inset 0 0 0 1px ${soft}` : undefined }}>
          <span class="unseen">{`${d.whole}, ${d.shut ? 'closed' : 'open'}`}</span>
          <span aria-hidden="true">{d.day}</span><b aria-hidden="true">{d.date}</b>
        </li>
      ))}
    </ul>
  );
}

/** Everything there is to know about one place. */
function Details({ q, days, soft, line, night, room, grow, full, setFull, scroll, grown, more, toggle, back }: { q: Pin | Stop; days: string[]; soft: string; line: string; night: boolean; room: number; grow: string; full: number; setFull: (px: number) => void; scroll: Scroller; grown: boolean; more: boolean; toggle: (open: boolean) => void; back: () => void }) {
  const stop = isStop(q) ? q : null, daily = q.open === 'Open all four days', dates = stop || q.closed || daily ? week(days, q.closed) : null, box = useRef<HTMLDivElement>(null), from = useRef(0), pulled = useRef(false), all = useRef<HTMLDivElement>(null);
  const map = q.address && `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([q.local || q.name, q.address].join(' '))}`;
  useLayoutEffect(() => { box.current!.scrollTop = 0; setFull(all.current!.offsetHeight); }, [q.id]);
  const rows: [string, ComponentChildren][] = [
    ['Try', q.order], ['Price', q.price], ['Payment', q.pay], ['Booking', q.book], ['Station', q.station],
    ['Address', map && <><span lang="ja">{q.address}</span><a href={map} target="_blank" rel="noopener" aria-label={`Open ${q.name} in Google Maps`}>Open in Maps<Out /></a></>],
    ['Website', q.site && <a href={q.site} target="_blank" rel="noopener">{q.site.replace(/^https?:\/\/(www\.)?/, '').split('/')[0]}<Out /></a>],
  ];
  return (
    <>
      <div class="detail-head">
        <div class="detail-name"><h3>{q.name}</h3>{q.local && <span lang="ja">{q.local}</span>}</div>
        {/* The whole top of the card opens it, by a tap or a pull. */}
        {more && (
          <button type="button" class="detail-pull" aria-expanded={grown} aria-label={`${grown ? 'Show less' : 'Show more'} about ${q.name}`}
            onTouchStart={(e) => { from.current = e.touches[0].clientY; pulled.current = false; }}
            onTouchMove={(e) => { const by = from.current - e.touches[0].clientY; if (Math.abs(by) > 12) { pulled.current = true; toggle(by > 0); } }}
            onTouchEnd={() => { setTimeout(() => { pulled.current = false; }, 350); }}
            onClick={() => { if (!pulled.current) toggle(!grown); }}><i /></button>
        )}
        <button type="button" class="detail-close" onClick={back} aria-label={`Close ${q.name}`} style={{ background: soft }}>
          <svg aria-hidden="true" width="14" height="14" viewBox="0 0 14 14"><path d="M2 2 L12 12 M12 2 L2 12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" /></svg>
        </button>
      </div>
      <div class={`detail${room + FREE < full ? ' more' : ''}`} ref={box} style={{ height: room + FREE, transition: grow }} {...scroll} onClick={(e) => { if (more && !grown && !(e.target as Element).closest('a')) toggle(true); }}>
        <div ref={all}>
          <div class="detail-top">
            <div class="detail-facts">
              {stop && <Stars stop={stop} />}
              {q.about && <p>{q.about}</p>}
              {dates ? <Days all={dates} soft={soft} night={night} /> : q.closed && <p style={{ color: night ? 'var(--red-dark)' : 'var(--red)' }}>Closed {q.closed}</p>}
              {q.open && (dates ? !daily : !q.closed) && <p>{q.open}</p>}
              {!stop && (q as Pin).side && <p>{(q as Pin).side}</p>}
            </div>
          </div>
          {q.note && <p class="detail-note">{q.note}</p>}
          {rows.some(([, v]) => v) && <dl class="detail-rows">{rows.map(([k, v]) => v && <div key={k} style={{ borderColor: line }}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>}
        </div>
      </div>
    </>
  );
}

/** The list shows this much of itself until she scrolls it, and each row is this tall. An open place takes
    no more: its picture is on the map. It has no button under it, so its words run on through that space, `FREE`, to the foot of the card. */
const SHORT = LIST, ROW = 54, FREE = CARD - 10 - 66 - LIST;
/** The card at the foot of the map: landmarks, places or food, and the list of them. Scrolling the list makes the card
    grow; pulling down from its top makes it small again. Once a place is open, the card is about that place. */
export function CityCard({ app, tr, view, spots, days, on, here, tall, most, night, hue, label, hair, ink, turn, sized }: Props) {
  const list = useRef<HTMLDivElement>(null), n = on ? spots.indexOf(on) : -1;
  // Coming back from a place, the list still shows it.
  useEffect(() => {
    const el = list.current, row = el?.children[n] as HTMLElement | undefined;
    if (el && row) el.scrollTo({ top: row.offsetTop - (el.clientHeight - row.offsetHeight) / 2 });
  }, [n]);
  useEffect(() => { list.current?.scrollTo({ top: 0 }); }, [view]);
  const [grown, setGrown] = useState(false), touch = useRef({ y: 0, top: false });
  useEffect(() => { setGrown(false); }, [!!on, here]);
  // `by`: how far the finger or the wheel moves the list. Only she makes it grow, not the list finding its own place.
  const pull = (by: number, top: boolean) => { if (by > 6) setGrown(true); else if (by < -6 && top) setGrown(false); };
  const scroll: Scroller = {
    onWheel: (e) => pull(e.deltaY, e.currentTarget.scrollTop <= 0),
    onTouchStart: (e) => { touch.current = { y: e.touches[0].clientY, top: e.currentTarget.scrollTop <= 0 }; },
    onTouchMove: (e) => pull(touch.current.y - e.touches[0].clientY, touch.current.top && e.currentTarget.scrollTop <= 0),
  };
  const [full, setFull] = useState(0);
  const short = SHORT, long = Math.max(short, on ? Math.min(most, full - FREE) : Math.min(tall, spots.length * ROW + 4)), room = grown ? long : short, grow = `height .45s ${EASE}`;
  useLayoutEffect(() => sized(short, room), [short, room]);
  const last = useRef<Pin | Stop | null>(null);
  if (on) last.current = on;
  const panel = (up: boolean, from: number) => ({ opacity: up ? 1 : 0, visibility: up ? 'visible' : 'hidden', transform: `translateX(${up ? 0 : from}px)`, transition: tr(`transform .4s ${EASE}, opacity ${up ? '.25s .08s' : '.15s'}, visibility 0s ${up ? 0 : 0.3}s`) });
  const line = night ? hue.line : 'rgba(60,60,67,.16)', track = night ? hue.track : 'rgba(118,118,128,.13)';

  const size = CARD - 10 - SHORT + room, perched = here && view === 'landmarks' && !night && !on && !grown && app.city() === 'tokyo';
  return (
    <>
    {/* Sits on the card by day in Tokyo, while it is small and no place is open. */}
    <img class="friend" src={bird} alt="" draggable={false} style={{ right: 32, bottom: size + 7, width: 40, opacity: perched ? 1 : 0, transition: tr(`opacity ${perched ? '.3s .4s' : '.15s'}`) }} />
    <div class="card" style={{ pointerEvents: here ? 'auto' : 'none', color: label, background: night ? hue.card : 'rgba(255,255,255,.82)', boxShadow: `0 10px 34px rgba(20,24,44,.18), inset 0 0 0 .5px ${hair}`, height: size, transition: tr(`${ink}, ${grow}`) }}>
      <div class="panel" inert={!!on} style={panel(!on, -24)}>
      <div class="switch" style={{ background: track, transition: tr(ink) }}>
        <div class="thumb" style={{ background: night ? hue.thumb : '#FFFFFF', transform: `translateX(${TABS.findIndex(([v]) => v === view) * 100}%)`, transition: tr(`transform .45s ${EASE}, background ${turn}`) }} />
        {TABS.map(([v, name, d], i) => (
          <button key={v} type="button" aria-pressed={view === v} style={{ left: `${(i * 100) / 3}%` }} onClick={() => { if (here) app.show(v); }}>
            <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16"><path d={d} fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" /></svg>{name}
          </button>
        ))}
      </div>
        <div class={`rows${room < spots.length * ROW ? ' more' : ''}`} ref={list} style={{ height: room, transition: tr(grow) }}
          {...scroll}
          role="list" aria-label={{ landmarks: 'Sights to see', places: 'Places to explore', food: 'Good things to eat' }[view]}>
          {spots.map((q, k) => (
            <div key={q.id} role="listitem" class="row" style={{ borderColor: line }}>
              <button type="button" aria-pressed={on === q} onClick={() => { if (here) app.fly(on === q ? null : k + 1); }} style={{ background: on === q ? track : 'transparent' }}>
                {isStop(q) ? <Photo stop={q} wanted={here} /> : <span aria-hidden="true" class="row-icon"><img src={art(q.id)} alt="" draggable={false} /></span>}
                <span class="row-two"><span>{q.name}</span>{facts(q) && <span>{facts(q)}</span>}</span>
                {isStop(q) && <Stars stop={q} small />}
              </button>
            </div>
          ))}
        </div>
      </div>
      {last.current && <div class="panel" inert={!on} style={panel(!!on, 24)}><Details q={last.current} days={days} soft={track} line={line} room={room} grow={tr(grow)} full={full} setFull={setFull} scroll={scroll} grown={grown} more={long > short + 8} toggle={setGrown} night={night} back={() => { if (here) app.zoomOut(); }} /></div>}
    </div>
    </>
  );
}
