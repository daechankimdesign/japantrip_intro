import { useEffect, useRef } from 'preact/hooks';
import type { Fit } from '../geo';
import { RETURN } from '../motion';
import { inkReady, Painter, PASS, printPass, returnPass, ROOM, Sheet } from '../paper';
import type { Reveal, State } from '../Reveal';
import type { Trip } from '../trip';
import { loop, Marks } from './Printer';

/** Around TO, which is longer here than on the way there, and around TIME. */
const WHERE = loop(71.5, 85.5, 42, 12), WHEN = loop(199, 57, 21, 10.5);

/** The same boarding pass, for the way home. It never comes apart, so it is drawn once and then only moves. */
function Paper({ trip, scale }: { trip: Trip; scale: number }) {
  const canvas = useRef<HTMLCanvasElement>(null), pass = returnPass(trip);
  useEffect(() => {
    const sharp = Math.max(1, Math.min(3, scale * Math.min(3, devicePixelRatio || 1))), painter = new Painter(canvas.current!, sharp), sheet = new Sheet();
    const show = () => { painter.setArt(printPass(trip.passenger, pass, sharp, true)); painter.draw(sheet); };
    let on = true;
    show();
    inkReady().then(() => { if (on) show(); });
    return () => { on = false; painter.dispose(); };
  }, []);
  const facts = [trip.passenger, `${pass.fromCity} to ${pass.toCity}`, `flight ${pass.code}`, pass.date, `departs ${pass.departs}`, pass.arrives && `arrives ${pass.arrives}`, pass.terminal && `terminal ${pass.terminal}`].filter(Boolean).join(', ');
  return <canvas ref={canvas} role="img" aria-label={`Jeju Air boarding pass: ${facts}`} class="pass-paper" style={{ left: -ROOM.left, top: -ROOM.y, width: PASS.w + ROOM.left + ROOM.right, height: PASS.h + ROOM.y * 2 }} />;
}

/** The ticket home comes down from the top, turns level, and is looked over like the first one. Then it slides out to the
    right, and the last page is behind it. */
export function ReturnTicket({ app, s, tr, fit, trip }: { app: Reveal; s: State; tr: (v: string) => string; fit: Fit; trip: Trip }) {
  const { leg } = s, here = s.step === 11, size = (fit.w - 20) / PASS.w, wide = PASS.w * size, tall = PASS.h * size;
  const mid = Math.max(200 + wide / 2 - fit.lift, fit.h * 0.52), level = Math.max(200 - fit.lift + tall / 2, fit.h * 0.45);
  // Close to its left side, where the circles are drawn: as on the first ticket.
  const close = fit.w / (242 * size), out = leg >= 4;
  const camera = leg < 3 ? 'translate(0px, 0px) scale(1)' : `translate(${((out ? fit.w + 40 : 0) - (10 - 8 * size) * close).toFixed(1)}px, ${(Math.max(level, fit.h * 0.47) - level * close).toFixed(1)}px) scale(${close.toFixed(4)})`;
  const y = leg === 0 ? -wide / 2 - 60 : leg === 1 ? mid : level, text = leg < 3 ? 0 : 1;
  const moves = ['none', `transform ${RETURN.fall}s cubic-bezier(.2,.9,.25,1)`, 'transform .95s cubic-bezier(.5,0,.15,1)'][leg] ?? 'none';
  return (
    <section aria-hidden={!here} inert={!here} class="fill return" onClick={app.sawReturn} style={{ visibility: here || out ? 'visible' : 'hidden', transition: tr(here ? 'none' : 'visibility 0s .6s') }}>
      {[['One more ticket', 'This one is for the way home.'], ['And the way home', `Back to ${returnPass(trip).toCity}, with stories to tell.`]].map(([title, line], i) => (
        <div key={i} class="intro" aria-hidden={i !== text} aria-live="polite" style={{ top: Math.max(26, 84 - fit.lift), opacity: here && i === text && leg > 0 && !out ? 1 : 0, transition: tr(`opacity ${out ? '.2s' : `.4s ${i ? 0.3 : 0.1}s`}`) }}>
          <h1>{title}</h1><p>{line}</p>
        </div>
      ))}
      <div class="desk" style={{ transform: camera, transition: tr(out ? `transform ${RETURN.slide}s cubic-bezier(.6,0,.85,.5)` : 'transform 1.1s cubic-bezier(.5,0,.15,1)') }}>
        <div class="origin" style={{ transform: `translate(${(fit.w / 2).toFixed(1)}px, ${y.toFixed(1)}px) rotate(${leg < 2 ? 90 : 0}deg) scale(${size.toFixed(4)})`, transition: tr(moves) }}>
          <div class="return-pass" style={{ left: -PASS.w / 2, top: -PASS.h / 2, width: PASS.w, height: PASS.h }}>
            <Paper trip={trip} scale={size * close * fit.k} />
            <Marks on={leg >= 3} writing={leg === 3} after={RETURN.pen - RETURN.close} where={WHERE} when={WHEN} tr={tr} />
          </div>
        </div>
      </div>
    </section>
  );
}
