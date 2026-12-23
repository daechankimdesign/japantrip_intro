/**
 * Geometry for isometric line drawings, as SVG path data. No dependencies.
 *
 * World axes: x runs to the lower right on screen, y to the lower left, z straight up. The viewer
 * looks down from the corner with the largest x and y, so the faces it sees on a box are the top,
 * the "left" face (the one at the box's largest y, facing +y) and the "right" face (at the largest
 * x, facing +x).
 */

const COS30 = Math.cos(Math.PI / 6);

/**
 * @typedef {readonly [x: number, y: number]} Point A point on screen, in viewBox units.
 * @typedef {readonly [x: number, y: number]} Ground A point on the ground plane, before projection.
 * @typedef {readonly [x: number, y: number, z: number]} World A point in world units.
 * @typedef {{ x: number, y: number, z: number, w: number, d: number, h: number, r?: number }} Box
 *   A box standing at height z: w along x, d along y, h tall, its corners rounded by r.
 * @typedef {{ left: string, right: string, edges: string, top: string }} Faces
 *   The faces a viewer sees, in the order they paint. `edges` is stroke only; `top` is filled and
 *   stroked.
 */

/** The 8 corners of a box. */
const cornersOf = ({ x, y, z, w, d, h }) =>
  [0, w].flatMap((dx) => [0, d].flatMap((dy) => [0, h].map((dz) => [x + dx, y + dy, z + dz])));

/**
 * The outline of a rounded rectangle on the ground plane. It starts at the point furthest left on
 * screen and runs through the front corner, so `points[0..split]` is the half that faces the viewer
 * and `points[mid]` is the front corner itself.
 *
 * @returns {{ points: Ground[], mid: number, split: number }}
 */
export function rrect(x, y, w, d, r = 0, n = 6) {
  const arcs = [
    [x + r, y + d - r, 135, 90],
    [x + w - r, y + d - r, 90, 0],
    [x + w - r, y + r, 0, -45],
    [x + w - r, y + r, -45, -90],
    [x + r, y + r, -90, -180],
    [x + r, y + d - r, -180, -225],
  ];
  const points = [];
  let mid = 0;
  let split = 0;
  arcs.forEach(([cx, cy, from, to], arc) => {
    let steps = r ? Math.max(2, Math.round((n * Math.abs(to - from)) / 90)) : 1;
    // The front corner needs a point of its own, where the left and right faces meet.
    if (arc === 1 && steps % 2) steps += 1;
    // The third and fourth arcs share a centre, so the fourth skips the point they share.
    for (let step = arc === 3 ? 1 : 0; step <= steps; step++) {
      const angle = ((from + ((to - from) * step) / steps) * Math.PI) / 180;
      points.push([cx + r * Math.cos(angle), cy + r * Math.sin(angle)]);
      if (arc === 1 && step === steps / 2) mid = points.length - 1;
    }
    if (arc === 2) split = points.length - 1;
  });
  return { points, mid, split };
}

/**
 * The scale and origin that fit `boxes` into a drawing `width` px wide with `pad` px around it, so
 * strokes stay at their true width with no scaled group. Pass every box at every place it can
 * reach, so moving parts stay inside the frame. `margin` reserves extra px on any side for labels,
 * which `fit()` cannot measure. `maxHeight` shrinks the scale when a tall subject would overflow,
 * and the drawing is then centred across the width. `height` fixes the frame instead (pass the
 * same value as `width` for a square): the drawing scales to fit and is centred both ways.
 *
 * @param {Box[]} boxes
 * @param {{ width: number, height?: number, pad?: number, margin?: { top?: number, right?: number, bottom?: number, left?: number }, maxHeight?: number }} options
 * @returns {{ scale: number, origin: Point, width: number, height: number }}
 */
