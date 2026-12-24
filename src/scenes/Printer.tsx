import { useEffect, useRef } from 'preact/hooks';
import type { Fit } from '../geo';
import { capture, isCalm, PRINT, scaleOf } from '../motion';
import { inkReady, outPass, Painter, PASS, printPass, ROOM, Sheet } from '../paper';
import type { Reveal, State } from '../Reveal';
import type { Trip } from '../trip';

/** How far the printer reaches in from the left, and how much of the ticket already shows before printing. */
const WALL = 46, PEEK = 30;

function Pass({ app, s, trip, scale, pull }: { app: Reveal; s: State; trip: Trip; scale: number; pull: number }) {
  const canvas = useRef<HTMLCanvasElement>(null), sheet = useRef<Sheet>(), finger = useRef<{ x: number; y: number; k: number } | null>(null);
  const paper = (sheet.current ??= new Sheet()), live = useRef({ s, app });
  live.current = { s, app };

  useEffect(() => {
    const el = canvas.current!, dpr = Math.min(3, devicePixelRatio || 1), sharp = Math.max(1, Math.min(3, scale * dpr));
    const painter = new Painter(el, sharp), show = () => painter.draw(paper, live.current.s.torn && isCalm());
    let frame = 0, last = 0, on = true;
    painter.setArt(printPass(trip.passenger, outPass(trip), sharp));
    if (pull) paper.pose(pull);
    show();
    inkReady().then(() => { if (on) { painter.setArt(printPass(trip.passenger, outPass(trip), sharp)); show(); } });
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      const { s: now_, app: a } = live.current, dt = Math.min(0.033, (now - last) / 1000 || 0.016);
      last = now;
      // Nothing is drawn while it prints and is looked over: the finished picture only slides. The paper wakes up for the tearing.
      if (now_.step !== 1 || now_.look < 3 || pull) return;
      const loose = paper.free;
      paper.step(dt, !isCalm());
      if (paper.free && !loose) navigator.vibrate?.(18);
      if (paper.gone && !now_.torn) a.tear(true);
      show();
    };
    frame = requestAnimationFrame(tick);
    return () => { on = false; cancelAnimationFrame(frame); painter.dispose(); };
  }, []);
  useEffect(() => { if (s.torn && !paper.free) paper.tearAlone(); }, [s.torn]);

  const down = (e: PointerEvent) => {
    if (live.current.s.look < 3) return;
    const el = e.currentTarget as HTMLElement;
    // Not while the camera is still moving in: the paper would slip under the finger.
    if (s.step !== 1 || s.torn || paper.gone || el.closest('.desk')!.getAnimations({ subtree: true }).length) return;
    const b = el.getBoundingClientRect(), k = scaleOf(el, PASS.w), stage = el.closest('.stage')!.getBoundingClientRect();
    finger.current = { x: e.clientX, y: e.clientY, k };
    capture(e);
    paper.grab((e.clientX - b.left) / k, (e.clientY - b.top) / k, (Math.min(innerWidth, stage.right) - e.clientX) / k);
  };
  const move = (e: PointerEvent) => { const f = finger.current; if (f) paper.move((e.clientX - f.x) / f.k, (e.clientY - f.y) / f.k); };
  const up = () => { if (finger.current) { finger.current = null; paper.drop(); } };

  const t = trip.there, facts = [trip.passenger, `${t.fromCity} to ${t.toCity}`, t.code && `flight ${t.code}`, t.date, t.departs, t.gate && `gate ${t.gate}`, t.seat && `seat ${t.seat}`].filter(Boolean).join(', ');
  return (
    <>
      <canvas ref={canvas} role="img" aria-label={`Jeju Air boarding pass: ${facts}`} class="pass-paper" style={{ left: -ROOM.left, top: -ROOM.y, width: PASS.w + ROOM.left + ROOM.right, height: PASS.h + ROOM.y * 2 }} />
      <div
        class="stub" role="button" tabIndex={s.step === 1 && s.look === 3 ? 0 : -1} aria-label="Tear off the stub on the right"
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
        onKeyDown={(e) => { if (s.step === 1 && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); app.next(); } }}
      />
    </>
  );
}

// ---------------------------------------------------------------- circled, as they do at the gate
/** A loop drawn by hand around a spot on the ticket: a little uneven, and past its own start. Ticket px. */
export function loop(cx: number, cy: number, rx: number, ry: number) {
  return Array.from({ length: 61 }, (_, i): [number, number] => {
    const t = i / 60, a = -2.5 + t * Math.PI * 2.16, r = 0.95 + 0.1 * t + 0.03 * Math.sin(a * 2 + 1);
    return [cx + rx * r * Math.cos(a), cy + ry * r * Math.sin(a) - t * 0.8];
  });
}
const line = (p: [number, number][]) => 'M' + p.map(([x, y]) => `${x.toFixed(2)} ${y.toFixed(2)}`).join(' L');
/** Where she is going, and when it leaves: matches where printPass puts TO and TIME. */
const WHERE = loop(67, 85.5, 37, 12), WHEN = loop(201.5, 64, 22, 9.5);
const FIRST = 0.85, SECOND = 1.15, END = 1.9;

