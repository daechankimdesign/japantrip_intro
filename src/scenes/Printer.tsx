import type { Fit } from '../geo';
import { JET } from '../motion';
import type { Drag, Reveal, State } from '../Reveal';
import type { Trip } from '../trip';

/** The stub: its size, and how far it is pulled before the paper gives. */
export const STUB = { w: 306, gives: 54 };

// Small teeth where the stub tears off, shared by both edges.
let teeth = '', back = '';
for (let x = 0; x <= STUB.w; x += 4.5) {
  const y = Math.round(x / 4.5) % 2 ? 1.8 : 0;
  teeth += `${x ? 'L' : ''}${x} ${y}`;
  back = `L${x} ${300 + y}${back}`;
}
const EDGE_STUB = `M${teeth}L306 2V130Q306 146 290 146H16Q0 146 0 130Z`, EDGE_BODY = `M0 -30H306V300${back}Z`;
let bars = '';
for (let i = 0, x = 20; ; i++) {
  const w = [1.4, 2.6, 1.4, 4, 2, 1.4, 3.2][(i * 5 + (i >> 2)) % 7];
  if (x + w > 286) break;
  bars += `M${x.toFixed(1)} 64h${w}v58h-${w}z`;
  x += w + [1.6, 2.4, 1.6, 3.4, 1.8][(i * 3 + (i >> 1)) % 5];
}

/** Until it gives, the stub hinges on its far corner. After that it hangs from the fingertip. */
function stubAt(g: Drag) {
  const right = g.gx > STUB.w / 2, px = right ? 0 : STUB.w, lever = Math.max(90, Math.abs(g.gx - px));
  const a = Math.atan2(Math.max(0, Math.min(g.dy, STUB.gives)), lever) * (right ? 1 : -1), c = Math.cos(a), n = Math.sin(a);
  const [x, y, dx, dy] = g.free ? [g.gx, g.gy, g.dx, g.dy] : [px, 4, 0, 0];
  return `translate(${(x + dx - x * c + y * n).toFixed(1)}px, ${(y + dy - x * n - y * c).toFixed(1)}px) rotate(${((a * 180) / Math.PI).toFixed(2)}deg)`;
}

interface Props { app: Reveal; s: State; tr: (v: string) => string; fit: Fit; trip: Trip }
export function Printer({ app, s, tr, fit, trip }: Props) {
  const { step, drag, torn } = s, gone = step > 1, t = trip.there, lamp = step === 0 ? '#34C759' : '#FF9F0A';
  return (
    <section aria-hidden={gone} class="fill printer" style={{ visibility: gone ? 'hidden' : 'visible', opacity: gone ? 0 : 1, transition: tr('opacity .5s, visibility 0s .5s') }}>
      <div class="fill" style={{ top: -fit.lift }}>
        <div class="intro" style={{ opacity: step === 0 ? 1 : 0 }}>
          <h1>You’re going to&nbsp;Japan</h1>
          <p>Your ticket is ready to print.</p>
        </div>
        <div class="machine">
          <div class="readout"><span aria-live="polite">{s.waiting ? 'One moment' : step === 0 ? 'Ready to print' : 'Tear along the line'}</span><span aria-hidden="true" class="lamp" style={{ background: lamp, boxShadow: `0 0 8px ${lamp}` }} /></div>
          <div aria-hidden="true" class="slot" />
        </div>
        {/* The ticket comes out of the slot and hangs over its lower lip */}
        <div class="feed">
          <div class="ticket" style={{ transform: `translateY(${step === 0 ? -470 : 0}px)`, transition: tr('transform 2.8s steps(40, end)') }} aria-hidden={step === 0}>
            <div class="ticket-body">
              <svg aria-hidden="true" width="306" height="306" viewBox="0 0 306 306" class="origin" style={{ overflow: 'visible' }}>
                <defs><linearGradient id="paper" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFFFFF" /><stop offset="1" stop-color="#FAF9F5" /></linearGradient></defs>
                <path d={EDGE_BODY} fill="url(#paper)" />
                <path d="M0 10 H306 V58 H0 Z" fill="#1D2B55" />
                <path d="M126 128 H180" stroke="#1D2B55" stroke-opacity=".35" stroke-width="1" />
                <path d={JET} fill="#1D2B55" stroke="#FFFFFF" stroke-width="5" paint-order="stroke" transform="translate(153 128) scale(.62)" />
                <path d="M20 198.5 H286" stroke="#1D2B55" stroke-opacity=".16" stroke-width="1" />
              </svg>
              <div class="ticket-top"><span>Boarding pass</span><span>1 of 1</span></div>
              <div class="airport" style={{ left: 20 }}><small>From</small><b>{t.from}</b><span>{t.fromCity}</span></div>
              <div class="airport" style={{ right: 20, alignItems: 'flex-end' }}><small>To</small><b>{t.to}</b><span>{t.toCity}</span></div>
              <div class="ticket-facts"><div><small>Passenger</small><span>{trip.passenger}</span></div><div><small>Date</small><span>{t.date}</span></div></div>
            </div>
            <div
              class="stub" role="button" tabIndex={step === 1 ? 0 : -1} aria-label="Tear off the stub"
              onPointerDown={app.stubDown} onPointerMove={app.stubMove} onPointerUp={app.stubUp} onPointerCancel={app.stubUp}
              onKeyDown={(e) => { if (step === 1 && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); app.next(); } }}
              style={{
                transform: torn ? 'translate(60px, 620px) rotate(30deg)' : drag ? stubAt(drag) : 'translate(0px, 0px) rotate(0deg)',
                transition: s.held ? (drag?.free ? 'transform .06s linear' : 'none') : tr(torn ? 'transform .75s cubic-bezier(.5,0,.9,.5)' : 'transform .45s cubic-bezier(.3,1.5,.5,1)'),
              }}
            >
              <svg aria-hidden="true" width="306" height="146" viewBox="0 0 306 146" class="origin" style={{ overflow: 'visible' }}>
                <path d={EDGE_STUB} fill="url(#paper)" /><path d={bars} fill="#1D2B55" />
              </svg>
              <div class="stub-text"><span>Pull down to tear</span><svg aria-hidden="true" class="nudge" width="18" height="18" viewBox="0 0 18 18"><path d="M9 3 V15 M4 10 L9 15 L14 10" fill="none" stroke="#1D2B55" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" /></svg></div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
