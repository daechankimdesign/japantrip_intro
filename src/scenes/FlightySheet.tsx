import { useEffect, useRef } from 'preact/hooks';
import { EASE } from '../motion';
import type { Reveal, State } from '../Reveal';

/** Flighty's own link to its search with one flight filled in, as on the pages it makes for sharing a flight. An iPhone with
    the app opens the app there, and one without it the App Store. The airline goes by Flighty's number for it. */
const AIRLINES: Record<string, string> = { '7C': 'c6f14e53-4e0e-4942-863c-4a8b84dd4997' };
const STORE = 'https://apps.apple.com/app/id1358823008';
export function flighty(code: string, day = '') {
  const [, airline, number] = /^([A-Z\d]{2}) ?(\d{1,4})$/.exec(code) ?? [];
  return AIRLINES[airline] && /^\d{4}-\d\d-\d\d$/.test(day) ? `https://applinks.flighty.app/goto/deeplink/search?airline=${AIRLINES[airline]}&number=${number}&date=${day}` : undefined;
}

/** Both flights, each opening in Flighty. A flight that cannot be linked has its number to copy instead. */
export function FlightySheet({ app, s, tr, flights }: { app: Reveal; s: State; tr: (v: string) => string; flights: { code: string; day?: string }[] }) {
  const codes = flights.map((f) => f.code), links = flights.map((f) => flighty(f.code, f.day)), all = links.every(Boolean);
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
        <p>{all ? 'Open each flight in Flighty, then add it to follow the plane live.' : 'Copy a flight number, paste it into Flighty’s search, and track the plane live.'}</p>
        <div class="codes">
          {['Outbound flight', 'Return flight'].map((label, i) => {
            const mine = s.copied === i, ok = mine && s.copyOk;
            return (
              <div key={label}>
                <div><small>{label}</small><span class="code">{codes[i]}</span></div>
                {links[i] ? <a href={links[i]} target="_blank" rel="noopener" aria-label={`Open flight ${codes[i]} in Flighty`}>Open</a> : (
                  <button type="button" aria-live="polite" onClick={() => app.copy(i, codes[i])} style={{ background: ok ? '#1C1C1E' : 'rgba(118,118,128,.14)', color: ok ? '#FFFFFF' : '#1C1C1E' }}>{mine ? (ok ? 'Copied' : 'Hold to copy') : 'Copy'}</button>
                )}
              </div>
            );
          })}
        </div>
        {!all && <a href={STORE} target="_blank" rel="noopener">Open Flighty</a>}
      </div>
    </div>
  );
}
