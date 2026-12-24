import { useEffect, useRef } from 'preact/hooks';
import type { Fit } from '../geo';
import { RETURN } from '../motion';
import { inkReady, Painter, PASS, printPass, returnPass, ROOM, Sheet } from '../paper';
import type { Reveal, State } from '../Reveal';
import type { Trip } from '../trip';
import { loop, Marks } from './Printer';

/** Around TO, which is longer here than on the way there, and around TIME. */
const WHERE = loop(71.5, 85.5, 42, 12), WHEN = loop(201.5, 64, 22, 9.5);

/** The same boarding pass, for the way home. It never comes apart, so it is drawn once and then only moves. */
function Paper({ trip, scale, now }: { trip: Trip; scale: number; /** She is here already. */ now: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null), pass = returnPass(trip), hurry = useRef(now);
  hurry.current = now;
  useEffect(() => {
    const sharp = Math.max(1, Math.min(3, scale * Math.min(3, devicePixelRatio || 1))), painter = new Painter(canvas.current!, sharp), sheet = new Sheet();
    let on = true;
    // If she gets there first, the rest is done at once.
    const pause = async (ms = 150) => { for (const end = performance.now() + ms; on && !hurry.current && performance.now() < end;) await new Promise((go) => setTimeout(go, 50)); };
    // Made while she looks at the last map, a little at a time, so that nothing that moves has to wait for it.
    (async () => {
      await inkReady();
      await pause(2200); if (!on) return;
      painter.link();
      await pause(); if (!on) return;
      const art = printPass(trip.passenger, pass, sharp, true);
      await pause(); if (!on) return;
      painter.setArt(art);
      await pause(); if (!on) return;
      painter.draw(sheet);
    })();
    return () => { on = false; painter.dispose(); };
  }, []);
  const facts = [trip.passenger, `${pass.fromCity} to ${pass.toCity}`, `flight ${pass.code}`, pass.date, `departs ${pass.departs}`, pass.arrives && `arrives ${pass.arrives}`, pass.terminal && `terminal ${pass.terminal}`].filter(Boolean).join(', ');
  return <canvas ref={canvas} role="img" aria-label={`Jeju Air boarding pass: ${facts}`} class="pass-paper" style={{ left: -ROOM.left, top: -ROOM.y, width: PASS.w + ROOM.left + ROOM.right, height: PASS.h + ROOM.y * 2 }} />;
}

/** The ticket home slides in from the left, level all the way, and is looked over like the first one. Then it slides out to
    the left again, and the last page is behind it. */
export function ReturnTicket({ app, s, tr, fit, trip }: { app: Reveal; s: State; tr: (v: string) => string; fit: Fit; trip: Trip }) {
  const { leg } = s, here = s.step === 11, size = (fit.w - 20) / PASS.w, wide = PASS.w * size, tall = PASS.h * size;
  const level = Math.max(200 - fit.lift + tall / 2, fit.h * 0.45);
  // Close to its left side, where the circles are drawn: as on the first ticket.
  const close = fit.w / (242 * size), near = leg >= 2, out = leg >= 3;
  // Out means all of it: this close, it is more than twice as wide as the screen.
  const camera = !near ? 'translate(0px, 0px) scale(1)' : `translate(${((out ? -wide * close - 40 : 0) - (10 - 8 * size) * close).toFixed(1)}px, ${(Math.max(level, fit.h * 0.47) - level * close).toFixed(1)}px) scale(${close.toFixed(4)})`;
  const x = leg === 0 ? -wide / 2 - 60 : fit.w / 2, text = near ? 1 : 0;
  return (
    <section aria-hidden={!here} inert={!here} class="fill return" onClick={app.sawReturn} style={{ visibility: here || (out && s.step === 12) ? 'visible' : 'hidden', transition: tr(here ? 'none' : 'visibility 0s .6s') }}>
      {['One more ticket', 'Your flight home'].map((title, i) => (
        <div key={i} class="intro" aria-hidden={i !== text} aria-live="polite" style={{ top: Math.max(26, 84 - fit.lift), opacity: here && i === text && leg > 0 && !out ? 1 : 0, transition: tr(`opacity ${out ? '.2s' : `.4s ${i ? 0.3 : 0.1}s`}`) }}>
          <h1>{title}</h1>
        </div>
      ))}
      <div class="desk" style={{ transform: camera, transition: tr(out ? `transform ${RETURN.slide}s cubic-bezier(.6,0,.85,.5)` : 'transform 1.1s cubic-bezier(.5,0,.15,1)') }}>
        <div class="origin" style={{ transform: `translate(${x.toFixed(1)}px, ${level.toFixed(1)}px) scale(${size.toFixed(4)})`, transition: tr(leg ? `transform ${RETURN.enter}s cubic-bezier(.2,.8,.2,1)` : 'none') }}>
          <div class="return-pass" style={{ left: -PASS.w / 2, top: -PASS.h / 2, width: PASS.w, height: PASS.h }}>
            <Paper now={here} trip={trip} scale={size * close * fit.k} />
            <Marks on={near} writing={leg === 2} after={RETURN.pen - RETURN.close} where={WHERE} when={WHEN} tr={tr} />
          </div>
        </div>
      </div>
    </section>
  );
}