export function fit(boxes, { width, height, pad = 0, margin = {}, maxHeight } = {}) {
  const m = { top: 0, right: 0, bottom: 0, left: 0, ...margin };
  const unit = createIso();
  const points = boxes.flatMap((box) => cornersOf(box).map(([x, y, z]) => unit.iso(x, y, z)));
  const xs = points.map(([px]) => px);
  const ys = points.map(([, py]) => py);
  const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const room = width - 2 * pad - m.left - m.right;
  let scale = room / (maxX - minX);
  const chrome = 2 * pad + m.top + m.bottom;
  if (maxHeight && (maxY - minY) * scale + chrome > maxHeight) scale = (maxHeight - chrome) / (maxY - minY);
  // A fixed frame, such as a square: the drawing scales to fit both sides and sits centred.
  if (height) {
    scale = Math.min(scale, (height - chrome) / (maxY - minY));
    const slackX = (room - (maxX - minX) * scale) / 2;
    const slackY = (height - chrome - (maxY - minY) * scale) / 2;
    return { scale, origin: [pad + m.left + slackX - minX * scale, pad + m.top + slackY - minY * scale], width, height };
  }
  const slack = (room - (maxX - minX) * scale) / 2;
  return {
    scale,
    origin: [pad + m.left + slack - minX * scale, pad + m.top - minY * scale],
    width,
    height: Math.ceil((maxY - minY) * scale + chrome),
  };
}

/** The box around an upright cylinder, for `fit()` and `depthSort()`. */
export const cylinderBox = ({ x, y, z, radius, h }) => ({ x: x - radius, y: y - radius, z, w: 2 * radius, d: 2 * radius, h });

/** The box around a lying tube, for `fit()` and `depthSort()`. (x, y, z) is the centre of its start. */
export const tubeBox = ({ x, y, z, radius, length, axis = 'x' }) =>
  axis === 'x'
    ? { x, y: y - radius, z: z - radius, w: length, d: 2 * radius, h: 2 * radius }
    : { x: x - radius, y, z: z - radius, w: 2 * radius, d: length, h: 2 * radius };

/**
 * Orders items so each paints after everything in front of which it would otherwise show. Only
 * pairs whose outlines overlap on screen are ordered, which keeps the order exact for boxes that
 * do not intersect. Faces that touch count as apart, within `eps` world units, so decimal sizes
 * such as 0.1 + 0.2 still sort. Pairs with no order between them fall back to the sum of their
 * centres. Three or more boxes can overlap in a cycle, which no paint order can draw right: the
 * sort breaks it at the box furthest back and calls `onCycle` with the boxes still waiting. Split
 * one of them in two along an axis and sort again.
 *
 * @template T
 * @param {T[]} items
 * @param {(item: T) => Box} [boxOf]
 * @param {{ eps?: number, onCycle?: (stuck: T[]) => void }} [options]
 * @returns {T[]}
 */
