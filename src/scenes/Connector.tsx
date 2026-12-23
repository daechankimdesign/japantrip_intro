// What ties a card to its place on a map. There is one design, whatever the card: a line, a dot on the place at the end of it,
// and the card on top. From the bottom up: line, dot, card. A place out of sight gets the same dot with a point on it, which
// shows the way. Sizes and colours are in app.css, under "connectors".

const POINT = 'M2.8 -4.4 L9.6 0 L2.8 4.4 Z';
const Shape = ({ of }: { of: string }) => <g class={of}><path class="dot-point" d={POINT} /><circle r="5.2" /></g>;

/** The dot, around 0, 0. Inside an element with the class `far` it has its point, towards the right: turn it to where the place is. */
export const Dot = () => <><Shape of="dot-edge" /><Shape of="dot-ring" /><Shape of="dot-core" /></>;

/** The dot and a line straight up from it, to go under a card that stands `line` px above the place. */
export const Stem = ({ line, bare, at, scale }: { line: number; bare: boolean; at: [number, number]; scale: number }) => (
  <svg aria-hidden="true" class="stem still" width="1" height="1" style={{ left: at[0], top: at[1], scale: String(scale) }}>
    {!bare && <g class="stem-line"><path class="lead-ring" d={`M0 0 V${-line}`} /><path class="lead-core" d={`M0 0 V${-line}`} /></g>}
    <g class="stem-dot"><Dot /></g>
  </svg>
);

/** The dot with its point, small enough for a line of text. */
export const Way = () => <svg aria-hidden="true" class="way" width="12" height="8.5" viewBox="-5.3 -5.3 15 10.6"><Shape of="dot-core" /></svg>;
