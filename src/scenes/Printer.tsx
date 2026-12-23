import { useEffect, useRef } from 'preact/hooks';
import type { Fit } from '../geo';
import { capture, isCalm, scaleOf } from '../motion';
import { inkReady, Painter, PASS, printPass, ROOM, Sheet } from '../paper';
import type { Reveal, State } from '../Reveal';
import type { Trip } from '../trip';

/** The kiosk wall on the left, and how much of the ticket's blank margin stays in its slot. */
const WALL = 20, KEPT = 7, PEEK = 30;

function Pass({ app, s, trip, scale, pull }: { app: Reveal; s: State; trip: Trip; scale: number; pull: number }) {
  const canvas = useRef<HTMLCanvasElement>(null), sheet = useRef<Sheet>(), finger = useRef<{ x: number; y: number; k: number } | null>(null);
  const paper = (sheet.current ??= new Sheet()), live = useRef({ s, app });
  live.current = { s, app };

  useEffect(() => {
    const el = canvas.current!, dpr = Math.min(3, devicePixelRatio || 1), sharp = Math.max(1, Math.min(4, scale * dpr));
    const painter = new Painter(el, sharp), show = () => painter.draw(paper, live.current.s.torn && isCalm());
    let frame = 0, last = 0, on = true;
    painter.setArt(printPass(trip, sharp));
    if (pull) paper.pose(pull);
    show();
    inkReady().then(() => { if (on) { painter.setArt(printPass(trip, sharp)); show(); } });
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      const { s: now_, app: a } = live.current, dt = Math.min(0.033, (now - last) / 1000 || 0.016);
      last = now;
      if (now_.step !== 1 || pull) return;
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
        class="stub" role="button" tabIndex={s.step === 1 ? 0 : -1} aria-label="Tear off the right tip"
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
        onKeyDown={(e) => { if (s.step === 1 && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); app.next(); } }}
      />
    </>
  );
}

interface Props { app: Reveal; s: State; tr: (v: string) => string; fit: Fit; trip: Trip; pull: number }
export function Printer({ app, s, tr, fit, trip, pull }: Props) {
  const { step } = s, gone = step > 1, lamp = step === 0 ? '#34C759' : '#FF9F0A';
  // As wide as the phone allows, a little above the middle.
  const size = (fit.w - WALL - 10 + KEPT) / PASS.w, top = Math.max(200, fit.h * 0.45 - (PASS.h * size) / 2);
  // Once it is out, the camera moves in and follows the ticket's tip, with free space to its right to pull into.
  const close = Math.max(1, (fit.w * 0.365) / ((PASS.w - PASS.perf) * size)), tip = WALL - 4 + (PASS.w - KEPT) * size, mid = top + (PASS.h * size) / 2;
  const desk = step === 0 ? 'translate(0px, 0px) scale(1)' : `translate(${(fit.w * 0.76 - tip * close).toFixed(1)}px, ${(Math.max(mid, fit.h * 0.47) - mid * close).toFixed(1)}px) scale(${close.toFixed(4)})`;
  const inSlot = PEEK - PASS.w, out = -KEPT;
  return (
    <section aria-hidden={gone} class="fill printer" style={{ visibility: gone ? 'hidden' : 'visible', opacity: gone ? 0 : 1, transition: tr('opacity .5s, visibility 0s .5s') }}>
      {[['You’re going to\u00a0Japan', 'Your ticket is ready to print.'], ['Tear off the tip', s.waiting ? 'One moment' : 'Slide from left to right.']].map(([title, line], i) => (
        <div key={i} class="intro" aria-hidden={i !== Math.min(step, 1)} aria-live={i ? 'polite' : undefined} style={{ top: Math.max(26, 84 - fit.lift), opacity: i === Math.min(step, 1) ? 1 : 0, transition: tr(`opacity .4s ${step && i ? 2.5 : 0}s`) }}>
          <h1>{title}</h1><p>{line}</p>
        </div>
      ))}
      <div class="desk" style={{ transform: desk, transition: tr('transform 1s 1.85s cubic-bezier(.5,0,.15,1)') }}>
      <div aria-hidden="true" class="wall" style={{ width: WALL }} />
      <div aria-hidden="true" class="slot" style={{ left: WALL - 9, top: top - 9, height: PASS.h * size + 18 }} />
      <span aria-hidden="true" class="lamp" style={{ top: top - 30, left: WALL / 2 - 4, background: lamp, boxShadow: `0 0 8px ${lamp}` }} />
      {/* The ticket slides out of the slot, left to right */}
      <div class="feed" style={{ left: WALL - 4, top, transform: `scale(${size.toFixed(4)})` }}>
        <div class="ticket" style={{ transform: `translateX(${step === 0 ? inSlot : out}px)`, transition: tr('transform 1.9s steps(38, end)') }} aria-hidden={step === 0}>
          <Pass app={app} s={s} trip={trip} scale={size * close * fit.k} pull={pull} />
        </div>
      </div>
      </div>
    </section>
  );
}
