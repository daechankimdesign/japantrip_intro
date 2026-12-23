// A 75% mechanical keyboard with a knob. Three keycaps are pulled off and float above their
// switches, showing the stems. Data: keycaps removed.
import { args, TOKENS, SIZE, createIso, depthSort, fit, cylinderBox, painter, roles, composer } from './common.mjs';
const { scheme = 'light', scope = 'iso-kb75', pulled = 'W,A,D' } = args();
const off = new Set(pulled.split(',').filter(Boolean));
const paint = painter({ roles: roles(TOKENS[scheme]), mode: 'flat', scope });
const u = 12, wall = 5, plate = 6;
const rows = [
  [['Esc', 1], ['', 0.25], ...[0, 1, 2].flatMap((g) => [...Array.from({ length: 4 }, (_, i) => [`F${g * 4 + i + 1}`, 1]), ['', 0.25]]), ['Del', 1], ['knob', 1]],
  [['`', 1], ...'1234567890-='.split('').map((l) => [l, 1]), ['Bksp', 2], ['PgUp', 1]],
  [['Tab', 1.5], ...'QWERTYUIOP[]'.split('').map((l) => [l, 1]), ['\\\\', 1.5], ['PgDn', 1]],
  [['Caps', 1.75], ..."ASDFGHJKL;'".split('').map((l) => [l, 1]), ['Enter', 2.25], ['Home', 1]],
  [['Shift', 2.25], ...'ZXCVBNM,./'.split('').map((l) => [l, 1]), ['RShift', 1.75], ['Up', 1], ['End', 1]],
  [['Ctrl', 1.25], ['Win', 1.25], ['Alt', 1.25], ['Space', 6.25], ['RAlt', 1], ['Fn', 1], ['RCtrl', 1], ['Left', 1], ['Down', 1], ['Right', 1]],
];
const caseBox = { x: 0, y: 0, z: 0, w: 16 * u + 2 * wall, d: 6 * u + 2 * wall, h: 11 };
const keys = rows.flatMap((row, r) => {
  let at = 0;
  return row.map(([legend, wu]) => {
    const key = { legend, r, x: wall + at * u + 0.9, y: wall + r * u + 0.9, w: wu * u - 1.8, d: u - 1.8 };
    at += wu;
    return key;
  });
});
const sculpt = [1.8, 1.6, 1.0, 0.4, 0, 0];
const lift = 46;
const frame = fit([caseBox, { x: 0, y: 0, z: 0, w: caseBox.w, d: caseBox.d, h: plate + 3.6 + 7 + lift }], { width: SIZE, height: SIZE, pad: 24 });
const k = createIso({ scale: frame.scale, origin: frame.origin });
const c = composer({ k, paint });
const box = k.openBox({ ...caseBox, wall, floor: plate });
let body = '';
body += [14, caseBox.w - 24].map((x) => c.solid(k.slab({ x, y: caseBox.d - 11, z: -2, w: 10, d: 8, h: 2, r: 1 }))).join('');
body += c.solid(box.outer) + c.path('right', box.innerRight) + c.path('left', box.innerLeft) + c.path('right', box.floor) + c.path('edges', box.innerEdges) + c.path('edges', box.rim);
const items = [];
const guides = [];
for (const key of keys) {
  if (!key.legend) continue; // a gap between key groups
  if (key.legend === 'knob') {
    const knob = { x: key.x + key.w / 2, y: key.y + key.d / 2, z: plate, radius: 4.8, h: 12 };
    items.push(c.item(cylinderBox(knob), () => {
      const T = knob.z + knob.h;
      // Knurling around the knob and a pointer on its top.
      const knurl = Array.from({ length: 14 }, (_, n) => {
        const a = Math.PI * 0.05 + (n / 13) * Math.PI * 0.9;
        const [x, y] = [knob.x + knob.radius * Math.cos(a), knob.y + knob.radius * Math.sin(a)];
        return k.seg(k.iso(x, y, knob.z + 2.5), k.iso(x, y, T - 1));
      }).join('');
      return c.solid(k.cylinder(knob)) + c.path('etch', knurl) + c.path('etch', k.ring('z', [knob.x, knob.y, T], 3.4)) + c.path('edges', k.seg(k.iso(knob.x, knob.y - 0.5, T), k.iso(knob.x, knob.y - 3, T)));
    }));
    continue;
  }
  const pulledOff = off.has(key.legend);
  const sw = { x: key.x + (key.w - (u - 1.8)) / 2 + 1.6, y: key.y + 1.6, z: plate, w: u - 1.8 - 3.2, d: key.d - 3.2, h: 3.6 };
  items.push(c.item(sw, () => {
    let s = c.solid(k.slab(sw));
    if (pulledOff) {
      // The stem: a cross on top of the housing, in the accent.
      const [cx, cy, T] = [sw.x + sw.w / 2, sw.y + sw.d / 2, sw.z + sw.h];
      s += c.solid(k.extrude([[cx - 2, cy - 0.6], [cx - 0.6, cy - 0.6], [cx - 0.6, cy - 2], [cx + 0.6, cy - 2], [cx + 0.6, cy - 0.6], [cx + 2, cy - 0.6], [cx + 2, cy + 0.6], [cx + 0.6, cy + 0.6], [cx + 0.6, cy + 2], [cx - 0.6, cy + 2], [cx - 0.6, cy + 0.6], [cx - 2, cy + 0.6]], T, 1.4), 'on');
      s += c.path('etch', k.quad(sw.x + 1, sw.y + 1, 1.6, 1, T));
    }
    return s;
  }));
  const z = plate + 3.6 + 1.2 + (pulledOff ? lift : 0);
  const cap = { x: key.x, y: key.y, z, w: key.w, d: key.d, h: 6.4 + sculpt[key.r], r: 1, inset: 1.5 };
  if (pulledOff) guides.push([key.x + key.w / 2, key.y + key.d / 2, plate + 5, z]);
  items.push(c.item(cap, () => {
    const state = pulledOff ? 'on' : 'off';
    const T = cap.z + cap.h;
    let s = c.solid(k.frustum(cap), state) + c.path('etch', k.outline(cap.x + 2.6, cap.y + 2.6, cap.w - 5.2, cap.d - 5.2, 1.6, T), state);
    if (key.legend === 'F' || key.legend === 'J') s += c.path('edges', k.seg(k.iso(cap.x + 3.5, cap.y + cap.d - 3, T), k.iso(cap.x + cap.w - 3.5, cap.y + cap.d - 3, T)), state);
    return s;
  }));
}
// Pulled caps float high; sort the floating ones after everything on the board.
body += c.parts(items.filter((it) => it.box.z < lift), depthSort);
body += c.solid(box.near, 'off', { top: false }) + c.path('top', box.near.band) + c.path('edges', box.near.edges);
const Y = caseBox.d;
body += c.path('etch', k.panel('y', [14, Y, 4.2], 22, 2.6, 1.3)) + c.path('etch', k.seg(k.iso(1, Y, 2.5), k.iso(caseBox.w - 0.5, Y, 2.5)) + k.seg(k.iso(caseBox.w, 1, 2.5), k.iso(caseBox.w, caseBox.d - 0.5, 2.5)));
body += guides.map(([x, y, z0, z1]) => `<path ${paint.attrs('etch')} stroke-dasharray="2 2" d="${k.seg(k.iso(x, y, z0), k.iso(x, y, z1))}"/>`).join('');
body += c.parts(items.filter((it) => it.box.z >= lift), depthSort);
const first = keys.find((key) => off.has(key.legend));
process.stdout.write(c.svg(frame, body));
