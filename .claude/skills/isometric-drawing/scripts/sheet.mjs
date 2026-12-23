#!/usr/bin/env node
// Lays several drawings side by side on one contact sheet, each on its own surface colour, so
// every state can be checked in one look. Optionally renders the sheet to PNG.
//
// Usage:
//   node scripts/sheet.mjs sheet.svg "empty=empty.svg" "half=half.svg" "full=full.svg" [--columns 3] [--png sheet.png] [--zoom 2]
//
// Drawings are nested as they are, so give each one its own paint scope (ids must not collide).
// Flat-mode drawings render the same in every renderer; prefer them here.
// --png tries rsvg-convert, then a headless Chrome or Chromium, and says which it used.
import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';

const argv = process.argv.slice(2);
const flag = (name, fallback) => {
  const i = argv.indexOf(`--${name}`);
  if (i < 0) return fallback;
  const [value] = argv.splice(i, 2).slice(1);
  return value;
};
const columns = Number(flag('columns', 3));
const png = flag('png');
const zoom = Number(flag('zoom', 2));
const [out, ...entries] = argv;
if (!out || !entries.length) {
  console.error('usage: node scripts/sheet.mjs out.svg "caption=drawing.svg" ... [--columns 3] [--png out.png] [--zoom 2]');
  process.exit(1);
}

const gap = 24;
const caption = 22;
const cells = entries.map((entry) => {
  const [title, file] = entry.includes('=') ? entry.split(/=(.*)/s) : [entry, entry];
  const svg = readFileSync(file, 'utf8').replace(/<\?xml[^>]*>\s*/, '');
  const open = svg.match(/<svg\b[^>]*>/)[0];
  const attr = (name) => open.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1];
  const [, , vw, vh] = (attr('viewBox') ?? `0 0 ${attr('width')} ${attr('height')}`).split(/[\s,]+/).map(Number);
  return { title, svg, open, width: Number(attr('width') ?? vw), height: Number(attr('height') ?? vh), surface: attr('data-surface') ?? '#ffffff' };
});

const colWidth = Math.max(...cells.map((c) => c.width));
const rows = Math.ceil(cells.length / columns);
const rowHeights = Array.from({ length: rows }, (_, r) =>
  Math.max(...cells.slice(r * columns, r * columns + columns).map((c) => c.height)),
);
const width = gap + Math.min(columns, cells.length) * (colWidth + gap);
const height = gap + rowHeights.reduce((sum, h) => sum + h + caption + gap, 0);

let y = gap;
const parts = [];
rowHeights.forEach((rowHeight, r) => {
  cells.slice(r * columns, r * columns + columns).forEach((cell, c) => {
    const x = gap + c * (colWidth + gap);
    parts.push(`<text x="${x}" y="${y + 14}" font-family="system-ui, sans-serif" font-size="12" fill="#555">${cell.title} (${cell.width}×${cell.height})</text>`);
    parts.push(`<rect x="${x}" y="${y + caption}" width="${cell.width}" height="${cell.height}" fill="${cell.surface}" stroke="#d0d0d0" stroke-dasharray="3 3"/>`);
    const nested = cell.open.replace(/\s(x|y)="[^"]*"/g, '').replace('<svg', `<svg x="${x}" y="${y + caption}"`);
    parts.push(cell.svg.replace(cell.open, nested));
  });
  y += rowHeight + caption + gap;
});

writeFileSync(out, `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
<rect width="${width}" height="${height}" fill="#f4f4f4"/>
${parts.join('\n')}
</svg>
`);
console.log(`sheet: ${out} (${width}×${height}, ${cells.length} drawings)`);

if (png) {
  const attempts = [
    ['rsvg-convert', ['-z', String(zoom), out, '-o', png]],
    ...['google-chrome', 'chromium', 'chromium-browser', 'chrome'].map((bin) => [
      bin,
      ['--headless=new', '--hide-scrollbars', `--force-device-scale-factor=${zoom}`, `--window-size=${width},${height}`, `--screenshot=${resolve(png)}`, `file://${resolve(out)}`],
    ]),
  ];
  for (const [bin, binArgs] of attempts) {
    try {
      execFileSync(bin, binArgs, { stdio: 'ignore' });
      console.log(`png: ${png} via ${bin} at ${zoom}x`);
      process.exit(0);
    } catch {}
  }
  console.error('png: no renderer found (rsvg-convert or Chrome). Open the sheet SVG in a browser instead.');
  process.exit(2);
}
