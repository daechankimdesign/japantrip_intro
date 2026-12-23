import { art } from '../art';
import type { Pin, Stop, View } from '../geo';
import { EASE } from '../motion';
import type { Reveal } from '../Reveal';
import { Photo, Stars } from './Places';

const Chevron = ({ up, size, tr }: { up: boolean; size?: number; tr: string }) => (
  <svg aria-hidden="true" width="14" height="14" viewBox="0 0 14 14" style={{ transform: `rotate(${up ? 180 : 0}deg)`, transition: tr }}>
    <path d={size ? 'M2.5 5 L7 9.2 L11.5 5' : 'M2.5 9 L7 4.8 L11.5 9'} fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" />
  </svg>
);

interface Props { app: Reveal; tr: (v: string) => string; view: View; spots: (Pin | Stop)[]; on: Pin | Stop | null; open: boolean; here: boolean; night: boolean; tall: number; label: string; hair: string; ink: string }
let startY = 0, swiped = false;
const TABS: View[] = ['landmarks', 'places', 'food'];
const isStop = (q: Pin | Stop): q is Stop => !('side' in q);
const title = (q: Pin | Stop) => (isStop(q) && q.short) || q.name;

/** The card at the foot of the map: landmarks, places or food, and a list that pulls up. */
export function CityCard({ app, tr, view, spots, on, open, here, night, tall, label, hair, ink }: Props) {
  const pad = { left: open ? 24 : 14, right: open ? 24 : 14, transition: tr(`left .5s ${EASE}, right .5s ${EASE}`) };
  const row = tr(`height .5s ${EASE}, transform .5s ${EASE}`), fade = tr(`opacity .3s, visibility 0s ${open ? 0 : 0.3}s`);
  const track = night ? 'rgba(255,255,255,.12)' : 'rgba(118,118,128,.13)', edge = open ? 0 : 10;
  const line = night ? 'rgba(255,255,255,.18)' : 'rgba(60,60,67,.2)';
  const tap = (fn: () => void) => () => { if (!swiped && here) fn(); };
  const card = night ? (open ? 'rgba(32,36,60,.95)' : 'rgba(36,40,64,.74)') : open ? 'rgba(252,250,245,.96)' : 'rgba(255,255,255,.78)';
  // Landmarks open up in the list. A place closes the list and flies to its tile. A long list scrolls inside the card.
  const marks = view === 'landmarks', chrome = 88 + 38 + 24 + 38, need = 54 * spots.length + (on && marks ? 70 : 0), rows = Math.min(need, tall - chrome);
  const height = open ? chrome + rows : 204;

  return (
    <div
      class="card" onPointerDown={(e) => { startY = e.clientY; swiped = false; }}
      onPointerUp={(e) => { const dy = e.clientY - startY; swiped = Math.abs(dy) > 28; if (swiped && here) app.setList(dy < 0); }}
      style={{
        left: edge, right: edge, bottom: edge, height, pointerEvents: here ? 'auto' : 'none', color: label, background: card,
        borderRadius: open ? '34px 34px 0px 0px' : '34px 34px 34px 34px', boxShadow: `0 10px 34px rgba(20,24,44,.18), inset 0 0 0 .5px ${hair}`,
        transition: tr(['height', 'left', 'right', 'bottom', 'border-radius'].map((p) => `${p} .5s ${EASE}`).join(', ') + `, ${ink}`),
      }}
    >
      <div aria-hidden="true" class="grabber" />
      <div class="switch" style={{ ...pad, top: 18 }}>
        <div class="fill" style={{ borderRadius: 22, background: track, transition: tr(ink) }}>
          <div class="thumb" style={{ background: night ? 'rgba(255,255,255,.24)' : '#FFFFFF', transform: `translateX(${TABS.indexOf(view) * 100}%)`, transition: tr(`transform .45s ${EASE}, background .8s`) }} />
          {([['landmarks', 'Landmarks', 'M8 1.5 L14 5.5 H2 Z M3.6 7.5 V12 M8 7.5 V12 M12.4 7.5 V12 M2 14.2 H14'], ['places', 'Places', 'M8 14.6 C4.6 10.9 3 8.6 3 6.4 A5 5 0 0 1 13 6.4 C13 8.6 11.4 10.9 8 14.6 Z M8 4.7 a1.7 1.7 0 1 0 .01 0'], ['food', 'Food', 'M4 1.8 V5.2 A2 2 0 0 0 8 5.2 V1.8 M6 1.8 V14.4 M12 14.4 V1.8 C10.4 2.8 9.9 5 9.9 8.6 H12']] as const).map(([v, name, d], i) => (
            <button key={v} type="button" aria-pressed={view === v} style={{ left: `${(i * 100) / 3}%` }} onClick={tap(() => app.show(v))}>
              <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16"><path d={d} fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" /></svg>{name}
            </button>
          ))}
        </div>
      </div>
      <div class="card-body" style={pad}>
        <button type="button" class="card-head" aria-expanded={open} onClick={tap(() => app.setList(!open))} style={{ height: open ? 38 : 56, transition: row }}>
          <span aria-live="polite" class="card-title">
            <span>{on && !open ? title(on) : `${spots.length} ${marks ? 'landmarks' : night ? 'places to eat' : 'places to go'}`}</span>
            {!open && <span>{on ? (isStop(on) ? [on.open, on.price] : [on.side, on.about]).filter(Boolean).join(' · ') : spots.map(title).join(', ')}</span>}
          </span>
          <span class="card-chevron" style={{ background: track }}><Chevron up={open} tr={row} /></span>
        </button>
        <div aria-hidden={!open} class="rows" style={{ height: rows, touchAction: need > rows ? 'pan-y' : 'none', visibility: open ? 'visible' : 'hidden', opacity: open ? 1 : 0, transition: fade }}>
          {spots.map((q, k) => {
            const mine = on === q;
            return isStop(q) ? (
                <div key={q.id} class="row" style={{ height: 54 }}>
                  <div class="row-line" style={{ background: line, left: 74 }} />
                  <button type="button" class="row-stop" onClick={tap(() => { app.fly(k + 1); app.setList(false); })}>
                    <Photo stop={q} wanted={open} />
                    <span class="row-two"><span>{q.name}</span><span>{q.open}</span></span>
                    <Stars stop={q} small />
                  </button>
                </div>
              ) : (
              <div key={q.id} class="row" style={{ height: mine ? 124 : 54, transition: row }}>
                <div class="row-line" style={{ background: line }} />
                <button type="button" aria-expanded={mine} onClick={tap(() => app.fly(mine ? null : k + 1))}>
                  <span aria-hidden="true" class="row-icon"><img src={art(q.id)} alt="" draggable={false} style={{ top: -13 }} /></span>
                  <span class="row-name">{q.name}</span>
                  <span class="row-side">{q.side}</span>
                  <span class="row-chevron"><Chevron up={mine} size={1} tr={row} /></span>
                </button>
                <div class="row-more" aria-hidden={!mine} style={{ visibility: open && mine ? 'visible' : 'hidden', opacity: mine ? 1 : 0, transition: fade }}>
                  <p>{q.about}</p>
                  {q.station && <div><span>Nearest station</span><span>{q.station}</span></div>}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
