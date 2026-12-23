// An air-cooled ASIC miner with its side cut away: three hashboards inside, fans at both ends,
// the power supply on top. Data: hashboards hashing, and the hashrate.
import { args, TOKENS, SIZE, createIso, depthSort, fit, painter, roles, composer } from './common.mjs';
const { scheme = 'light', scope = 'iso-asic', boards = '2', hashrate = '158' } = args();
const active = Number(boards);
const paint = painter({ roles: roles(TOKENS[scheme]), mode: 'flat', scope });
const W = 100, D = 50, H = 72, t = 1.2;
const chassis = { x: 0, y: 0, z: 0, w: W, d: D, h: H };
const psu = { x: 8, y: 6, z: H, w: 78, d: 38, h: 15, r: 1 };
const top = 52;
const frame = fit([chassis, psu], { width: SIZE, height: SIZE, pad: 24, margin: { top } });
const k = createIso({ scale: frame.scale, origin: frame.origin });
const c = composer({ k, paint });
const Y = D, X = W;
let body = '';
// Inside first: the far walls and floor seen through the cutaway, then the hashboards.
body += c.path('right', k.face([[t, t, H - t], [t, D, H - t], [t, D, t], [t, t, t]]));
body += c.path('left', k.face([[t, t, H - t], [X - t, t, H - t], [X - t, t, t], [t, t, t]]));
body += c.path('top', k.quad(t, t, W - 2 * t, D - t, t));
const items = [];
// Three hashboards stacked in the airflow, each a board with a row of chip heatsinks on it.
[0, 1, 2].forEach((i) => {
  const state = i < active ? 'on' : 'off';
  const z = 8 + i * 20;
  const board = { x: 5, y: 4, z, w: 90, d: 42, h: 1.6 };
  items.push(c.item(board, () => c.solid(k.slab(board), state) + c.path('light', k.panel('y', [88, 46, z + 0.2], 2, 1.2, 0), state)));
  for (let n = 0; n < 9; n++) {
    const sink = { x: 8 + n * 9.6, y: 7, z: z + 1.6, w: 7, d: 36, h: 11 };
    items.push(c.item(sink, () => c.solid(k.slab(sink), state) + c.path('etch', k.repeat(3, sink.x + 1.75, 1.75, (x) => k.seg(k.iso(x, 43, sink.z + 1), k.iso(x, 43, sink.z + 10))), state)));
  }
});
body += c.parts(items, depthSort);
// The chassis: a near wall with a cutaway window, the end with its fan and ports, the top.
const near = k.face([[0, Y, H], [X, Y, H], [X, Y, 0], [0, Y, 0]]);
const win = k.panel('y', [5, Y, 6], 90, 60, 3);
body += c.holed('left', near, [win]) + c.path('edges', win);
// The cut edge has depth: the sill and the jamb of the window show the wall's thickness.
body += c.path('etch', k.seg(k.iso(8, Y - t, 6), k.iso(92, Y - t, 6)) + k.seg(k.iso(95, Y - t, 9), k.iso(95, Y - t, 63)));
const end = k.face([[X, 0, H], [X, Y, H], [X, Y, 0], [X, 0, 0]]);
body += c.path('right', end);
const f = k.fan('x', [X, 25, 36], 21, { blades: 9, sweep: 0.75 });
body += c.path('face-right', f.rim) + c.path('right', f.opening) + c.path('top', f.blades) + c.path('top', f.hub) + c.path('etch', f.cap);
// A wire guard over the opening: two thin rings.
body += c.path('edges', k.ring('x', [X, 25, 36], 21.8)) + c.path('etch', k.ring('x', [X, 25, 36], 14));
body += [[4, 10], [46, 10], [4, 62], [46, 62]].map(([y, z]) => c.path('etch', k.ring('x', [X, y, z], 1.3))).join('');
body += c.path('edges', k.face([[0, 0, H], [X, 0, H], [X, Y, H], [0, Y, H]]).replace(/Z$/, '')) + c.path('edges', k.seg(k.iso(X, 0, 0), k.iso(X, 0, H)) + k.seg(k.iso(X, Y, 0), k.iso(X, Y, H)) + k.seg(k.iso(0, Y, 0), k.iso(X, Y, 0)) + k.seg(k.iso(X, 0, 0), k.iso(X, Y, 0)) + k.seg(k.iso(0, Y, 0), k.iso(0, Y, H)));
body += c.path('top', k.quad(0, 0, W, D, H));
// Power supply: louvres, inlet and switch on its end, a label plate, power leads into the chassis.
const P = psu.x + psu.w;
body += c.solid(k.slab(psu));
body += c.path('etch', k.repeat(9, psu.x + 8, 6.4, (x) => k.panel('y', [x, psu.y + psu.d, H + 3.5], 3.2, 8, 1.6)));
body += c.path('face-right', k.panel('x', [P, 12, H + 4], 9, 6.5, 0.8)) + c.path('etch', k.panel('x', [P, 13.8, H + 5.4], 5.4, 3.6, 0.4)) + c.path('face-right', k.panel('x', [P, 26, H + 6], 4, 3, 0.3));
body += c.path('etch', k.panel('z', [psu.x + 6, psu.y + 6, H + psu.h], 30, 14, 1)) + c.path('etch', k.repeat(3, psu.y + 9.5, 3, (y) => k.seg(k.iso(psu.x + 9, y, H + psu.h), k.iso(psu.x + 30, y, H + psu.h))));
body += c.path('etch', k.repeat(12, psu.x + 42, 3, (x) => k.seg(k.iso(x, psu.y + 4, H + psu.h), k.iso(x, psu.y + psu.d - 4, H + psu.h))));
// Control board end: Ethernet and status lights on the fan end, above the guard.
body += c.path('face-right', k.panel('x', [X, 40, 62], 6, 5, 0.4)) + c.path('light', k.panel('x', [X, 34, 66], 1.4, 1.4, 0), 'on') + c.path('light', k.panel('x', [X, 31.5, 66], 1.4, 1.4, 0), active ? 'on' : 'off');
body += c.labels(
  [
    { at: k.iso(46, 43, 59.6), name: 'Hashboards', value: `${active} of 3 hashing` },
    { at: k.iso(P, 16.5, H + 7.5), name: 'Hashrate', value: `${hashrate} TH/s` },
  ],
  { width: frame.width },
);
process.stdout.write(c.svg(frame, body));