interface MarksProps { on: boolean; writing: boolean; /** Seconds before the pen starts. */ after?: number; where?: [number, number][]; when?: [number, number][]; tr: (v: string) => string }
export function Marks({ on, writing, after = 0, where = WHERE, when = WHEN, tr }: MarksProps) {
  return (
      <svg aria-hidden="true" class="origin still marks" width={PASS.w} height={PASS.h} viewBox={`0 0 ${PASS.w} ${PASS.h}`}>
        {([[where, FIRST, after], [when, END - SECOND, after + SECOND]] as const).map(([p, long, wait], i) => (
          <path key={i} d={line(p)} pathLength={1} fill="none" stroke="#FFE600" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="1 1" stroke-dashoffset={on ? 0 : 1}
            style={{ opacity: on ? 1 : 0, transition: tr(writing ? `stroke-dashoffset ${long}s ${wait}s ease-in-out, opacity 0s ${wait}s` : 'none') }} />
        ))}
      </svg>
  );
}

interface Props { app: Reveal; s: State; tr: (v: string) => string; fit: Fit; trip: Trip; pull: number }
export function Printer({ app, s, tr, fit, trip, pull }: Props) {
  const { step, look } = s, gone = step > 1, lamp = step === 0 ? '#34C759' : '#FF9F0A';
  // As wide as the phone allows, a little above the middle.
  const size = (fit.w - WALL - 10) / PASS.w, top = Math.max(200, fit.h * 0.45 - (PASS.h * size) / 2);
  // Once it is out, the camera moves in and follows the ticket's tip, with free space to its right to pull into.
  const close = Math.max(1, (fit.w * 0.365) / ((PASS.w - PASS.perf) * size)), tip = WALL - 4 + PASS.w * size, mid = top + (PASS.h * size) / 2;
  // First its left side fills the screen, where the circles are drawn.
  const left = fit.w / (242 * size), y = (z: number) => (Math.max(mid, fit.h * 0.47) - mid * z).toFixed(1);
  const desk = look === 0 ? 'translate(0px, 0px) scale(1)' : look < 3 ? `translate(${(-(WALL - 4 - 8 * size) * left).toFixed(1)}px, ${y(left)}px) scale(${left.toFixed(4)})` : `translate(${(fit.w * 0.76 - tip * close).toFixed(1)}px, ${y(close)}px) scale(${close.toFixed(4)})`;
  const first = trip.name?.trim().split(/\s+/)[0];
  const text = look === 0 ? 0 : look < 3 ? 1 : 2;
  // Once the ticket is out, the printer leaves the picture.
  const inSlot = PEEK - PASS.w, away = look > 0, leave = { transform: `translateX(${away ? -150 : 0}px)`, transition: tr('transform .7s cubic-bezier(.5,0,.75,.3)') };
  return (
    <section aria-hidden={gone || !s.met} class="fill printer" onClick={app.seen} style={{ visibility: gone ? 'hidden' : 'visible', opacity: gone ? 0 : 1, transition: tr('opacity .5s, visibility 0s .5s') }}>
      {[`Merry Christmas${first ? `, ${first}` : ''}!`, 'Here’s your ticket!', 'Now tear off the stub'].map((title, i) => (
        <div key={i} class="intro" aria-hidden={i !== text} aria-live={i ? 'polite' : undefined} style={{ top: Math.max(26, 84 - fit.lift), opacity: i === text ? 1 : 0, transition: tr(`opacity .4s ${i === text && i ? (i === 2 ? 0.7 : 0.3) : 0}s`) }}>
          <h1>{title}</h1>
        </div>
      ))}
      <div class="desk" style={{ transform: desk, transition: tr(look < 3 ? 'transform 1.1s cubic-bezier(.5,0,.15,1)' : 'transform 1.5s cubic-bezier(.6,0,.2,1)') }}>
      <div aria-hidden="true" class="device" style={{ ...leave, width: WALL + 34, top: top - 40, height: PASS.h * size + 80 }} />
      <div aria-hidden="true" class="slot" style={{ ...leave, left: WALL - 9, top: top - 9, height: PASS.h * size + 18 }} />
      <span aria-hidden="true" class="lamp" style={{ ...leave, top: top - 24, left: WALL - 6.5, background: lamp, boxShadow: `0 0 8px ${lamp}` }} />
      {/* The ticket slides out of the slot, left to right */}
      <div class="feed" style={{ left: WALL - 4, top, transform: `scale(${size.toFixed(4)})`, clipPath: away ? 'none' : undefined }}>
        <div class="ticket" style={{ transform: `translateX(${step === 0 ? inSlot : 0}px)`, transition: tr(`transform ${PRINT.out}s cubic-bezier(.35,.1,.45,1)`) }} aria-hidden={step === 0}>
          <Pass app={app} s={s} trip={trip} scale={size * close * fit.k} pull={pull} />
          <Marks on={look >= 2} writing={look === 2} tr={tr} />
        </div>
      </div>
      </div>
      <p class="tug by-day still" aria-live="polite" style={{ top: fit.hintTop, opacity: look === 3 && (!s.torn || s.waiting) ? 1 : 0, transition: tr(look === 3 && !s.torn ? 'opacity .5s 1.1s' : 'opacity .2s') }}>{look === 3 && (s.waiting ? <span>One moment</span> : <span>Tear it from top to bottom</span>)}</p>
    </section>
  );
}
