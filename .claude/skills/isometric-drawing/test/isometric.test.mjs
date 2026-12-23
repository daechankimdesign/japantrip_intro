import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createIso, depthSort, fit } from '../scripts/isometric.js';

const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-6, `${actual} ≈ ${expected}`);

test('x goes to the lower right, y to the lower left, z up', () => {
  const { iso } = createIso({ scale: 10, origin: [100, 50] });
  assert.deepEqual(iso(0, 0, 0), [100, 50]);
  near(iso(1, 0, 0)[0], 108.660254);
  near(iso(1, 0, 0)[1], 55);
  near(iso(0, 1, 0)[0], 91.339746);
  assert.deepEqual(iso(0, 0, 1), [100, 40]);
});

test('quad writes rounded path data', () => {
  const { quad } = createIso({ scale: 10 });
  assert.equal(quad(0, 0, 2, 2, 0), 'M0 0L17.32 10L0 20L-17.32 10Z');
});

test('fit puts the extremes of the boxes on the padding', () => {
  const box = { x: 0, y: 0, z: 0, w: 10, d: 10, h: 10 };
  const { scale, origin, width, height } = fit([box], { width: 100, pad: 10 });
  const { iso } = createIso({ scale, origin });
  near(iso(0, 10, 0)[0], 10);
  near(iso(10, 0, 0)[0], 90);
  near(iso(0, 0, 10)[1], 10);
  assert.equal(width, 100);
  assert.equal(height, 113);
});

test('depthSort paints what is below and behind first', () => {
  const a = { name: 'a', x: 0, y: 0, z: 0, w: 1, d: 1, h: 1 };
  const onA = { name: 'onA', x: 0, y: 0, z: 1, w: 1, d: 1, h: 1 };
  const front = { name: 'front', x: 2, y: 0, z: 0, w: 1, d: 1, h: 1 };
  assert.deepEqual(
    depthSort([front, onA, a]).map((box) => box.name),
    ['a', 'onA', 'front'],
  );
});

test('extrude draws the walls that face the viewer, whichever way the outline winds', () => {
  const { extrude, face } = createIso();
  const square = [
    [0, 0],
    [2, 0],
    [2, 2],
    [0, 2],
  ];
  const right = face([
    [2, 0, 0],
    [2, 2, 0],
    [2, 2, 1],
    [2, 0, 1],
  ]);
  const left = face([
    [2, 2, 0],
    [0, 2, 0],
    [0, 2, 1],
    [2, 2, 1],
  ]);
  assert.equal(extrude(square, 0, 1).right, right);
  assert.equal(extrude(square, 0, 1).left, left);
  const corners = (path) => path.match(/-?[\d.]+ -?[\d.]+/g).sort();
  const reversed = extrude([...square].reverse(), 0, 1);
  assert.deepEqual(corners(reversed.right), corners(right));
  assert.deepEqual(corners(reversed.left), corners(left));
});

test('shift turns a world move into a screen translate', () => {
  const { shift } = createIso({ scale: 10 });
  assert.deepEqual(shift(0, 0, 1), { x: 0, y: -10 });
  assert.deepEqual(shift(0, 3, 0), { x: -25.98, y: 15 });
});

test('onPlane lays a group flat on the top face', () => {
  const { onPlane } = createIso();
  assert.equal(onPlane('top', [0, 0, 0]), 'matrix(0.866 0.5 -0.866 0.5 0 0)');
});

// ---- Regressions found by fuzzing the kernel. ----
import { cylinderBox, tubeBox } from '../scripts/isometric.js';
import { mix, painter, roles } from '../scripts/paint.js';

