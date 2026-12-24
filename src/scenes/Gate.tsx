import { useEffect, useRef, useState } from 'preact/hooks';
import { dressBars } from '../bars';
import { canScan, keyIn, readPhoto, scan } from '../scan';
import gift from '../friends/gift.webp';
import { loadTrip, type Trip } from '../trip';
import './gate.css';

const SAYS = {
  other: 'That’s a different QR code. Try the one that came with the ticket.',
  blocked: 'The camera is blocked for this page. Allow it in the browser’s settings, or use a photo of the code.',
  inside: 'This app doesn’t let pages use the camera. Open the page in Safari or Chrome, or use a photo of the code.',
  none: 'The camera didn’t open. Use a photo of the code instead.',
  unread: 'There’s no QR code in that photo. Try again, a little closer.',
  broken: 'That didn’t load. Check the connection and try again.',
};

/** Without the key from her QR code there is nothing to show. So she scans it here, with the camera in the page, or with a photo
    where a page may not have the camera. The code opens the trip on the spot. */
export function Gate({ open }: { open: (trip: Trip) => void }) {
  const [state, set] = useState<'closed' | 'asking' | 'looking' | 'reading' | 'found'>('closed'), [says, say] = useState<keyof typeof SAYS | null>(canScan() ? null : 'inside');
  const video = useRef<HTMLVideoElement>(null), file = useRef<HTMLInputElement>(null), off = useRef<AbortController>(), busy = useRef(false), last = useRef('');
  const live = state === 'asking' || state === 'looking' || state === 'found';

  const running = useRef(false);
  const close = () => { running.current = false; off.current?.abort(); set('closed'); };
  /** Tries a code. The same wrong one is not tried again and again while it stays in the picture. */
  const attempt = async (text: string) => {
    if (busy.current || text === last.current) return false;
    busy.current = true;
    const key = keyIn(text), trip = key ? await loadTrip(`#${key}`) : null;
    busy.current = false;
    last.current = text;
    if (!trip) { say('other'); return false; }
    // Kept in the address, as if she had opened the link, so that the page can be loaded again.
    history.replaceState(null, '', `#${key}`);
    video.current!.dataset.found = 'yes';
    video.current?.pause();
    say(null); set('found');
    navigator.vibrate?.(12);
    setTimeout(() => { off.current?.abort(); open(trip); }, 650);
    return true;
  };
  const start = async () => {
    off.current?.abort();
    const mine = (off.current = new AbortController());
    last.current = ''; say(null); set('asking'); delete video.current!.dataset.found;
    try {
      await scan(video.current!, attempt, () => { close(); say('none'); }, mine.signal);
      if (!mine.signal.aborted) { running.current = true; set((now) => (now === 'asking' ? 'looking' : now)); }
    } catch (e) {
      if (mine.signal.aborted) return;
      close();
      const name = (e as Error).name;
      // The reader did not arrive: that is the connection, not the camera.
      if (name === 'TypeError') return say('broken');
      say(name === 'NotAllowedError' ? 'blocked' : 'none');
    }
  };
  const taken = async (e: Event) => {
    const input = e.currentTarget as HTMLInputElement, picture = input.files?.[0];
    input.value = '';
    if (!picture) return;
    say(null); set('reading'); last.current = '';
    try {
      const text = await readPhoto(picture);
      if (text && await attempt(text)) return;
      if (!text) say('unread');
    } catch (err) { say((err as Error).name === 'TypeError' ? 'broken' : 'unread'); }
    set('closed');
  };

  useEffect(() => {
    dressBars(0);
    // Her phone's own camera app may open the link in this very tab, and then only the part after # changes.
    const again = () => { const key = keyIn(location.hash); if (key) attempt(`#${key}`); };
    // The camera is off while she is elsewhere. Not while the phone asks whether the page may have it: that can hide the page too.
    const away = () => { if (document.hidden && running.current && off.current && !off.current.signal.aborted) close(); };
    addEventListener('hashchange', again); document.addEventListener('visibilitychange', away);
    return () => { off.current?.abort(); removeEventListener('hashchange', again); document.removeEventListener('visibilitychange', away); };
  }, []);

  return (
    <main class="locked gate">
      <img class="gate-friend" src={gift} alt="" draggable={false} />
      <div class={`finder ${state}`}>
        <video ref={video} muted playsInline aria-label="Camera" style={{ opacity: state === 'looking' || state === 'found' ? 1 : 0 }} />
        <svg class="finder-code" aria-hidden="true" viewBox="0 0 84 84" fill="currentColor" style={{ opacity: live ? 0 : 1 }}>
          {[[0, 0], [54, 0], [0, 54]].map(([x, y]) => <path key={`${x} ${y}`} fill-rule="evenodd" d={`M${x + 6} ${y} h18 a6 6 0 0 1 6 6 v18 a6 6 0 0 1 -6 6 h-18 a6 6 0 0 1 -6 -6 v-18 a6 6 0 0 1 6 -6 Z M${x + 7} ${y + 6} a1 1 0 0 0 -1 1 v16 a1 1 0 0 0 1 1 h16 a1 1 0 0 0 1 -1 v-16 a1 1 0 0 0 -1 -1 Z M${x + 11} ${y + 11} h8 v8 h-8 Z`} />)}
          <path d="M39 0h6v12h-6z M39 21h6v9h-6z M0 39h12v6H0z M21 39h15v6H21z M39 39h12v6H39z M39 51h6v9h-6z M60 39h9v6h-9z M75 39h9v12h-9z M54 54h12v9H54z M72 57h12v6H72z M39 69h9v15h-9z M54 72h9v12h-9z M69 69h6v6h-6z M75 75h9v9h-9z" />
        </svg>
        <svg class="finder-frame" aria-hidden="true" viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.6"><path d="M4 22 V13 A9 9 0 0 1 13 4 H22 M78 4 H87 A9 9 0 0 1 96 13 V22 M96 78 V87 A9 9 0 0 1 87 96 H78 M22 96 H13 A9 9 0 0 1 4 87 V78" /></svg>
        {state === 'found' && <svg class="finder-yes" aria-hidden="true" viewBox="0 0 72 72" fill="none"><circle cx="36" cy="36" r="36" fill="#FF5000" /><path d="M22 37 L32 47 L51 27" stroke="#fff" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round" /></svg>}
      </div>
      <h1>{state === 'found' ? 'Here it comes' : 'Scan the QR code'}</h1>
      <p role="status">{says ? SAYS[says] : { closed: 'It opens the ticket.', asking: 'Allow the camera if the phone asks.', looking: 'Hold it inside the frame.', reading: 'Looking for the code.', found: 'The ticket is open.' }[state]}</p>
      <div class="gate-act">
        {live
          ? <button type="button" class="quiet" disabled={state === 'found'} onClick={close}>Cancel</button>
          : canScan() && <button type="button" disabled={state === 'reading'} onClick={start}>{says && says !== 'other' ? 'Try the camera again' : 'Open camera'}</button>}
        {!live && <button type="button" class={canScan() ? 'quiet' : ''} disabled={state === 'reading'} onClick={() => file.current!.click()}>{state === 'reading' ? 'Reading…' : 'Use a photo'}</button>}
      </div>
      <input ref={file} type="file" accept="image/*" hidden onChange={taken} />
    </main>
  );
}
