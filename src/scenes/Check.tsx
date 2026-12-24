import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
// Part of the app itself, so that it is there with the page.
import bird from '../friends/bird.webp?inline';
import type { Fit } from '../geo';
import { CHECK } from '../motion';
import { itineraryPage } from '../pdf';
import type { Reveal, State } from '../Reveal';
import type { Ticket, Trip } from '../trip';
import { useZoom } from '../zoom';

/** The part of the A4 page that has something on it, in its own points: left, top, width, height. */
const PART = { x: 24, y: 20, w: 547, h: 742 };

/** Whether there is anything to ask: the airline's itinerary to show, and her name as she writes it. */
export const asks = (trip: Trip) => !!(trip.name && trip.ticket);

/** `close`: she has zoomed in, so it is drawn once more, as finely as a phone's memory allows. */
function Page({ ticket, width, sharp, close, done }: { ticket: Ticket; width: number; sharp: number; close: boolean; done: () => void }) {
  const box = useRef<HTMLDivElement>(null), fine = Math.min(3, (width / PART.w) * sharp);
  useEffect(() => {
    let on = true, page: HTMLCanvasElement | undefined;
    itineraryPage(ticket, close ? Math.min(4.2, fine * 2.6) : fine).then((c) => {
      if (!on) { c.width = c.height = 0; return; }
      page = c;
      box.current!.replaceChildren(c);
    }).catch(() => {}).then(() => { if (on) done(); });
    // The first drawing stays until the finer one has taken its place.
    return () => { on = false; if (page) setTimeout(() => { if (!page!.isConnected) page!.width = page!.height = 0; }, 4000); };
  }, [close]);
  const k = width / PART.w;
  return <div ref={box} style={{ position: 'absolute', left: -PART.x * k, top: -PART.y * k, width: 595 * k, height: 842 * k }} />;
}

/** The very first page: the airline's itinerary, and whether she is the one on it. She can zoom in on it, while the question
    and its button stay where they are, on a blur that fades out upwards. Her yes sends it up and away, and the
    printer behind it starts. */
export function Check({ app, s, tr, fit, trip }: { app: Reveal; s: State; tr: (v: string) => string; fit: Fit; trip: Trip }) {
  const [drawn, setDrawn] = useState(false), { met } = s;
  const top = Math.max(20, 62 - fit.lift), room = fit.h - 150 - top, width = Math.min(fit.w - 36, (room * PART.w) / PART.h), tall = (width * PART.h) / PART.w;
  const y = top + (room - tall) / 2, x = (fit.w - width) / 2;
  const [near, setNear] = useState(false), [close, setClose] = useState(false);
  const zoom = useZoom({ x, y, w: width, h: tall }, { x: 18, y: top, w: fit.w - 36, h: room }, fit.k, (n, still) => { setNear(n); if (n && still) setClose(true); });
  // It leaves at its own size.
  useLayoutEffect(() => { if (met) zoom.home(); }, [met]);
  return (
    <section class={`fill check${near ? ' near' : ''}`} inert={met} aria-hidden={met} {...zoom.field}>
      <div class="fill printer" style={{ opacity: met ? 0 : 1, transition: tr(`opacity .35s ${CHECK.lift - 0.3}s`) }} />
      <div class={drawn ? 'check-in' : 'check-wait'}>
        <div class="fill" style={{ transform: `translateY(${met ? -(y + tall + 60) : 0}px)`, transition: tr(`transform ${CHECK.lift}s cubic-bezier(.55,-.18,.75,.35)`) }}>
        <div class="check-page" ref={zoom.page} role="img" aria-label={`Jeju Air itinerary. ${trip.ticket!.legs.map((l) => `${l.from.city} to ${l.to.city}, ${l.code}, ${l.from.time}`).join('. ')}`}
          style={{ left: x, top: y, width, height: tall }}>
          <Page ticket={trip.ticket!} width={width} sharp={fit.k * Math.min(3, devicePixelRatio || 1)} close={close} done={() => setDrawn(true)} />
        </div>
        {/* On the edge of the paper, and away with it. Not while she zooms in, nor where a short phone has no room above. */}
        {y > 44 && <img class="friend" src={bird} alt="" draggable={false} style={{ left: x + width - 60, top: y - 40, width: 40, opacity: near ? 0 : 1, transition: tr('opacity .2s') }} />}
        </div>
        <i aria-hidden="true" class="check-veil" style={{ opacity: near && !met ? 1 : 0 }} /><i aria-hidden="true" class="check-veil deep" style={{ opacity: near && !met ? 1 : 0 }} />
        <div class="fill still" style={{ opacity: met ? 0 : 1, transition: tr('opacity .2s') }}>
          <h1 class="check-ask">Passenger {trip.name}?</h1>
          <div class="bar"><button type="button" class="bar-next" onClick={app.confirm}>Confirm</button></div>
        </div>
      </div>
    </section>
  );
}