export function depthSort(items, boxOf = (item) => item, { eps = 1e-6, onCycle } = {}) {
  const boxes = items.map(boxOf);
  const n = boxes.length;
  // A box projects to a hexagon: the intersection of its spans along x - y, x - z and y - z.
  const spans = boxes.map(({ x, y, z, w, d, h }) => [
    [x - y - d, x + w - y],
    [x - z - h, x + w - z],
    [y - z - h, y + d - z],
  ]);
  const overlap = (i, j) =>
    spans[i].every(([lo, hi], k) => lo < spans[j][k][1] - eps && spans[j][k][0] < hi - eps);
  // Outlines that only touch on screen still share a stroke along the line they touch, so they
  // get an order too, but only where it contradicts no real overlap.
  const touch = (i, j) =>
    spans[i].every(([lo, hi], k) => lo <= spans[j][k][1] + eps && spans[j][k][0] <= hi + eps);
  // How far a sits behind b along each axis: a positive gap is a real separation, a gap within
  // eps of 0 is contact.
  const gaps = (a, b) => [b.x - (a.x + a.w), b.y - (a.y + a.d), b.z - (a.z + a.h)];
  const behind = (a, b) => gaps(a, b).some((g) => g >= -eps);
  const apart = (a, b) => gaps(a, b).some((g) => g > eps);
  const below = (a, b) => gaps(a, b)[2] >= -eps;
  // Two boxes can each touch the other on a different axis, such as a wall and the top resting on
  // it. A real separation beats a contact; between two contacts, the box underneath goes first.
  const firstOf = (i, j) => {
    const [a, b] = [boxes[i], boxes[j]];
    const [ij, ji] = [behind(a, b), behind(b, a)];
    if (ij !== ji) return ij ? i : j;
    if (!ij) return -1;
    const [si, sj] = [apart(a, b), apart(b, a)];
    if (si !== sj) return si ? i : j;
    const [bi, bj] = [below(a, b), below(b, a)];
    if (bi !== bj) return bi ? i : j;
    return -1;
  };
  const centre = boxes.map(({ x, y, z, w, d, h }) => x + w / 2 + y + d / 2 + z + h / 2);
  const after = Array.from({ length: n }, () => []);
  const waiting = new Array(n).fill(0);
  const soft = [];
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const hard = overlap(i, j);
      if (!hard && !touch(i, j)) continue;
      const first = firstOf(i, j);
      if (first < 0) continue;
      const pair = first === i ? [i, j] : [j, i];
      if (!hard) {
        soft.push(pair);
        continue;
      }
      after[pair[0]].push(pair[1]);
      waiting[pair[1]]++;
    }
  }
  const reaches = (from, to) => {
    const seen = new Uint8Array(n);
    const stack = [from];
    while (stack.length) {
      const v = stack.pop();
      if (v === to) return true;
      if (seen[v]) continue;
      seen[v] = 1;
      stack.push(...after[v]);
    }
    return false;
  };
  for (const [back, front] of soft) {
    if (reaches(front, back)) continue;
    after[back].push(front);
    waiting[front]++;
  }
  const done = new Array(n).fill(false);
  const order = [];
  for (let step = 0; step < n; step++) {
    let next = -1;
    for (let i = 0; i < n; i++) {
      if (!done[i] && waiting[i] === 0 && (next < 0 || centre[i] < centre[next])) next = i;
    }
    // A cycle: break it at the item furthest back.
    if (next < 0) {
      onCycle?.(items.filter((_, i) => !done[i]));
      for (let i = 0; i < n; i++) if (!done[i] && (next < 0 || centre[i] < centre[next])) next = i;
    }
    done[next] = true;
    order.push(items[next]);
    for (const j of after[next]) waiting[j]--;
  }
  return order;
}

/** The convex hull of screen points, in order: the silhouette of a convex solid from its projected points. */
export function hullOf(points) {
  const p = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (list) => {
    const out = [];
    for (const q of list) {
      while (out.length >= 2 && cross(out[out.length - 2], out[out.length - 1], q) <= 0) out.pop();
      out.push(q);
    }
    out.pop();
    return out;
  };
  return [...half(p), ...half([...p].reverse())];
}

/**
 * A projection with its scale and origin baked in. Every helper returns SVG path data in the same
 * screen units, rounded to `precision` decimals.
 *
 * @param {{ scale?: number, origin?: Point, precision?: number }} [options]
 */
