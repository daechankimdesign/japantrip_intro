export const EASE = 'cubic-bezier(.32,.72,0,1)';
/** The dive, timed backwards from its end. The satellite pictures have become the drawn map by `map`, the camera
    rests at `fall`, and only then does the last of the passport leave the screen, at `book`. Seconds. */
export const DIVE = { soft: 0.35, softFor: 0.7, crisp: 0.95, map: 1.35, fall: 1.4, book: 1.9 };
export const isCalm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
/** The plane that appears on the ticket, both stamps and the way home. */
export const JET = 'M20 0 C20 -1.8 16 -2.7 11 -2.7 L6 -2.5 L-5 -18 L-8.5 -18.6 L-4 -2.4 L-14 -2 L-18.5 -7 L-20.4 -7.2 L-18.4 0 L-20.4 7.2 L-18.5 7 L-14 2 L-4 2.4 L-8.5 18.6 L-5 18 L6 2.5 L11 2.7 C16 2.7 20 1.8 20 0 Z';
/** Follow a finger even when it leaves the element. */
export const capture = (e: PointerEvent) => { try { (e.currentTarget as Element).setPointerCapture(e.pointerId); } catch { /* the drag still works without it */ } };
/** Screen px per design px of an element, so drags stay 1:1 with the finger at any size. */
export const scaleOf = (el: Element, width: number) => el.getBoundingClientRect().width / width || 1;
