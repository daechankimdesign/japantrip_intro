/** The first page: how long the itinerary takes to go up and out of sight, seconds. Then the printing begins. */
export const CHECK = { lift: 0.75 };
/** The ticket: it slides out, the camera goes to its left side, the highlighter circles where and when, and the camera follows
    the ticket to the tip. Each number is when that part starts, seconds after printing starts. `wait` is the pause before it, and `out` is how long printing takes. */
export const PRINT = { wait: 0.6, out: 1.2, left: 1.3, pen: 2.5, right: 4.7 };
/** The ticket home, seconds after its page opens: it slides in from the left, the camera goes to its left side, the
    highlighter circles where and when, and it slides out to the left. `enter` and `slide` are how long those two take. */
export const RETURN = { in: 0.4, enter: 1, close: 1.9, pen: 3.1, out: 6.05, slide: 0.85 };
/** Too faint to see, but a phone already draws it: whatever comes next waits like this, so that it is ready when it moves. */
export const FAINT = 0.004;
export const EASE = 'cubic-bezier(.32,.72,0,1)';
/** The dive begins as the passport comes in and is over before she can stamp it. On the way the satellite pictures become
    the drawn map: a soft patch from `soft`, all of it from `crisp`, when it is large enough to fill the screen. Seconds. */
export const DIVE = { soft: 0.7, softFor: 0.6, crisp: 1.6, fall: 1.9 };
export const FALLING = `transform ${DIVE.fall}s cubic-bezier(.42,0,.25,1)`;
/** The flight, seconds after the ticket is gone. One move of the camera: quickly out of Korea, then slower and slower into Japan.
    `plane` is how long it flies, `label` when the two cities get their names, and `passport` when it looks up from below: time to read them first. */
export const CROSSING = { wait: 0.2, camera: 4.2, plane: 3.1, label: 3, passport: 4.8 };
/** How the passport comes up to wait at the bottom. The view over Japan goes up with it, in the very same way, so they never meet. */
export const PEEKS = '.9s cubic-bezier(.2,1.25,.4,1)';
export const PANNING = `translate ${PEEKS}`;
/** When the passport opens by itself, seconds after it is taken out. It needs just under one to come up. */
export const OPENS = 1.2;
/** How long the passport takes to leave the screen, with the map already lying behind it. */
export const PULL = 1;
/** How long day takes to become night, and back: one slow fade that everything shares. Seconds. */
export const NIGHTFALL = 1.7;
export const isCalm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
/** The plane that appears on the ticket, both stamps and the way home. */
export const JET = 'M20 0 C20 -1.8 16 -2.7 11 -2.7 L6 -2.5 L-5 -18 L-8.5 -18.6 L-4 -2.4 L-14 -2 L-18.5 -7 L-20.4 -7.2 L-18.4 0 L-20.4 7.2 L-18.5 7 L-14 2 L-4 2.4 L-8.5 18.6 L-5 18 L6 2.5 L11 2.7 C16 2.7 20 1.8 20 0 Z';
/** Follow a finger even when it leaves the element. */
export const capture = (e: PointerEvent) => { try { (e.currentTarget as Element).setPointerCapture(e.pointerId); } catch { /* the drag still works without it */ } };
/** Screen px per design px of an element, so drags stay 1:1 with the finger at any size. */
export const scaleOf = (el: Element, width: number) => el.getBoundingClientRect().width / width || 1;
