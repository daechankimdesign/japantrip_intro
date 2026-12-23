// A 10-inch homelab rack, 8U: patch panel, switch, a shelf of two mini PCs, a 4-bay NAS, a UPS.
// Data: switch ports with a link, NAS drives in use, UPS charge.
import { args, TOKENS, SIZE, createIso, depthSort, fit, cylinderBox, painter, roles, composer } from './common.mjs';
const { scheme = 'light', scope = 'iso-rack', ports = '6', drives = '3', charge = '82' } = args();
const paint = painter({ roles: roles(TOKENS[scheme]), mode: 'flat', scope });
const U = 8.9, W = 50, D = 44, P = 2.6;
const base = 6, H = base + 8 * U + 3;
const top = 52;
const frame = fit([{ x: 0, y: 0, z: -3, w: W, d: D, h: H + 3 }], { width: SIZE, height: SIZE, pad: 24, margin: { top } });
const k = createIso({ scale: frame.scale, origin: frame.origin });
const c = composer({ k, paint });
const Y = D - 1; // equipment fronts sit just behind the post faces
const zU = (u) => base + u * U; // bottom of rack unit u, counted from the bottom
const items = [];
const add = (box, draw) => items.push(c.item(box, draw));
// Frame: four posts with rack holes on the front pair, a base with casters, a top plate.
for (const [x, y] of [[0, 0], [W - P, 0], [0, D - P], [W - P, D - P]]) {
  const post = { x, y, z: 3, w: P, d: P, h: H - 3 };
  add(post, () => c.solid(k.slab(post)) + (y > 0 ? c.path('etch', k.repeat(24, base + 1.5, U / 3, (z) => k.panel('y', [x + 0.8, D, z], 1, 1, 0.3))) : ''));
}
const plinth = { x: 0, y: 0, z: 1.2, w: W, d: D, h: 1.8 };
add(plinth, () => c.solid(k.slab(plinth)));
for (const [x, y] of [[4, 4], [W - 4, 4], [4, D - 4], [W - 4, D - 4]]) {
  const wheel = { x, y, z: -1.2, radius: 1.6, h: 2.4 };
  add(cylinderBox(wheel), () => c.solid(k.cylinder(wheel)));
}
const cap = { x: 0, y: 0, z: H, w: W, d: D, h: 1.8 };
add(cap, () => c.solid(k.slab(cap)) + c.path('etch', k.repeat(6, 12, 4.4, (y) => k.panel('z', [12, y, H + 1.8], 26, 1.6, 0.8))));
const unit = (u, n, inset = 0) => ({ x: P + 0.3, y: 4 + inset, z: zU(u) + 0.25, w: W - 2 * P - 0.6, d: Y - 4 - inset, h: n * U - 0.5 });
const front = (b, u, v, w, h, kind = 'face-left', state = 'off', r = 0.3) => c.path(kind, k.panel('y', [b.x + u, b.y + b.d, b.z + v], w, h, r), state);
// UPS, 2U at the bottom: a display with the charge, buttons, vents.
const ups = unit(0, 2);
add(ups, () => {
  const T = ups.y + ups.d;
  return c.solid(k.slab(ups)) + front(ups, 3, 9, 13, 6) + c.faceLabel('y', [ups.x + 3, T, ups.z + 15], `${charge}%`, { w: 13, h: 6, inset: 1.2 }) +
    front(ups, 19, 11, 2.4, 2.4, 'face-left', 'off', 1.2) + front(ups, 23, 11, 2.4, 2.4, 'face-left', 'off', 1.2) +
    c.path('etch', k.repeat(10, ups.x + 27, 1.6, (x) => k.seg(k.iso(x, T, ups.z + 3), k.iso(x, T, ups.z + 14)))) +
    front(ups, 3, 3, 13, 3.4, 'etch') + c.path('light', k.panel('y', [ups.x + 19.4, T, ups.z + 4], 1.2, 1.2, 0), 'on');
});
// NAS, 2U: four drive bays with handles and lights.
const nas = unit(2, 2);
add(nas, () => {
  let s = c.solid(k.slab(nas));
  for (let i = 0; i < 4; i++) {
    const state = i < Number(drives) ? 'on' : 'off';
    s += front(nas, 2 + i * 9.4, 1.6, 8.4, 14.2, 'face-left', state, 0.4) + front(nas, 3.4 + i * 9.4, 3.2, 5.6, 1.4, 'etch', state, 0.6) +
      c.path('etch', k.repeat(4, nas.z + 6.5, 1.6, (z) => k.seg(k.iso(nas.x + 3.6 + i * 9.4, nas.y + nas.d, z), k.iso(nas.x + 8.6 + i * 9.4, nas.y + nas.d, z))), state) +
      c.path('light', k.panel('y', [nas.x + 8.8 + i * 9.4, nas.y + nas.d, nas.z + 13.4], 0.9, 0.9, 0), state);
  }
  return s;
});
// Shelf, 2U, with two mini PCs on it.
const shelf = { ...unit(4, 0.12), h: 1 };
add(shelf, () => c.solid(k.slab(shelf)) + c.path('etch', k.repeat(5, shelf.x + 6, 7.6, (x) => k.panel('z', [x, 10, shelf.z + 1], 3, 22, 1.5))));
[[P + 3, 'on'], [P + 23, 'off']].forEach(([x, state]) => {
  const pc = { x, y: 12, z: zU(4) + 1.3, w: 18, d: 26, h: 5.5, r: 2 };
  add(pc, () => {
    const T = pc.y + pc.d;
    return c.solid(k.slab(pc)) + c.path('face-left', k.panel('y', [x + 3, T, pc.z + 1.6], 3, 1.4, 0.3)) + c.path('face-left', k.panel('y', [x + 7, T, pc.z + 1.6], 3, 1.4, 0.3)) +
      c.path('light', k.panel('y', [x + 14, T, pc.z + 2], 1, 1, 0), state) + c.path('etch', k.ring('z', [x + 9, 25, pc.z + pc.h], 4.5)) + c.path('etch', k.panel('z', [x + 4, 16, pc.z + pc.h], 10, 1.4, 0.7));
  });
});
// Switch, 1U: eight RJ45 with link lights, two SFP cages.
const sw = unit(6, 1);
add(sw, () => {
  let s = c.solid(k.slab(sw));
  for (let i = 0; i < 8; i++) {
    const up = i < Number(ports);
    s += front(sw, 2.4 + i * 3.6, 1.6, 3, 2.8, 'face-left', up ? 'on' : 'off', 0.2) + c.path('light', k.panel('y', [sw.x + 2.9 + i * 3.6, sw.y + sw.d, sw.z + 5.2], 0.8, 0.6, 0), up ? 'on' : 'off');
  }
  return s + front(sw, 33, 2, 4, 2, 'face-left') + front(sw, 38, 2, 4, 2, 'face-left') + c.path('light', k.panel('y', [sw.x + 41.4, sw.y + sw.d, sw.z + 6.4], 0.8, 0.8, 0), 'on');
});
// Patch panel, 1U: twelve keystones, a label strip, short patch cables down to the switch.
const pp = unit(7, 1);
add(pp, () => c.solid(k.slab(pp)) + c.path('etch', k.repeat(12, pp.x + 2.4, 3.6, (x) => k.panel('y', [x, pp.y + pp.d, pp.z + 2.6], 2.6, 2.6, 0.3))) + front(pp, 2, 6.2, 41, 1.4, 'etch', 'off', 0.6));
body = c.parts(items, depthSort);
var body;
// Patch cables, drawn over the fronts they hang in front of.
for (let i = 0; i < Number(ports); i++) {
  const [a, b] = [k.iso(pp.x + 3.7 + i * 3.6, Y + 0.4, pp.z + 2.6), k.iso(sw.x + 3.9 + i * 3.6, Y + 0.4, sw.z + 4.4)];
  body += `<path ${paint.attrs('edges', 'on')} d="M${a[0].toFixed(1)} ${a[1].toFixed(1)}C${(a[0] - 6).toFixed(1)} ${(a[1] + 10).toFixed(1)} ${(b[0] - 6).toFixed(1)} ${(b[1] - 8).toFixed(1)} ${b[0].toFixed(1)} ${b[1].toFixed(1)}"/>`;
}
body += c.labels(
  [
    { at: k.iso(sw.x + 10, Y, sw.z + 8.4), name: 'Switch', value: `${ports} of 8 ports up` },
    { at: k.iso(nas.x + 24, Y, nas.z + 16.4), name: 'NAS', value: `${drives} of 4 drives` },
  ],
  { width: frame.width },
);
process.stdout.write(c.svg(frame, body));
