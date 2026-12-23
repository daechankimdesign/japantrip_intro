import { art } from '../art';
import type { Pin } from '../geo';
import { EASE } from '../motion';
import type { Reveal } from '../Reveal';

const Chevron = ({ up, size, tr }: { up: boolean; size?: number; tr: string }) => (
  <svg aria-hidden="true" width="14" height="14" viewBox="0 0 14 14" style={{ transform: `rotate(${up ? 180 : 0}deg)`, transition: tr }}>
    <path d={size ? 'M2.5 5 L7 9.2 L11.5 5' : 'M2.5 9 L7 4.8 L11.5 9'} fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" />
  </svg>
);

interface Props { app: Reveal; tr: (v: string) => string; spots: Pin[]; on: Pin | null; open: boolean; here: boolean; night: boolean; day: number; label: string; hair: string; ink: string }
let startY = 0, swiped = false;

/** The card at the foot of the map: day or night, and a list that pulls up. */
export function CityCard({ app, tr, spots, on, open, here, night, day, label, hair, ink }: Props) {
  const pad = { left: open ? 24 : 14, right: open ? 24 : 14, transition: tr(`left .5s ${EASE}, right .5s ${EASE}`) };
  const row = tr(`height .5s ${EASE}, transform .5s ${EASE}`), fade = tr(`opacity .3s, visibility 0s ${open ? 0 : 0.3}s`);
  const track = night ? 'rgba(255,255,255,.12)' : 'rgba(118,118,128,.13)', edge = open ? 0 : 10;
  const line = night ? 'rgba(255,255,255,.18)' : 'rgba(60,60,67,.2)';
  const tap = (fn: () => void) => () => { if (!swiped && here) fn(); };
  const card = night ? (open ? 'rgba(32,36,60,.95)' : 'rgba(36,40,64,.74)') : open ? 'rgba(252,250,245,.96)' : 'rgba(255,255,255,.78)';
  const height = open ? 88 + 38 + 24 + 54 * spots.length + (on ? 70 : 0) + 38 : 204;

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
          <div class="thumb" style={{ background: night ? 'rgba(255,255,255,.24)' : '#FFFFFF', transform: `translateX(${night ? 100 : 0}%)`, transition: tr(`transform .45s ${EASE}, background .8s`) }} />
          <button type="button" aria-pressed={!night} onClick={tap(() => { if (night) app.go(day, true); })}>
            <svg aria-hidden="true" width="17" height="17" viewBox="0 0 17 17"><circle cx="8.5" cy="8.5" r="3.2" fill="none" stroke="currentColor" stroke-width="1.4" /><path d="M8.5 1.2 V2.8 M8.5 14.2 V15.8 M1.2 8.5 H2.8 M14.2 8.5 H15.8 M3.3 3.3 L4.5 4.5 M12.5 12.5 L13.7 13.7 M13.7 3.3 L12.5 4.5 M4.5 12.5 L3.3 13.7" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" /></svg>Places
          </button>
          <button type="button" aria-pressed={night} style={{ left: 'auto', right: 0 }} onClick={tap(() => { if (!night) app.go(day + 1, true); })}>
            <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16"><path d="M13.5 9.8 A6 6 0 1 1 6.2 2.5 A4.8 4.8 0 0 0 13.5 9.8 Z" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round" /></svg>Food
          </button>
        </div>
      </div>
      <div class="card-body" style={pad}>
        <button type="button" class="card-head" aria-expanded={open} onClick={tap(() => app.setList(!open))} style={{ height: open ? 38 : 56, transition: row }}>
          <span aria-live="polite" class="card-title">
            <span>{on && !open ? on.name : `${spots.length} places to ${night ? 'eat' : 'go'}`}</span>
            {!open && <span>{on ? [on.side, on.about].filter(Boolean).join(' · ') : spots.map((q) => q.name).join(', ')}</span>}
          </span>
          <span class="card-chevron" style={{ background: track }}><Chevron up={open} tr={row} /></span>
        </button>
        <div aria-hidden={!open} style={{ visibility: open ? 'visible' : 'hidden', opacity: open ? 1 : 0, transition: fade }}>
          {spots.map((q, k) => {
            const mine = on === q;
            return (
              <div key={q.id} class="row" style={{ height: mine ? 124 : 54, transition: row }}>
                <div class="row-line" style={{ background: line }} />
                <button type="button" aria-expanded={mine} onClick={tap(() => app.fly(mine ? null : k + 1))}>
                  <span aria-hidden="true" class="row-icon"><img src={art(q.id)} alt="" draggable={false} style={{ top: q.id === 'sushi' || q.id === 'yakitori' ? -16 : -13 }} /></span>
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
