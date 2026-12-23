#!/usr/bin/env node
// Checks an isometric SVG for the mistakes that do not show at a glance.
//
// Usage: node scripts/lint.mjs drawing.svg [more.svg ...] [--flat]
//
// --flat also requires no <style>, no var() and no color-mix(), for files headed to Figma or any
// other importer. Exits 1 when a check fails.
import { readFileSync } from 'node:fs';

const argv = process.argv.slice(2);
const flat = argv.includes('--flat');
let failed = false;

for (const file of argv.filter((arg) => !arg.startsWith('--'))) {
  const svg = readFileSync(file, 'utf8');
  const problems = [];
  const notes = [];
  const root = svg.match(/<svg\b[^>]*>/)?.[0] ?? '';

  if (!/\sviewBox="/.test(root)) problems.push('the root has no viewBox');
  // An attribute written twice makes the whole file invalid XML: most renderers refuse it.
  for (const [tag] of svg.matchAll(/<[a-zA-Z][^>]*>/g)) {
    const names = [...tag.matchAll(/\s([a-zA-Z:-]+)=/g)].map((m) => m[1]);
    const twice = names.find((n, i) => names.indexOf(n) !== i);
    if (twice) {
      problems.push(`attribute "${twice}" written twice in ${tag.slice(0, 60)}...`);
      break;
    }
  }
  const css = [...svg.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1]).join('\n');

  // Ids: unique, and all under one prefix so two drawings on a page cannot collide.
  const ids = [...svg.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  const dupes = ids.filter((id, i) => ids.indexOf(id) !== i);
  if (dupes.length) problems.push(`duplicate ids: ${[...new Set(dupes)].join(', ')}`);
  const prefixes = new Set(ids.map((id) => id.split('-').slice(0, -1).join('-') || id));
  const scope = root.match(/\sclass="([^"\s]+)/)?.[1];
  const unscoped = scope ? ids.filter((id) => !id.startsWith(scope + '-')) : ids;
  if (ids.length && unscoped.length) problems.push(`ids not prefixed with the drawing's scope (${scope ?? 'no root class'}): ${unscoped.slice(0, 5).join(', ')}`);
  for (const [, ref] of svg.matchAll(/url\(#([^)]+)\)/g)) if (!ids.includes(ref)) problems.push(`url(#${ref}) points to no id`);

  // One stroke width on screen: no scaled groups unless strokes opt out of scaling.
  // Halos paint the surface colour, so they open gaps rather than draw lines: leave them out.
  const surface = root.match(/\sdata-surface="([^"]+)"/)?.[1];
  const stroked = [...svg.matchAll(/<[a-z]+\b[^>]*stroke-width="([\d.]+)"[^>]*>/g)].filter(
    (m) => !(surface && m[0].includes(`stroke="${surface}"`)) && !m[0].includes('class="halo'),
  );
  const widths = new Set([...stroked.map((m) => m[1]), ...[...css.matchAll(/stroke-width:\s*([\d.]+)/g)].map((m) => m[1])]);
  if (widths.size > 1) problems.push(`more than one stroke width: ${[...widths].join(', ')}`);
  const scaled = [...svg.matchAll(/transform="([^"]*(?:scale|matrix)\([^"]*)"/g)].map((m) => m[1]);
  if (scaled.length && !svg.includes('non-scaling-stroke')) {
    notes.push(`${scaled.length} scaled or matrix transform(s); fine for text laid on a face with onPlane(), wrong for strokes`);
  }

  // Selectors that would leak into the host page.
  const selectors = css.replace(/\{[^}]*\}/g, '\n').split(/[\n,]/).map((s) => s.trim()).filter(Boolean);
  const leaking = selectors.filter((s) => !(scope && s.startsWith('.' + scope)));
  if (leaking.length) problems.push(`CSS selectors not under .${scope ?? '<scope>'}: ${leaking.slice(0, 5).join(', ')}`);

  // Colours must survive renderers without modern CSS.
  // Clip paths and other defs are never painted, so they need no fill.
  const drawn = svg.replace(/<(defs|clipPath|mask)\b[\s\S]*?<\/\1>/g, '');
  const painted = [...drawn.matchAll(/<(path|circle|rect|line|polygon|ellipse|text)\b[^>]*>/g)].map((m) => m[0]);
  const bare = painted.filter((tag) => !/\sfill="/.test(tag));
  if (bare.length) problems.push(`${bare.length} element(s) with no fill attribute; they paint black outside a browser`);
  if (flat) {
    if (css) problems.push('flat file has a <style> block');
    if (/var\(|color-mix\(/.test(svg)) problems.push('flat file uses var() or color-mix()');
  } else if (/color-mix\(/.test(svg)) {
    notes.push('uses color-mix(); fine in browsers, ignored elsewhere (the hex attributes take over)');
  }

  // Labels that run past the frame, estimated at 0.6 em per character.
  const [, , vbW, vbH] = (root.match(/\sviewBox="([^"]+)"/)?.[1] ?? '0 0 0 0').split(/[\s,]+/).map(Number);
  const baseSize = Number(root.match(/\sfont-size="([\d.]+)"/)?.[1] ?? 11);
  for (const [tag, body] of svg.matchAll(/<text\b([^>]*)>([^<]*)<\/text>/g).map((m) => [m[1], m[2]])) {
    if (/transform=/.test(tag)) continue;
    const num = (name) => Number(tag.match(new RegExp(`\\s${name}="(-?[\\d.]+)"`))?.[1]);
    const size = num('font-size') || baseSize;
    const width = 0.6 * size * body.length;
    const anchor = tag.match(/text-anchor="(\w+)"/)?.[1] ?? 'start';
    const x0 = anchor === 'end' ? num('x') - width : anchor === 'middle' ? num('x') - width / 2 : num('x');
    if (x0 < 0 || x0 + width > vbW || num('y') - size < 0 || num('y') > vbH) {
      problems.push(`label "${body}" likely runs past the frame; widen the margin or set it on the other side of its leader`);
    }
  }

  // Labels that collide with each other.
  const boxes = [];
  for (const [tag, body] of svg.matchAll(/<text\b([^>]*)>([^<]*)<\/text>/g).map((m) => [m[1], m[2]])) {
    if (/transform=/.test(tag)) continue;
    const num = (name) => Number(tag.match(new RegExp(`\\s${name}="(-?[\\d.]+)"`))?.[1]);
    const size = num('font-size') || baseSize;
    const width = 0.6 * size * body.length;
    const anchor = tag.match(/text-anchor="(\w+)"/)?.[1] ?? 'start';
    const x0 = anchor === 'end' ? num('x') - width : anchor === 'middle' ? num('x') - width / 2 : num('x');
    const box = { body, x0, x1: x0 + width, y0: num('y') - size, y1: num('y') };
    const hit = boxes.find((b) => box.x0 < b.x1 && b.x0 < box.x1 && box.y0 < b.y1 && b.y0 < box.y1);
    if (hit) problems.push(`labels "${hit.body}" and "${body}" overlap`);
    boxes.push(box);
  }

  const labels = [...svg.matchAll(/<text\b/g)].length;
  console.log(`${problems.length ? 'FAIL' : 'ok  '} ${file}: ${painted.length} elements, ${ids.length} ids, ${labels} labels`);
  for (const p of problems) console.log(`  - ${p}`);
  for (const n of notes) console.log(`  · ${n}`);
  if (problems.length) failed = true;
}
process.exit(failed ? 1 : 0);
