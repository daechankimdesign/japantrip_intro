/**
 * Small writers that turn kernel geometry into SVG elements with the painter's attributes, so a
 * drawing script only describes its parts. No dependencies.
 *
 *   const c = composer({ k, paint });
 *   c.solid(k.slab(box), 'on')        // left, right, edges, top
 *   c.parts(items)                     // anything from c.item(...), in depthSort order
 *   c.label({ at, side, name, value }) // leader, halo, anchor and two lines of text
 *   c.labels([...], { width })         // a row of labels, sides chosen so none collide
 *   c.svg(frame, body, { defs })       // the root element, style and defs
 */

/**
 * @param {{ k: ReturnType<import('./isometric.js').createIso>, paint: ReturnType<import('./paint.js').painter>, labelTop?: number }} options
 *   `labelTop` is the y, in px, of the top of the label row: `pad` when the row sits in `fit()`'s top margin.
 */
export function composer({ k, paint, labelTop = 16 }) {
  const a = paint.attrs;
  const path = (kind, d, state = 'off') => (d ? `<path ${a(kind, state)} d="${d}"/>` : '');

  /** A box, rounded slab or cylinder: left, right, edges, then top. `{ top: false }` leaves the top out. */
  const solid = (f, state = 'off', { top = true } = {}) =>
    path('left', f.left, state) + path('right', f.right, state) + path('edges', f.edges, state) + (top ? path('top', f.top, state) : '');

  /** An extruded outline, walls back to front, then its top. */
  const extruded = (e, state = 'off') =>
    e.sides.map((s) => path(s.role, s.d, state) + path('edges', s.edges, state)).join('') + path('top', e.top, state);

  /** A lying tube: body, outline, then its near cap. */
  const tubed = (t, state = 'off') =>
    path(t.roles.body, t.body, state) + path('edges', t.edges, state) + path('face-' + t.roles.cap, t.cap, state);

  /**
   * One sortable thing for `depthSort`: its box and a function that writes it. Mix solids,
   * cylinders, tubes and the pieces of an extruded part (`k.extrude(...).parts`) in one list.
   */
  const item = (box, draw) => ({ box, draw });

  /** Sorts items back to front and writes them. Warns once per cycle on stderr. */
  function parts(items, depthSort) {
    return depthSort(items, (it) => it.box, {
      onCycle: (stuck) => console.error(`depthSort: ${stuck.length} parts overlap in a cycle; split one of them along an axis`),
    })
      .map((it) => it.draw())
      .join('');
  }

  /**
   * The pieces of an extruded part as sortable items, so a part that wraps another (an L
   * heatsink around a socket, a U bracket around a drive) interleaves with it correctly.
   * `detail(part)` returns extra SVG drawn with that piece, such as fins on one wall: test
   * `part.kind`, `part.role` and `part.box` (a wall's box has w or d of 0, at its fixed x or y).
   */
  const extrudedItems = (e, state = 'off', detail = () => '') =>
    e.parts.map((p) =>
      item(p.box, () => (p.kind === 'top' ? path('top', p.d, state) : path(p.role, p.d, state) + path('edges', p.edges, state)) + detail(p)),
    );

  /**
   * A label in the row above the drawing: a halo and a leader from `at` (a screen point) up to the
   * row, an anchor ring, and a name over a value. `side: 'end'` sets the text left of the leader.
   */
  function label({ at: [x, y], side = 'start', name, value, row = labelTop, halo = true }) {
    const tx = side === 'end' ? x - 8 : x + 8;
    const bottom = row + 34;
    return (
      (halo && y - 4 > bottom ? `<line ${a('halo')} x1="${x}" y1="${y - 4}" x2="${x}" y2="${bottom}"/>` : '') +
      `<line ${a('leader')} x1="${x}" y1="${y}" x2="${x}" y2="${bottom}"/>` +
      `<circle ${a('anchor')} cx="${x}" cy="${y}" r="2.5"/>` +
      `<text ${a('name')} x="${tx}" y="${row + 14}" text-anchor="${side}">${name}</text>` +
      (value === undefined ? '' : `<text ${a('value')} x="${tx}" y="${row + 29}" text-anchor="${side}">${value}</text>`)
    );
  }

  /**
   * Lays out several labels in one row: each text goes on the side of its leader that keeps it
   * inside the frame and clear of the others, widths estimated at 0.6 em. A label that fits on
   * neither side is reported on stderr: move its anchor along its part, or shorten the text.
   *
   * @param {{ at: number[], name: string, value?: string, side?: 'start' | 'end' }[]} list
   * @param {{ width: number, fontSize?: number, gap?: number }} frame
   */
  function labels(list, { width, fontSize = 11, gap = 12 }) {
    const span = ({ at: [x], name, value = '' }, side) => {
      const w = 0.6 * fontSize * Math.max(name.length, String(value).length);
      return side === 'end' ? [x - 8 - w, x] : [x, x + 8 + w];
    };
    // Try every combination of sides (labels are few) and keep the clear one that moves the
    // fewest labels off their preferred side.
    const items = [...list].sort((p, q) => p.at[0] - q.at[0]);
    const prefer = (l) => l.side ?? (l.at[0] > width * 0.66 ? 'end' : 'start');
    const options = (l) => (l.side ? [l.side] : [prefer(l), prefer(l) === 'end' ? 'start' : 'end']);
    let best = null;
    const walk = (i, chosen, spans, cost) => {
      if (best && cost >= best.cost) return;
      if (i === items.length) return void (best = { chosen: [...chosen], cost });
      options(items[i]).forEach((side, n) => {
        const [lo, hi] = span(items[i], side);
        if (lo < 0 || hi > width || spans.some(([a2, b2]) => !(hi + gap <= a2 || lo >= b2 + gap))) return;
        walk(i + 1, [...chosen, side], [...spans, [lo, hi]], cost + n);
      });
    };
    walk(0, [], [], 0);
    if (!best) console.error(`labels: no layout keeps all ${items.length} labels apart in one row; move an anchor along its part or shorten a label`);
    return items.map((l, i) => label({ ...l, side: best ? best.chosen[i] : prefer(l) })).join('');
  }

  /**
   * Labels in a column beside the drawing, each level with its anchor and joined to it by a
   * level leader: the layout for exploded views and tall stacks, where a leader running up
   * would cross the layers above. `x` is the column's edge in px; `side: 'end'` puts the column
   * on the left of the drawing with text ending at x. Labels closer than `gap` px are pushed
   * apart vertically.
   */
  function labelColumn(list, { x, side = 'start', gap = 34 }) {
    const sorted = [...list].sort((p, q) => p.at[1] - q.at[1]);
    let last = -Infinity;
    return sorted
      .map(({ at: [ax, ay], name, value }) => {
        const y = Math.max(ay, last + gap);
        last = y;
        const tx = side === 'end' ? x - 4 : x + 4;
        const bend = side === 'end' ? x + 4 : x - 4;
        return (
          `<path ${a('leader')} d="M${ax} ${ay}L${bend} ${y}L${side === 'end' ? x : x} ${y}"/>` +
          `<circle ${a('anchor')} cx="${ax}" cy="${ay}" r="2.5"/>` +
          `<text ${a('name')} x="${tx}" y="${y - 2}" text-anchor="${side}">${name}</text>` +
          (value === undefined ? '' : `<text ${a('value')} x="${tx}" y="${y + 12}" text-anchor="${side}">${value}</text>`)
        );
      })
      .join('');
  }

  /**
   * A face with openings cut through it: a cutaway window in a chassis wall, a hole in a plate.
   * `outer` and every hole are path data from `k.face()`, `k.panel()` or `k.ring()`.
   */
  const holed = (kind, outer, holes, state = 'off') => `<path ${a(kind, state)} fill-rule="evenodd" d="${outer}${holes.join('')}"/>`;

  /** Text laid inside a panel on a face, fitted with `k.faceText`. */
  function faceLabel(plane, corner, text, box, kind = 'value', state = 'off') {
    const t = k.faceText(plane, corner, text, box);
    return `<text ${a(kind, state)} transform="${t.transform}" font-size="${t.size}">${text}</text>`;
  }

  /** The whole document. */
  const svg = (frame, body, { defs = '' } = {}) =>
    `<svg xmlns="http://www.w3.org/2000/svg" ${paint.root()} viewBox="0 0 ${frame.width} ${frame.height}" width="${frame.width}" height="${frame.height}">\n` +
    `${paint.style()}${defs ? `<defs>${defs}</defs>` : ''}\n${body}\n</svg>\n`;

  return { path, solid, extruded, tubed, item, parts, extrudedItems, label, labels, labelColumn, holed, faceLabel, svg };
}
