import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { test } from 'node:test';
import { createServer } from 'vite';

const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
const geo = await vite.ssrLoadModule('/src/geo.ts');
test.after(() => vite.close());

test('the stage is exactly the design at 390 x 844', () => {
  const f = geo.fit(390, 844, 47);
  assert.deepEqual([f.k, f.w, f.h, f.lift, f.m, f.x, f.y, f.yOpen, f.bookTop, f.hintTop], [1, 390, 844, 0, 1, 0, 0, 0, 150, 676]);
});

test('on every phone shape the stage fits, the art covers it, and the passport hint stays on it', () => {
  for (let w = 320; w <= 1440; w += 7) for (let h = 480; h <= 1100; h += 11) for (const notch of [0, 20, 47, 59]) {
    const f = geo.fit(w, h, notch), at = `${w}x${h} notch ${notch}`, e = 0.01;
    assert.ok(f.w * f.k <= w + e && f.h * f.k <= h + e, `${at}: stage is bigger than the screen`);
    assert.ok(f.x <= e && f.x + 390 * f.m >= f.w - e, `${at}: a gap at the side of the map`);
    assert.ok(f.y <= e && f.y + 844 * f.m >= f.h - e, `${at}: a gap above or below the map`);
    assert.ok(f.hintTop + 64 <= f.h, `${at}: the hint is cut off`);
  }
});

test('photo tiles never overlap or leave the map, however close the places are', () => {
  const box = [8, 180, 382, 570], w = 95, h = 81;
  const crowd = [[250, 330], [252, 334], [248, 325], [240, 340], [262, 350], [255, 300], [249, 331], [245, 345]];
  const corner = Array.from({ length: 8 }, (_, i) => [18 + i, 560 - i]), same = Array.from({ length: 8 }, () => [195, 400]);
  for (const points of [crowd, corner, same, crowd.slice(0, 3)]) {
    const at = geo.spread(points, [w, h], box);
    at.forEach(([x, y], i) => {
      assert.ok(x >= box[0] + w / 2 - 0.1 && x <= box[2] - w / 2 + 0.1 && y >= box[1] + h / 2 - 0.1 && y <= box[3] - h / 2 + 0.1, `tile ${i} is off the map`);
      at.slice(i + 1).forEach(([a, b], j) => assert.ok(Math.abs(a - x) > w - 4 || Math.abs(b - y) > h - 4, `tiles ${i} and ${i + 1 + j} overlap`));
    });
  }
});

test('real coordinates land on the right spot of the drawn maps', () => {
  const near = (a, b, d) => assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) < d, `${a} is not near ${b}`);
  near(geo.project('tokyo', 37, -42, [35.71006, 139.8107]), [254.82, 254.32], 3); // Skytree
  near(geo.project('tokyo', 37, -42, [35.65858, 139.74543]), [233.93, 464.9], 3); // Tokyo Tower
  near(geo.project('tokyo', 37, -42, [35.6595, 139.70045]), [119.66, 532.76], 3); // Shibuya Crossing
  near(geo.project('yokohama', 205, 38, [35.45545, 139.6367]), [251.85, 313.16], 12); // Cosmo Clock
});

const blank = JSON.parse(readFileSync('trip.example.json', 'utf8'));
const filled = JSON.parse(JSON.stringify(blank).replace(/\[[^\]",]+\]/g, 'Filled'));
function seal(trip, ...args) {
  const dir = mkdtempSync(join(tmpdir(), 'seal-'));
  mkdirSync(join(dir, 'scripts'));
  cpSync('scripts/seal.mjs', join(dir, 'scripts/seal.mjs'));
  cpSync('trip.example.json', join(dir, 'trip.example.json'));
  writeFileSync(join(dir, 'package.json'), '{"type":"module"}');
  symlinkSync(resolve('node_modules'), join(dir, 'node_modules'));
  writeFileSync(join(dir, 'trip.json'), JSON.stringify(trip));
  const run = () => execFileSync('node', ['scripts/seal.mjs', ...args], { cwd: dir, encoding: 'utf8', stdio: 'pipe' });
  return { dir, run };
}

test('sealed details open with the key and only with the key, and sealing twice keeps the printed QR code valid', async () => {
  const { dir, run } = seal({ ...filled, passenger: '지우 Kim', tokyo: { ...filled.tokyo, places: [{ name: 'Museum', photos: [{ file: 'museum.webp' }] }] } }, 'https://example.com/trip/');
  mkdirSync(join(dir, 'photos'));
  writeFileSync(join(dir, 'photos/museum.webp'), 'picture of the museum');
  const link = () => run().match(/https:\S+/)[0];
  const first = link(), again = link();
  assert.equal(first, again);
  const box = Buffer.from(readFileSync(join(dir, 'trip.sealed'), 'utf8'), 'base64');
  assert.ok(!box.toString('latin1').includes('Filled'));
  const open = async (raw) => {
    const key = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']);
    return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: box.subarray(0, 12) }, key, box.subarray(12))));
  };
  assert.equal((await open(Buffer.from(new URL(first).hash.slice(1), 'base64url'))).passenger, '지우 Kim');
  await assert.rejects(open(Buffer.alloc(16)));
  assert.deepEqual(readdirSync(join(dir, 'sealed')), ['0.bin']);
  assert.ok(!readFileSync(join(dir, 'sealed/0.bin'), 'latin1').includes('museum'));
});

test('a trip that is not finished cannot be sealed by accident', () => {
  assert.throws(() => seal(blank, 'https://example.com/').run(), /passenger is still \[HER NAME\]/);
  assert.throws(() => seal({ ...filled, home: undefined }, 'https://example.com/').run(), /missing:\s+home/);
  assert.throws(() => seal(filled, 'http://example.com/').run(), /https/);
  assert.throws(() => seal({ ...filled, tokyo: { ...filled.tokyo, places: [{ name: 'Museum', photos: [{ file: 'gone.webp' }] }] } }, 'https://example.com/').run(), /gone\.webp/);
  const { skytree, ...landmarks } = filled.tokyo.landmarks; // fewer landmarks, and any number of places, is fine
  seal({ ...filled, tokyo: { ...filled.tokyo, landmarks, food: [] } }, 'https://example.com/').run();
});
