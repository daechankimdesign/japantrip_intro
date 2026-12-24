import { useEffect, useRef } from 'preact/hooks';
import { art } from '../art';
import type { City, Fit, Pin, Stop } from '../geo';
import { DRAWN, kindOf } from '../kinds';
import { isCalm } from '../motion';
import type { Trip } from '../trip';
import { Photo } from './Places';

/** How far down the page the tip of the line stays, and how fast it moves, px a second. Over the last `LAST` px of scrolling it
    goes on down to the end of the list. */
const READ = 0.74, FALL = 520, LAST = 260;
/** The line begins this far down the list's box, and its tip never comes nearer than this to the top or the bottom of the page. */
const START = 32, NEAR = 34;
/** How fast the days go by on their own, px a second, and how long they take to reach that speed, seconds. */
const ROLL = 120, EASE_IN = 0.6;

/** The picture beside a stop: her place's photo, or the landmark's drawing. Matched by name. */
function Picture({ name, cities, on }: { name: string; cities: City[]; on: boolean }) {
  const place = cities.flatMap((c): Stop[] => [...c.places, ...c.food]).find((q) => q.name === name);
  if (place) return <Photo stop={place} wanted={on} />;
  const mark = cities.flatMap((c): Pin[] => c.landmarks).find((q) => q.name === name);
  return mark ? <span class="trip-mark"><img src={art(mark.id)} alt="" draggable={false} /></span> : null;
}

/** What sort of stop it is, from her places or the landmarks. Matched by name too. */
function sortOf(name: string, cities: City[]) {
  for (const c of cities) {
    const food = c.food.find((q) => q.name === name), place = food ?? c.places.find((q) => q.name === name), mark = c.landmarks.find((q) => q.name === name);
    if (place) return kindOf(name, { kind: place.kind, food: !!food });
    if (mark) return kindOf(name, { mark: mark.id });
  }
  return kindOf(name);
}

/** The days one under another. A line comes down their left side and lights each stop it reaches, and the page scrolls
    along with it to the end. The moment she touches the page it is hers to scroll, and the line follows her. */
export function Itinerary({ here, soon, fit, trip, cities }: { here: boolean; /** Its photos may come in already. */ soon: boolean; fit: Fit; trip: Trip; cities: City[] }) {
  const box = useRef<HTMLDivElement>(null), list = useRef<HTMLDivElement>(null), line = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!here) return;
    const el = box.current!, all = list.current!, dots = [...all.querySelectorAll<HTMLElement>('[data-dot]')];
    // Where a dot stands on the line: a stop's in its middle, a day's beside its words.
    const mid = (d: HTMLElement) => d.offsetTop + (d.tagName === 'H3' ? d.offsetHeight - 20 : d.offsetHeight / 2) - 14;
    let at = 0, last = 0, frame = 0, arrived = false, rolling = !isCalm(), rolled = 0, speed = 0;
    el.scrollTop = 0;
    const paint = () => {
      line.current!.style.transform = `scaleY(${(at / Math.max(1, all.offsetHeight - 14)).toFixed(4)})`;
      for (const d of dots) d.classList.toggle('lit', at >= mid(d));
    };
    paint();
    const tick = (now: number) => {
      const dt = Math.min(0.05, last ? (now - last) / 1000 : 0), room = el.scrollHeight - el.clientHeight;
      if (rolling && arrived) {
        // Its own count of where it is, because some browsers keep only whole pixels. It slows down before the end.
        const left = room - rolled;
        speed = Math.min(speed + (ROLL / EASE_IN) * dt, ROLL, Math.max(6, left * 2));
        rolled = Math.min(room, rolled + speed * dt);
        el.scrollTop = rolled;
        if (left <= 0.5) rolling = false;
      }
      const end = all.offsetHeight - 14, tall = el.clientHeight, left = Math.max(0, room - el.scrollTop), rest = tall * READ;
      const want = Math.min(end, el.scrollTop - START + rest + (tall - NEAR - rest) * Math.max(0, 1 - left / Math.min(LAST, Math.max(1, room))));
      last = now;
      const gap = want - at, step = (arrived ? Math.max(FALL, Math.abs(gap) * 7) : FALL) * dt;
      at = isCalm() || Math.abs(gap) <= step ? want : at + Math.sign(gap) * step;
      // However fast she scrolls, the tip stays on the page.
      if (arrived) at = Math.min(end, Math.max(el.scrollTop - START + NEAR, Math.min(el.scrollTop - START + tall - NEAR, at)));
      const there = Math.abs(at - want) < 0.5;
      if (there) arrived = true;
      paint();
      frame = there && !rolling ? 0 : requestAnimationFrame(tick);
    };
    const wake = () => { if (!frame) { last = 0; frame = requestAnimationFrame(tick); } };
    const hers = () => { rolling = false; }, touches = ['pointerdown', 'touchstart', 'wheel', 'keydown'] as const;
    touches.forEach((t) => el.addEventListener(t, hers, { passive: true }));
    const start = window.setTimeout(wake, isCalm() ? 0 : 450);
    el.addEventListener('scroll', wake, { passive: true });
    return () => { clearTimeout(start); cancelAnimationFrame(frame); el.removeEventListener('scroll', wake); touches.forEach((t) => el.removeEventListener(t, hers)); };
  }, [here]);

  const top = 62 - fit.lift;
  return (
    <div class="trip">
      <div class="trip-head" style={{ top }}><h2>{trip.itinerary.length === 4 ? 'Four days in Japan' : 'Days in Japan'}</h2></div>
      <div class="trip-scroll" ref={box} tabIndex={here ? 0 : -1} role="region" aria-label="Suggested itinerary" style={{ top: top + 52 }}>
        <div class="trip-list" ref={list}>
          <i aria-hidden="true" class="trip-line"><i ref={line} /></i>
          {trip.itinerary.map((d) => (
            <section key={d.day}>
              <h3 data-dot><span class={d.day.startsWith('Sun') ? 'sun' : undefined}>{d.day}</span><span>{d.where}</span></h3>
              <ol>{d.stops.map((q) => {
                const sort = sortOf(q.what, cities);
                return <li key={q.what} data-dot style={{ '--sort': sort.color }}>
                  <svg class="trip-sort" role="img" aria-label={sort.label} viewBox="-5 -5 26 26"><path d={DRAWN[sort.icon]} /></svg>
                  <div>{q.when && <small>{q.when}</small>}<b>{q.what}</b>{q.note && <span>{q.note}</span>}</div>
                  <Picture name={q.what} cities={cities} on={here || soon} />
                </li>;
              })}</ol>
            </section>
          ))}
        </div>
        <p class="credits">Map data © OpenStreetMap contributors, Overture Maps Foundation. Imagery © ESA WorldCover 2021, contains modified Copernicus Sentinel data.</p>
      </div>
    </div>
  );
}
