import { useEffect, useRef } from 'preact/hooks';
import { EASE } from '../motion';
import type { Reveal, State } from '../Reveal';

// Flighty's links to one flight only work with the number of somebody's shared copy, and then add it as a friend's flight.
// So the flight numbers are copied by hand, and this opens the app wherever she left it. (Tried on an iPhone, December 2026.)
const FLIGHTY = 'flighty://';
const STORE = 'https://apps.apple.com/app/id1358823008';
/** "Tue 23 Feb" and "20 FEB" as "23 Feb" and "20 Feb": the day to pick in Flighty. */
const day = (date: string) => date.replace(/^\D*(\d+ \w)(\w*)$/, (_, a: string, b: string) => a + b.toLowerCase());

export function FlightySheet({ app, s, tr, flights }: { app: Reveal; s: State; tr: (v: string) => string; flights: { code: string; date: string }[] }) {
  const open = s.sheet, close = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (open) close.current?.focus({ preventScroll: true }); }, [open]);
  return (
    <div aria-hidden={!open} class="fill" style={{ visibility: open ? 'visible' : 'hidden', transition: tr(`visibility 0s ${open ? 0 : 0.4}s`) }}>
      <button type="button" class="fill scrim" onClick={app.closeSheet} aria-label="Dismiss" tabIndex={-1} style={{ opacity: open ? 0.32 : 0 }} />
      <div role="dialog" aria-modal="true" aria-label="Add both flights to Flighty" class="sheet" style={{ transform: `translateY(${open ? 0 : 110}%)`, transition: tr(`transform .5s ${EASE}`) }}>
        <div aria-hidden="true" class="sheet-grabber" />
        <div class="sheet-head">
          <h2>Add to Flighty</h2>
          <button type="button" ref={close} onClick={app.closeSheet} aria-label="Close"><span><svg aria-hidden="true" width="12" height="12" viewBox="0 0 12 12"><path d="M1.5 1.5 L10.5 10.5 M10.5 1.5 L1.5 10.5" stroke="#3C3C43" stroke-width="1.7" stroke-linecap="round" /></svg></span></button>
        </div>
        <p>Copy a flight number, paste it into Flighty’s search, and pick the date.</p>
        <div class="codes">
          {['Outbound', 'Return'].map((label, i) => {
            const { code, date } = flights[i];
            const mine = s.copied === i, ok = mine && s.copyOk;
            return (
              <div key={label}>
                <div><small>{label} · {day(date)}</small><span class="code">{code}</span></div>
                <button type="button" aria-live="polite" onClick={() => app.copy(i, code)} style={{ background: ok ? '#1C1C1E' : 'rgba(118,118,128,.14)', color: ok ? '#FFFFFF' : '#1C1C1E' }}>{mine ? (ok ? 'Copied' : 'Hold to copy') : 'Copy'}</button>
              </div>
            );
          })}
        </div>
        <a href={FLIGHTY}>Open Flighty</a>
        <a class="store" href={STORE} target="_blank" rel="noopener">Get the app</a>
      </div>
    </div>
  );
}