export function createIso({ scale = 1, origin = [0, 0], precision = 2 } = {}) {
  const [ox, oy] = origin;
  const factor = 10 ** precision;
  // Curves are polygons. Keep each segment about 2 px long on screen, so arcs never show facets.
  const arcSteps = (r) => Math.min(64, Math.max(6, Math.ceil(0.65 * r * scale)));
  const circleSteps = (r) => Math.min(256, Math.max(32, Math.ceil(2.6 * r * scale)));
  const round = (value) => Math.round(value * factor) / factor;

  /** @returns {Point} */
  const iso = (x, y, z = 0) => [ox + (x - y) * COS30 * scale, oy + ((x + y) / 2 - z) * scale];

  /** @param {readonly Point[]} points */
  const pathOf = (points, close = true) =>
    'M' + points.map(([px, py]) => `${round(px)} ${round(py)}`).join('L') + (close ? 'Z' : '');

  /** A line between two screen points. */
  const seg = (a, b) => `M${round(a[0])} ${round(a[1])}L${round(b[0])} ${round(b[1])}`;

  /** A polygon through world points. Give a face on a side its fixed x or y in every corner. */
  const face = (/** @type {readonly World[]} */ corners) =>
    pathOf(corners.map(([x, y, z]) => iso(x, y, z)));

  /** A flat rectangle at height z. */
  const quad = (x, y, w, d, z) =>
    face([
      [x, y, z],
      [x + w, y, z],
      [x + w, y + d, z],
      [x, y + d, z],
    ]);

  /** The outline of a rounded rectangle at height z. */
  const outline = (x, y, w, d, r, z) =>
    pathOf(rrect(x, y, w, d, r, arcSteps(r)).points.map(([px, py]) => iso(px, py, z)));

  /**
   * A solid box, rounded or not. `frontEdge: false` leaves out the upright line at the front
   * corner, for shapes with no corner there.
   *
   * @param {Box} box
   * @returns {Faces}
   */
  function slab({ x, y, z, w, d, h, r = 0 }, { frontEdge = true } = {}) {
    const { points, mid, split } = rrect(x, y, w, d, r, arcSteps(r));
    const front = points.slice(0, split + 1);
    const low = front.map(([px, py]) => iso(px, py, z));
    const high = front.map(([px, py]) => iso(px, py, z + h));
    // A rounded corner has no edge to draw: only a square front corner gets its upright line.
    const uprights = frontEdge && !r ? [0, mid, split] : [0, split];
    return {
      left: pathOf([...low.slice(0, mid + 1), ...high.slice(0, mid + 1).reverse()]),
      right: pathOf([...low.slice(mid), ...high.slice(mid).reverse()]),
      edges: pathOf(low, false) + uprights.map((i) => seg(low[i], high[i])).join(''),
      top: pathOf(points.map(([px, py]) => iso(px, py, z + h))),
    };
  }

  /**
   * An upright cylinder centred on (x, y): a disk, a platter, a database, a post.
   *
   * @returns {Faces}
   */
  const cylinder = ({ x, y, z, radius, h }) =>
    slab(
      { x: x - radius, y: y - radius, z, w: 2 * radius, d: 2 * radius, h, r: radius },
      { frontEdge: false },
    );

  /**
   * A box open at the top: an enclosure, a tray, a chassis with its lid off. Paint `outer`, then
   * the inside clipped to `rim` (innerRight, innerLeft, floor, innerEdges, then the contents), then
   * `rim` as a stroke over everything.
   */
  function openBox({ x, y, z, w, d, h, wall, floor }) {
    const [ix, iy, iw, id] = [x + wall, y + wall, w - 2 * wall, d - 2 * wall];
    const [low, high] = [z + floor, z + h];
    const corner = iso(ix, iy, low);
    const outerFaces = slab({ x, y, z, w, d, h });
    return {
      outer: outerFaces,
      rim: outline(ix, iy, iw, id, 0, high),
      /** The far wall that faces +x. Shade it like a right face. */
      innerRight: face([
        [ix, iy, high],
        [ix, iy + id, high],
        [ix, iy + id, low],
        [ix, iy, low],
      ]),
      /** The far wall that faces +y. Shade it like a left face. */
      innerLeft: face([
        [ix, iy, high],
        [ix + iw, iy, high],
        [ix + iw, iy, low],
        [ix, iy, low],
      ]),
      floor: quad(ix, iy, iw, id, low),
      innerEdges:
        seg(corner, iso(ix, iy + id, low)) + seg(corner, iso(ix + iw, iy, low)) + seg(corner, iso(ix, iy, high)),
      /** The inside, on the ground plane, for placing contents. */
      inside: { x: ix, y: iy, z: low, w: iw, d: id, h: high - low },
      /**
       * The two walls nearest the viewer, to paint again after contents that stand taller than
       * the walls (keys in a case, cards in a chassis). Paint the contents unclipped, then `left`,
       * `right`, `band` (the top of those walls, filled and stroked) and `edges`.
       */
      near: {
        left: outerFaces.left,
        right: outerFaces.right,
        band: face([
          [x, iy + id, high],
          [x, y + d, high],
          [x + w, y + d, high],
          [x + w, y, high],
          [ix + iw, y, high],
          [ix + iw, iy + id, high],
        ]),
        edges: outerFaces.edges + seg(iso(x, iy + id, high), iso(ix + iw, iy + id, high)) + seg(iso(ix + iw, iy + id, high), iso(ix + iw, y, high)),
      },
    };
  }

  /** How far the silhouette of a rising box reaches past it, so its own hairlines are not clipped. */
  const bleed = 0.8;

  /**
   * A box that rises out of the surface under it. Clip it to `silhouette` and translate it down by
   * `drop` px to sink it all the way. `base` is the front edge where it meets the surface, drawn
   * outside the clip.
   *
   * @param {Box} box
   * @returns {Faces & { base: string, silhouette: string, drop: number }}
   */
  function rising(box) {
    const { x, y, z, w, d, h, r = 0 } = box;
    const { points, split } = rrect(x, y, w, d, r, arcSteps(r));
    // The silhouette is grown on screen by `bleed` world units to the sides and above, so the
    // part's own hairlines are not clipped, and stops exactly on its base edges below: any bleed
    // there shows a sliver of a sunk part under the base line, which `base` (drawn outside the
    // clip) covers anyway.
    const e = bleed * scale;
    const at = (px, py, pz, dx = 0, dy = 0) => {
      const [sx, sy] = iso(px, py, pz);
      return [sx + dx, sy + dy];
    };
    return {
      ...slab(box),
      base: pathOf(
        points.slice(0, split + 1).map(([px, py]) => iso(px, py, z)),
        false,
      ),
      silhouette: pathOf([
        at(x, y + d, z + h, -e, -e),
        at(x, y, z + h, 0, -e),
        at(x + w, y, z + h, e, -e),
        // The two lower corners sit on the base edges extended by e px, so the clip's lower
        // boundary is the base line itself.
        at(x + w, y, z, e, -e * Math.tan(Math.PI / 6)),
        at(x + w, y + d, z),
        at(x, y + d, z, -e, -e * Math.tan(Math.PI / 6)),
      ]),
      drop: h * scale,
    };
  }

  /**
   * Any outline on the ground plane, raised from z by h: a key, a bracket, an L-, U- or C-shaped
   * part. Only the walls that face the viewer are drawn. `sides` lists them back to front, each
   * with its role ('left' for walls that face along y, 'right' for walls that face along x), its
   * fill and its own edges: paint them in that order, then `top`. With a notch in the outline a
   * far wall can show through a near one, so `sides` is the safe default. `left`, `right` and
   * `edges` are the same walls merged, for convex outlines only.
   *
   * @param {readonly Ground[]} points
   * @returns {Faces & { sides: { role: 'left' | 'right', d: string, edges: string }[] }}
   */
  function extrude(points, z, h) {
    const area = points.reduce((sum, [ax, ay], i) => {
      const [bx, by] = points[(i + 1) % points.length];
      return sum + ax * by - bx * ay;
    }, 0);
    const sign = Math.sign(area);
    const walls = points.map((a, i) => {
      const b = points[(i + 1) % points.length];
      const nx = (b[1] - a[1]) * sign;
      const ny = (a[0] - b[0]) * sign;
      return { a, b, nx, ny, seen: nx + ny > 1e-6, index: i };
    });
    const seen = walls.filter((wall) => wall.seen);
    // Order the walls in view. Two walls that overlap on screen share some span of x - y. At the
    // middle of that span, the one with the smaller x + y is further from the viewer.
    const u = ([px, py]) => px - py;
    const depthAt = (wall, at) => {
      const [ua, ub] = [u(wall.a), u(wall.b)];
      const t = ub === ua ? 0 : (at - ua) / (ub - ua);
      return wall.a[0] + wall.a[1] + t * (wall.b[0] + wall.b[1] - wall.a[0] - wall.a[1]);
    };
    const after = seen.map(() => []);
    const waiting = seen.map(() => 0);
    seen.forEach((p, i) =>
      seen.forEach((q, j) => {
        if (j <= i) return;
        const lo = Math.max(Math.min(u(p.a), u(p.b)), Math.min(u(q.a), u(q.b)));
        const hi = Math.min(Math.max(u(p.a), u(p.b)), Math.max(u(q.a), u(q.b)));
        if (hi - lo < 1e-6) return;
        const [dp, dq] = [depthAt(p, (lo + hi) / 2), depthAt(q, (lo + hi) / 2)];
        if (Math.abs(dp - dq) < 1e-9) return;
        const [back, front] = dp < dq ? [i, j] : [j, i];
        after[back].push(front);
        waiting[front]++;
      }),
    );
    const mid = (wall) => wall.a[0] + wall.a[1] + wall.b[0] + wall.b[1];
    const rank = new Map();
    const placed = seen.map(() => false);
    for (let step = 0; step < seen.length; step++) {
      let next = -1;
      seen.forEach((wall, i) => {
        if (!placed[i] && waiting[i] === 0 && (next < 0 || mid(wall) < mid(seen[next]))) next = i;
      });
      if (next < 0) seen.forEach((wall, i) => { if (!placed[i] && (next < 0 || mid(wall) < mid(seen[next]))) next = i; });
      placed[next] = true;
      rank.set(seen[next].index, step);
      for (const j of after[next]) waiting[j]--;
    }
    const sides = seen
      .map((wall) => {
        const [ax, ay] = wall.a;
        const [bx, by] = wall.b;
        return {
          index: wall.index,
          role: Math.abs(wall.nx) > Math.abs(wall.ny) ? 'right' : 'left',
          d: pathOf([iso(ax, ay, z), iso(bx, by, z), iso(bx, by, z + h), iso(ax, ay, z + h)]),
          edges: seg(iso(ax, ay, z), iso(bx, by, z)),
        };
      })
      .sort((p, q) => rank.get(p.index) - rank.get(q.index));
    const byIndex = new Map(sides.map((side) => [side.index, side]));
    let left = '';
    let right = '';
    let edges = '';
    for (const side of sides) {
      if (side.role === 'right') right += side.d;
      else left += side.d;
      edges += side.edges;
    }
    walls.forEach((wall, i) => {
      // A corner gets an upright edge where a wall comes into view, or where two walls in view
      // meet at more than a slight bend. It goes with the later of the walls that meet there.
      const prev = walls[(i - 1 + walls.length) % walls.length];
      const turn = Math.abs(
        Math.atan2(prev.nx * wall.ny - prev.ny * wall.nx, prev.nx * wall.nx + prev.ny * wall.ny),
      );
      if (wall.seen !== prev.seen || (wall.seen && turn > 0.5)) {
        const [ax, ay] = wall.a;
        const upright = seg(iso(ax, ay, z), iso(ax, ay, z + h));
        const owners = [wall, prev].filter((w) => w.seen).map((w) => byIndex.get(w.index));
        owners.sort((p, q) => rank.get(q.index) - rank.get(p.index))[0].edges += upright;
        edges += upright;
      }
    });
    const xs = points.map(([px]) => px);
    const ys = points.map(([, py]) => py);
    const top = pathOf(points.map(([px, py]) => iso(px, py, z + h)));
    const wallBox = (index) => {
      const { a, b } = walls[index];
      const [x0, x1, y0, y1] = [Math.min(a[0], b[0]), Math.max(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[1], b[1])];
      return { x: x0, y: y0, z, w: x1 - x0, d: y1 - y0, h };
    };
    return {
      left,
      right,
      edges,
      top,
      sides: sides.map(({ role, d, edges: e }) => ({ role, d, edges: e })),
      // Each wall and the top with a box of its own, for depthSort with the rest of the scene.
      // Walls are boxes with no thickness; the top is a box with no height. Exact for outlines
      // whose walls run along x and y.
      parts: [
        ...sides.map(({ index, role, d, edges: e }) => ({ kind: 'side', role, d, edges: e, box: wallBox(index) })),
        { kind: 'top', d: top, box: { x: Math.min(...xs), y: Math.min(...ys), z: z + h, w: Math.max(...xs) - Math.min(...xs), d: Math.max(...ys) - Math.min(...ys), h: 0 } },
      ],
    };
  }

  /**
   * A cylinder lying along x or y: a pipe, a lens barrel, a motor, a roller. (x, y, z) is the
   * centre of the end furthest from the viewer, and the tube runs `length` units along `axis`.
   * Paint `body`, then `edges`, then `cap` (filled and stroked). The body faces up and toward the
   * viewer, so it takes the role in `roles.body`; the near end takes `roles.cap`.
   */
  function tube({ x, y, z, radius, length, axis = 'x', n = circleSteps(radius) }) {
    const circle = (cx, cy, cz) =>
      Array.from({ length: n }, (_, k) => {
        const angle = (k / n) * 2 * Math.PI;
        const [p, q] = [radius * Math.cos(angle), radius * Math.sin(angle)];
        return axis === 'x' ? iso(cx, cy + p, cz + q) : iso(cx + p, cy, cz + q);
      });
    const near = axis === 'x' ? circle(x + length, y, z) : circle(x, y + length, z);
    const hull = hullOf([...circle(x, y, z), ...near]);
    return {
      body: pathOf(hull),
      edges: pathOf(hull),
      cap: pathOf(near),
      roles: axis === 'x' ? { body: 'left', cap: 'right' } : { body: 'right', cap: 'left' },
    };
  }

  /**
   * A circle of radius r around a world point, lying in a plane: 'x' for a face that looks along
   * x (a fan on a right face), 'y' for a face that looks along y, 'z' for a flat circle.
   */
  function ring(plane, [cx, cy, cz], r, n = circleSteps(r)) {
    const points = Array.from({ length: n }, (_, k) => {
      const angle = (k / n) * 2 * Math.PI;
      const [u, v] = [r * Math.cos(angle), r * Math.sin(angle)];
      if (plane === 'x') return iso(cx, cy + u, cz + v);
      if (plane === 'y') return iso(cx + u, cy, cz + v);
      return iso(cx + u, cy + v, cz);
    });
    return pathOf(points);
  }

  /**
   * The SVG transform that lays a 2D group, such as text, on a plane at a world point. Its units
   * become world units. 'top' reads along +x; 'left' (the face toward +y) reads along +x, upright;
   * 'right' (the face toward +x) reads along -y, upright.
   */
  // Planes can be named by the face ('top', 'left', 'right') or by the axis they face ('z', 'y', 'x').
  const PLANE = { z: 'top', y: 'left', x: 'right', top: 'top', left: 'left', right: 'right' };

  function onPlane(plane, [x, y, z]) {
    plane = PLANE[plane];
    const o = iso(x, y, z);
    const [along, down] = {
      top: [iso(x + 1, y, z), iso(x, y + 1, z)],
      left: [iso(x + 1, y, z), iso(x, y, z - 1)],
      right: [iso(x, y - 1, z), iso(x, y, z - 1)],
    }[plane];
    const linear = [along[0] - o[0], along[1] - o[1], down[0] - o[0], down[1] - o[1]].map(
      (value) => Math.round(value * 1e4) / 1e4,
    );
    return `matrix(${linear.join(' ')} ${round(o[0])} ${round(o[1])})`;
  }

  /**
   * Text laid in a rectangle on a face: the transform and font size (in world units) that fit
   * `text` inside `w` by `h` units, with `inset` units to spare on every side. `corner` is the
   * rectangle's top-left corner as the text reads it. Glyph width is estimated at 0.6 em, so check
   * the render for wide fonts.
   */
  function faceText(plane, [x, y, z], text, { w, h, inset = 2, maxSize = Infinity }) {
    plane = PLANE[plane];
    const size = Math.min(maxSize, (h - 2 * inset) * 0.9, (w - 2 * inset) / (0.6 * Math.max(1, text.length)));
    // Centre the cap height (about 0.7 em) in the rectangle; start the line `inset` units in.
    const drop = h / 2 + 0.35 * size;
    const at = {
      top: [x + inset, y + drop, z],
      left: [x + inset, y, z - drop],
      right: [x, y - inset, z - drop],
    }[plane];
    return { transform: onPlane(plane, at), size: Math.round(size * 100) / 100 };
  }

  /**
   * A box whose top is smaller than its base: a keycap, a chamfered lid, a bevelled boss, a
   * tapered foot. The top is inset by `inset` on every side (keep it below h, or the back faces
   * would show). Returns the same faces as `slab()`, so it paints the same way.
   *
   * @param {Box & { inset: number }} box
   * @returns {Faces}
   */
  function frustum({ x, y, z, w, d, h, r = 0, inset }) {
    const n = arcSteps(r);
    const rt = r ? Math.max(r - inset, 0.01) : 0;
    const base = rrect(x, y, w, d, r, n);
    const cap = rrect(x + inset, y + inset, w - 2 * inset, d - 2 * inset, rt, n);
    const { mid, split } = base;
    const low = base.points.slice(0, split + 1).map(([px, py]) => iso(px, py, z));
    const high = cap.points.slice(0, split + 1).map(([px, py]) => iso(px, py, z + h));
    const uprights = r ? [0, split] : [0, mid, split];
    return {
      left: pathOf([...low.slice(0, mid + 1), ...high.slice(0, mid + 1).reverse()]),
      right: pathOf([...low.slice(mid), ...high.slice(mid).reverse()]),
      edges: pathOf(low, false) + uprights.map((i) => seg(low[i], high[i])).join(''),
      top: pathOf(cap.points.map(([px, py]) => iso(px, py, z + h))),
    };
  }

  /** Maps a point (u, v) of a plane to world: 'x' is a face at fixed x (u along y, v up), 'y' a face at fixed y (u along x, v up), 'z' a flat area (u along x, v along y). */
  const onFace = (plane, [x, y, z], u, v) =>
    plane === 'x' ? [x, y + u, z + v] : plane === 'y' ? [x + u, y, z + v] : [x + u, y + v, z];

  /**
   * A rounded rectangle on a face: a port, a button, a door, a vent slot, a label plate. `at` is
   * the corner with the smallest u and v (see `onFace`), `w` and `h` its size along u and v.
   */
  function panel(plane, at, w, h, r = 0) {
    const { points } = rrect(0, 0, w, h, Math.min(r, w / 2, h / 2), arcSteps(r));
    return pathOf(points.map(([u, v]) => iso(...onFace(plane, at, u, v))));
  }

  /**
   * `count` copies of a detail along one direction of a face, `step` units apart: fins, vent
   * slots, ribs, rows of chips. `draw(u, i)` returns path data for the copy at offset u.
   */
  const repeat = (count, start, step, draw) => Array.from({ length: count }, (_, i) => draw(start + i * step, i)).join('');

  /**
   * A fan on a face or a top: its opening, a hub, and `blades` curved blades between them.
   * `plane` and `centre` work as in `ring()`. Paint `opening` in a darker role (it is a recess),
   * `rim` as edges, `blades` filled in the top role with edges, then `hub` and `cap`. Blades
   * read at about 6 px wide on screen or more; below that, use fewer of them.
   */
  function fan(plane, [cx, cy, cz], radius, { blades = 9, hub = 0.32, sweep = 0.9, gap = 0.94 } = {}) {
    const point = (rr, angle) => {
      const [u, v] = [rr * Math.cos(angle), rr * Math.sin(angle)];
      return iso(...(plane === 'x' ? [cx, cy + u, cz + v] : plane === 'y' ? [cx + u, cy, cz + v] : [cx + u, cy + v, cz]));
    };
    const r0 = radius * hub;
    const r1 = radius * gap;
    const steps = Math.max(6, Math.ceil(0.25 * radius * scale));
    // Each blade is a closed shape: a leading edge that sweeps out to the tip, and a trailing edge
    // that runs back to the hub, so blades read as solid parts rather than hairlines.
    const blade = (k) => {
      const a0 = (k / blades) * 2 * Math.PI;
      const span = (2 * Math.PI) / blades;
      const curve = (offset, widen) =>
        Array.from({ length: steps + 1 }, (_, j) => {
          const t = j / steps;
          return point(r0 + (r1 - r0) * t, a0 + sweep * Math.sin((t * Math.PI) / 2) - offset * span * (widen ? 0.35 + 0.65 * t : 1));
        });
      return pathOf([...curve(0, false), ...curve(0.55, true).reverse()]);
    };
    return {
      opening: ring(plane, [cx, cy, cz], radius),
      rim: ring(plane, [cx, cy, cz], radius * 1.06),
      blades: Array.from({ length: blades }, (_, k) => blade(k)).join(''),
      hub: ring(plane, [cx, cy, cz], r0),
      cap: ring(plane, [cx, cy, cz], r0 * 0.55),
    };
  }

  /** The screen translate, in px, for moving a part by (dx, dy, dz) world units. */
  const shift = (dx = 0, dy = 0, dz = 0) => {
    const [x0, y0] = iso(0, 0, 0);
    const [x1, y1] = iso(dx, dy, dz);
    return { x: round(x1 - x0), y: round(y1 - y0) };
  };

  return { iso, pathOf, seg, face, quad, outline, slab, frustum, cylinder, tube, openBox, rising, extrude, ring, fan, panel, onFace, repeat, onPlane, faceText, shift };
}