test('depthSort orders every overlapping pair in random scenes', () => {
  let seed = 7;
  const rand = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  const eps = 1e-6;
  const behind = (a, b) => a.x + a.w <= b.x + eps || a.y + a.d <= b.y + eps || a.z + a.h <= b.z + eps;
  const span = (b) => [[b.x - b.y - b.d, b.x + b.w - b.y], [b.x - b.z - b.h, b.x + b.w - b.z], [b.y - b.z - b.h, b.y + b.d - b.z]];
  const overlap = (a, b) => span(a).every(([lo, hi], k) => lo < span(b)[k][1] - eps && span(b)[k][0] < hi - eps);
  for (let scene = 0; scene < 300; scene++) {
    const boxes = [];
    for (let tries = 0; boxes.length < 12 && tries < 4000; tries++) {
      const b = { x: rand() * 100, y: rand() * 100, z: rand() * 60, w: 4 + rand() * 50, d: 4 + rand() * 50, h: 4 + rand() * 40 };
      if (boxes.every((c) => behind(b, c) || behind(c, b))) boxes.push(b);
    }
    let cyclic = false;
    const order = depthSort(boxes, undefined, { onCycle: () => (cyclic = true) });
    if (cyclic) continue; // No order can be right; the caller is told to split a box.
    for (let i = 0; i < order.length; i++)
      for (let j = i + 1; j < order.length; j++) {
        const [a, b] = [order[i], order[j]];
        if (overlap(a, b) && behind(b, a) && !behind(a, b)) assert.fail(`scene ${scene}: a box is painted over one in front of it`);
      }
  }
});

test('depthSort treats faces that touch at decimal sizes as apart', () => {
  const low = { name: 'low', x: 0, y: 0, z: 0, w: 0.1 + 0.2, d: 0.3, h: 0.3 };
  const high = { name: 'high', x: 0, y: 0, z: 0.3, w: 0.3, d: 0.3, h: 0.3 };
  assert.deepEqual(depthSort([high, low]).map((b) => b.name), ['low', 'high']);
});

test('extrude sides paint the inner wall of a U before the arm in front of it', () => {
  const { extrude } = createIso();
  const u = [[0, 0], [60, 0], [60, 60], [40, 60], [40, 20], [20, 20], [20, 60], [0, 60]];
  const { sides } = extrude(u, 0, 40);
  assert.equal(sides.length, 5);
  // The wall at x = 20, facing +x into the notch, sits behind the front face of the right arm.
  const inner = sides.findIndex((s) => s.d.startsWith('M0 20L-34.64 40'));
  const arm = sides.findIndex((s) => s.d.startsWith('M0 60L-17.32 50'));
  assert.ok(inner >= 0 && arm >= 0, 'both walls found');
  assert.ok(inner < arm, `inner wall painted at ${inner}, arm at ${arm}`);
});

test('tube draws a hull, a near cap and the roles for its axis', () => {
  const { tube } = createIso({ scale: 2 });
  const t = tube({ x: 0, y: 0, z: 10, radius: 5, length: 40, axis: 'y' });
  assert.match(t.body, /^M.*Z$/);
  assert.deepEqual(t.roles, { body: 'right', cap: 'left' });
  assert.deepEqual(tubeBox({ x: 0, y: 0, z: 10, radius: 5, length: 40, axis: 'y' }), { x: -5, y: 0, z: 5, w: 10, d: 40, h: 10 });
  assert.deepEqual(cylinderBox({ x: 5, y: 5, z: 0, radius: 5, h: 2 }), { x: 0, y: 0, z: 0, w: 10, d: 10, h: 2 });
});

test('fit reserves label margins and respects maxHeight', () => {
  const box = { x: 0, y: 0, z: 0, w: 10, d: 10, h: 40 };
  const plain = fit([box], { width: 200 });
  const framed = fit([box], { width: 200, margin: { top: 30 }, maxHeight: 150 });
  assert.equal(framed.height, 150);
  assert.ok(framed.scale < plain.scale);
  assert.ok(framed.origin[1] >= 30);
});

test('roles keep the top lightest on light and dark surfaces', () => {
  const lum = (hex) => parseInt(hex.slice(1, 3), 16) + parseInt(hex.slice(3, 5), 16) + parseInt(hex.slice(5, 7), 16);
  for (const tokens of [{}, { surface: '#111214', ink: '#f2f2f2', accent: '#5b8cff' }]) {
    const r = roles(tokens);
    assert.ok(lum(r.off.top) >= lum(r.off.left) && lum(r.off.left) >= lum(r.off.right), `${r.scheme} off`);
    if (r.scheme === 'dark') assert.ok(lum(r.on.top) > lum(r.on.right), 'dark on');
  }
  assert.equal(mix('#ffffff', '#000000', 0), '#ffffff');
  assert.equal(mix('#ffffff', '#000000', 1), '#000000');
});

