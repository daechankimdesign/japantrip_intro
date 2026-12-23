// An open storage enclosure with drive bays driven by data, a conduit, and a database beside it.
//
// Usage:
//   node assets/example.mjs [--in-use 5] [--reserved 2] [--mode web|flat] [--scope iso-demo]
//                           [--surface #ffffff] [--ink #171717] [--accent #171717] [--width 560]
//
// --mode web writes hex colours plus a scoped <style> a browser page can restyle.
// --mode flat writes hex colours only, for Figma, Inkscape and other SVG importers.
import { createIso, cylinderBox, depthSort, fit, tubeBox } from '../scripts/isometric.js';
import { painter, roles } from '../scripts/paint.js';

const args = Object.fromEntries(
  process.argv.slice(2).reduce((pairs, arg, i, all) => (arg.startsWith('--') ? [...pairs, [arg.slice(2), all[i + 1]]] : pairs), []),
);
const inUse = Number(args['in-use'] ?? 5);
const reserved = Number(args.reserved ?? 2);
const paint = painter({
  roles: roles({ surface: args.surface ?? '#ffffff', ink: args.ink ?? '#171717', accent: args.accent }),
  mode: args.mode ?? 'web',
  scope: args.scope ?? 'iso-demo',
});
const a = paint.attrs;

// 1. Parts, blocked out in world units.
const enclosure = { x: 0, y: 0, z: 0, w: 150, d: 100, h: 22 };
const disks = [0, 1, 2].map((k) => ({ x: 200, y: 20, z: k * 13, radius: 18, h: 10 }));
const conduit = { x: 150, y: 20, z: 8, radius: 4, length: 32, axis: 'x' };

// 2. Frame from the geometry, with a row reserved above it for two lines of labels.
const labelRow = 40;
const frame = fit([enclosure, ...disks.map(cylinderBox), tubeBox(conduit)], {
  width: Number(args.width ?? 560),
  pad: 16,
  margin: { top: labelRow },
});
const k = createIso({ scale: frame.scale, origin: frame.origin });
const box = k.openBox({ ...enclosure, wall: 4, floor: 4 });

// 3. One bay per drive. "One raised bay is one drive in use": a count maps to a count of parts,
// filled in reading order. A second state is a position and a line style, not a new colour.
const drives = depthSort(
  Array.from({ length: 8 }, (_, i) => ({
    i,
    state: i < inUse ? 'on' : i < inUse + reserved ? 'partial' : 'off',
    x: 10 + (i % 4) * 33,
    y: 10 + Math.floor(i / 4) * 44,
    z: box.inside.z,
    w: 28,
    d: 38,
    h: 14,
  })),
);
const sunk = { on: 0, partial: 0.5, off: 1 };

const solid = ({ left, right, edges, top }, state = 'off') =>
  `<path ${a('left', state)} d="${left}"/><path ${a('right', state)} d="${right}"/>` +
  `<path ${a('edges', state)} d="${edges}"/><path ${a('top', state)} d="${top}"/>`;

const drive = ({ i, state, ...bay }) => {
  const p = k.rising(bay);
  const sides = sunk[state] < 1 ? solid(p, state) : `<path ${a('top', state)} d="${p.top}"/>`;
  return `
  <g clip-path="${paint.url(`bay-${i}`)}">
    <g transform="translate(0 ${p.drop * sunk[state]})">${sides}
      <path ${a('etch')} d="${k.quad(bay.x + 4, bay.y + 4, bay.w - 8, 6, bay.z + bay.h)}"/>
    </g>
  </g>
  <path ${a('edges', state)} d="${p.base}"/>`;
};

// 4. Detail lives on faces: vents, a panel and a light on the front, two panels on the side.
const { d: D, w: W } = enclosure;
const onFront = (x0, x1, z0, z1) => k.face([[x0, D, z1], [x1, D, z1], [x1, D, z0], [x0, D, z0]]);
const onSide = (y0, y1, z0, z1) => k.face([[W, y0, z1], [W, y1, z1], [W, y1, z0], [W, y0, z0]]);
const vents = Array.from({ length: 14 }, (_, n) => 70 + n * 5)
  .map((x) => k.seg(k.iso(x, D, 7), k.iso(x, D, 16)))
  .join('');
const etch = vents + onFront(22, 48, 8, 15) + onSide(12, 42, 7, 16) + onSide(52, 82, 7, 16);

// 5. Labels sit in the reserved row, each joined to its part by a straight leader. A halo of
// surface colour runs under each leader, so it opens a clean gap where it crosses the drawing.
const label = ([x, y], side, name, value) => {
  const tx = side === 'end' ? x - 8 : x + 8;
  return `
  <line ${a('halo')} x1="${x}" y1="${y - 4}" x2="${x}" y2="${labelRow + 10}"/>
  <line ${a('leader')} x1="${x}" y1="${y}" x2="${x}" y2="${labelRow + 10}"/>
  <circle ${a('anchor')} cx="${x}" cy="${y}" r="2.5"/>
  <text ${a('name')} x="${tx}" y="${16 + 14}" text-anchor="${side}">${name}</text>
  <text ${a('value')} x="${tx}" y="${16 + 29}" text-anchor="${side}">${value}</text>`;
};
const frontDrive = drives.find((bay) => bay.i === 4);
const driveTop = frontDrive.z + frontDrive.h * (1 - sunk[frontDrive.state]);
const tube = k.tube(conduit);

process.stdout.write(`<svg xmlns="http://www.w3.org/2000/svg" ${paint.root()} viewBox="0 0 ${frame.width} ${frame.height}" width="${frame.width}" height="${frame.height}">
${paint.style()}
<defs>
  <clipPath id="${paint.id('cavity')}"><path d="${box.rim}"/></clipPath>
  ${drives.map(({ i, state, ...bay }) => `<clipPath id="${paint.id(`bay-${i}`)}"><path d="${k.rising(bay).silhouette}"/></clipPath>`).join('\n  ')}
</defs>
${solid(box.outer)}
<path ${a('etch')} d="${etch}"/>
<path ${a('light', inUse ? 'on' : 'off')} d="${onFront(10, 14, 10, 14)}"/>
<g clip-path="${paint.url('cavity')}">
  <path ${a('right')} d="${box.innerRight}"/>
  <path ${a('left')} d="${box.innerLeft}"/>
  <path ${a('left')} d="${box.floor}"/>
  <path ${a('edges')} d="${box.innerEdges}"/>
  ${drives.map(drive).join('')}
</g>
<path ${a('edges')} d="${box.rim}"/>
<path ${a(tube.roles.body)} d="${tube.body}"/><path ${a('edges')} d="${tube.edges}"/><path ${a('face-' + tube.roles.cap)} d="${tube.cap}"/>
${disks.map((disk) => solid(k.cylinder(disk))).join('')}
<path ${a('etch')} d="${k.ring('z', [200, 20, 36], 11)}"/>
${label(k.iso(frontDrive.x + 14, frontDrive.y + 19, driveTop), 'start', 'Drives', `${inUse} in use, ${reserved} reserved`)}
${label(k.iso(200, 20, 36), 'end', 'Database', '3 volumes')}
</svg>
`);
