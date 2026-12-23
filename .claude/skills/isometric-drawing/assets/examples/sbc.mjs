// A single-board computer on standoffs: SoC under a fan heatsink, memory, NVMe, ports on two edges,
// a 40-pin header.
import { args, TOKENS, SIZE, createIso, depthSort, fit, cylinderBox, painter, roles, composer } from './common.mjs';
const { scheme = 'light', scope = 'iso-sbc' } = args();
const paint = painter({ roles: roles(TOKENS[scheme]), mode: 'flat', scope });
const Z = 5, T = 1.3, B = Z + T; // standoff height, board thickness, board top
const board = { x: 0, y: 0, z: Z, w: 72, d: 48, h: T, r: 2.5 };
const frame = fit([board, { x: 0, y: 0, z: 0, w: 72, d: 48.5, h: B + 13 }], { width: SIZE, height: SIZE, pad: 32 });
const k = createIso({ scale: frame.scale, origin: frame.origin });
const c = composer({ k, paint });
const items = [];
const add = (box, draw) => items.push(c.item(box, draw));
const block = (b, detail = () => '', state = 'off') => add(b, () => c.solid(b.inset ? k.frustum(b) : k.slab(b), state) + detail(b));
const onFront = (b, u, v, w, h, kind = 'face-left', r = 0.3) => c.path(kind, k.panel('y', [b.x + u, b.y + b.d, b.z + v], w, h, r));
const onEnd = (b, u, v, w, h, kind = 'face-right', r = 0.3) => c.path(kind, k.panel('x', [b.x + b.w, b.y + u, b.z + v], w, h, r));
// Standoffs and the board, with its mounting holes and a silkscreen outline.
for (const [x, y] of [[3.5, 3.5], [68.5, 3.5], [3.5, 44.5], [68.5, 44.5]]) {
  const s = { x, y, z: 0, radius: 1.8, h: Z };
  add(cylinderBox(s), () => c.solid(k.cylinder(s)));
}
add(board, () => c.solid(k.slab(board)) + [[3.5, 3.5], [68.5, 3.5], [3.5, 44.5], [68.5, 44.5]].map(([x, y]) => c.path('etch', k.ring('z', [x, y, B], 1.4)) + c.path('etch', k.ring('z', [x, y, B], 2.6))).join('') + c.path('etch', k.outline(20, 14, 26, 22, 1, B)));
// Front edge: Ethernet and two stacked USB-A, grouped at the left.
block({ x: 4, y: 33, z: B, w: 13, d: 15.5, h: 11 }, (b) => onFront(b, 2, 1.5, 9, 7.5) + onFront(b, 4.5, 6.6, 4, 1.4, 'etch') + c.path('light', k.panel('y', [5.5, 48.5, B + 9.6], 1.6, 0.8, 0), 'on') + c.path('light', k.panel('y', [14, 48.5, B + 9.6], 1.6, 0.8, 0)));
for (const x of [19, 32]) block({ x, y: 34, z: B, w: 11.5, d: 14.5, h: 13 }, (b) => onFront(b, 1.5, 1.5, 8.5, 3.6) + onFront(b, 1.5, 7.2, 8.5, 3.6) + onFront(b, 2.5, 2.6, 6.5, 1, 'etch') + onFront(b, 2.5, 8.3, 6.5, 1, 'etch'));
// Short edge: USB-C power and two micro HDMI.
for (const [y, w] of [[10, 7.5], [21, 6], [30, 6]]) block({ x: 64, y, z: B, w: 8.5, d: w + 1, h: 3.4 }, (b) => onEnd(b, 0.5, 0.8, w, 1.8, 'face-right', 0.9));
// SoC under a heatsink with a small fan, clear of the ports; memory; NVMe; camera and display connectors.
block({ x: 37, y: 10, z: B, w: 24, d: 21, h: 2.4, r: 1, inset: 0.6 }, (b) => c.path('etch', k.repeat(8, 39, 2.6, (x) => k.seg(k.iso(x, 11.5, b.z + b.h), k.iso(x, 29.5, b.z + b.h)))));
block({ x: 41, y: 12.5, z: B + 2.4, w: 16, d: 16, h: 3, r: 1.5 }, (b) => {
  const f = k.fan('z', [49, 20.5, b.z + b.h], 6.6, { blades: 9 });
  return c.path('right', f.opening) + c.path('edges', f.rim) + c.path('top', f.blades) + c.path('top', f.hub) + c.path('etch', f.cap);
});
block({ x: 23, y: 11, z: B, w: 10, d: 12, h: 1.1 }, (b) => c.path('etch', k.ring('z', [24.5, 12.5, b.z + b.h], 0.5)) + c.path('etch', k.repeat(9, 23.6, 1.1, (x) => k.seg(k.iso(x, 23, b.z), k.iso(x, 23.8, b.z)))));
block({ x: 8, y: 26, z: B, w: 4, d: 3, h: 2 });
block({ x: 12, y: 26.8, z: B + 0.7, w: 21, d: 1.4, h: 0.9 }, (b) => c.path('etch', k.ring('z', [31.5, 27.5, b.z + b.h], 0.5)), 'on');
block({ x: 6, y: 10, z: B, w: 3.2, d: 13, h: 1.6 }, (b) => c.path('etch', k.quad(6.8, 11, 1.6, 11, b.z + b.h)));
block({ x: 47, y: 38, z: B, w: 12, d: 3.2, h: 1.6 }, (b) => c.path('etch', k.quad(48, 38.8, 10, 1.6, b.z + b.h)));
// Status lights and a few passives.
add({ x: 62, y: 42, z: B, w: 1.6, d: 1, h: 0.6 }, () => c.solid(k.slab({ x: 62, y: 42, z: B, w: 1.6, d: 1, h: 0.6 }), 'on'));
add({ x: 64.5, y: 42, z: B, w: 1.6, d: 1, h: 0.6 }, () => c.solid(k.slab({ x: 64.5, y: 42, z: B, w: 1.6, d: 1, h: 0.6 })));
for (const [x, y] of [[14, 15], [16, 15], [14, 18], [36, 33], [39, 33], [42, 33], [18, 22], [62, 32]]) add({ x, y, z: B, w: 1.4, d: 0.8, h: 0.5 }, () => c.solid(k.slab({ x, y, z: B, w: 1.4, d: 0.8, h: 0.5 })));
// The 40-pin header along the back edge: a housing and two rows of pins.
const pitch = 1.27;
const header = { x: 9, y: 2.2, z: B, w: 20 * pitch * 2 + 0.8, d: 5.2, h: 2.4 };
add(header, () => c.solid(k.slab(header)) + c.path('etch', k.repeat(20, header.x + 0.8, pitch * 2, (x) => k.quad(x, 3.2, 0.9, 0.9, B + 2.4) + k.quad(x, 5.7, 0.9, 0.9, B + 2.4))));
let body = c.parts(items, depthSort);
process.stdout.write(c.svg(frame, body));