test('flat paint writes hex only, and every id carries the scope', () => {
  const p = painter({ roles: roles(), mode: 'flat', scope: 'iso-a' });
  assert.equal(p.style(), '');
  assert.match(p.attrs('top', 'partial'), /^fill="#[0-9a-f]{6}" stroke="#[0-9a-f]{6}" stroke-dasharray/);
  assert.doesNotMatch(p.attrs('edges'), /class=/);
  assert.equal(p.url('bay-1'), 'url(#iso-a-bay-1)');
  assert.throws(() => painter({ roles: roles(), scope: 'bad scope' }));
});

test('curves are sampled from the screen size, and rounded slabs have no front crease', () => {
  const small = createIso({ scale: 1 });
  const large = createIso({ scale: 8 });
  const count = (d) => d.split('L').length;
  assert.ok(count(large.ring('z', [0, 0, 0], 20)) > count(small.ring('z', [0, 0, 0], 20)));
  const box = { x: 0, y: 0, z: 0, w: 40, d: 20, h: 10 };
  const uprights = (d) => d.split('M').length - 2; // the base line, then one M per upright
  assert.equal(uprights(small.slab(box).edges), 3);
  assert.equal(uprights(small.slab({ ...box, r: 4 }).edges), 2);
});

test('a rising part is clipped at the surface it rises from', () => {
  const { rising, iso } = createIso({ scale: 2 });
  const p = rising({ x: 0, y: 0, z: 10, w: 20, d: 20, h: 8 });
  const ys = p.silhouette.match(/-?[\d.]+ -?[\d.]+/g).map((pt) => Number(pt.split(' ')[1]));
  assert.ok(Math.max(...ys) <= iso(20, 20, 10)[1] + 2 * 0.8 + 1e-6, 'no bleed below the base');
});

test('faceText fits a line inside its panel', () => {
  const { faceText } = createIso();
  const { size } = faceText('left', [0, 40, 30], '1150 ppm', { w: 48, h: 18, inset: 3 });
  assert.ok(0.6 * size * 8 <= 48 - 6 + 1e-9 && size <= (18 - 6) * 0.9 + 1e-9);
});

test('the top of an extruded part paints after the walls it rests on, even when they touch', () => {
  const { extrude } = createIso();
  const e = extrude([[6, 50], [14, 50], [14, 94], [60, 94], [60, 106], [6, 106]], 2, 16);
  const order = depthSort(e.parts, (p) => p.box);
  assert.equal(order[order.length - 1].kind, 'top');
});

import { composer } from '../scripts/compose.js';

test('labels() picks sides so close labels do not collide', () => {
  const k = createIso();
  const paint = painter({ roles: roles(), mode: 'flat', scope: 'iso-t' });
  const c = composer({ k, paint });
  const out = c.labels([{ at: [212, 200], name: 'Cold aisle', value: 'perforated tiles' }, { at: [238, 120], name: 'Row A', value: '7 of 10 racks' }], { width: 680 });
  const anchors = [...out.matchAll(/text-anchor="(\w+)"/g)].map((m) => m[1]);
  assert.deepEqual(anchors, ['end', 'end', 'start', 'start']);
});

test('ghost parts have no fill and dashed edges', () => {
  const p = painter({ roles: roles(), mode: 'flat', scope: 'iso-g' });
  assert.equal(p.attrs('left', 'ghost'), 'fill="none"');
  assert.match(p.attrs('top', 'ghost-on'), /fill="none" stroke="#[0-9a-f]{6}" stroke-dasharray/);
});

test('frustum, panel, fan and near walls return paintable paths', () => {
  const k = createIso({ scale: 3 });
  const f = k.frustum({ x: 0, y: 0, z: 0, w: 12, d: 12, h: 6, r: 1, inset: 1.5 });
  for (const key of ['left', 'right', 'edges', 'top']) assert.match(f[key], /^M/);
  assert.match(k.panel('x', [10, 0, 0], 6, 3, 1), /Z$/);
  const fan = k.fan('z', [0, 0, 10], 10, { blades: 7 });
  assert.equal(fan.blades.split('M').length - 1, 7);
  const box = k.openBox({ x: 0, y: 0, z: 0, w: 40, d: 20, h: 8, wall: 2, floor: 2 });
  assert.match(box.near.band, /Z$/);
});
