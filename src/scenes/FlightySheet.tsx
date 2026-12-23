import { useEffect, useRef } from 'preact/hooks';
import { EASE } from '../motion';
import type { Reveal, State } from '../Reveal';

// Flighty documents no link that fills a flight in, so the codes are copied by hand.
// This is one of the links Flighty has registered with Apple (flighty.com/.well-known/apple-app-site-association), so an iPhone
// with the app opens the app, on the page of Narita. Without the app it opens that page on the web. Only /airports/ links do this.
const FLIGHTY = 'https://flighty.com/airports/nrt';

export function FlightySheet({ app, s, tr, codes }: { app: Reveal; s: State; tr: (v: string) => string; codes: string[] }) {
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
        <p>Copy a flight code, pop it into Flighty’s search, and follow the plane all the way.</p>
        <div class="codes">
          {['Flight there', 'Flight home'].map((label, i) => {
            const mine = s.copied === i, ok = mine && s.copyOk;
            return (
              <div key={label}>
                <div><small>{label}</small><span class="code">{codes[i]}</span></div>
                <button type="button" aria-live="polite" onClick={() => app.copy(i, codes[i])} style={{ background: ok ? '#1C1C1E' : 'rgba(118,118,128,.14)', color: ok ? '#FFFFFF' : '#1C1C1E' }}>{mine ? (ok ? 'Copied' : 'Hold to copy') : 'Copy'}</button>
              </div>
            );
          })}
        </div>
        <a href={FLIGHTY} target="_blank" rel="noopener">Open Flighty</a>
      </div>
    </div>
  );
}
