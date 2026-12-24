import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { test } from 'node:test';
import { build, createServer } from 'vite';

const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
const geo = await vite.ssrLoadModule('/src/geo.ts'), away = await vite.ssrLoadModule('/src/far.ts');
test.after(() => vite.close());

test('the stage is exactly the design at 390 x 844', () => {
  const f = geo.fit(390, 844, 47);
  assert.deepEqual([f.k, f.w, f.h, f.lift, f.m, f.x, f.y, f.bookTop, f.hintTop], [1, 390, 844, 0, 1, 0, 0, 150, 676]);
});

test('after the landing the two cities stand just over the passport, without a gap of sea, and the picture still covers the screen', () => {
  const [x, y, z] = geo.OVER_JAPAN.match(/-?[\d.]+/g).map(Number), { EAST } = geo;
  for (let w = 320; w <= 1440; w += 7) for (let h = 480; h <= 1100; h += 11) for (const notch of [0, 20, 47, 59]) {
    const f = geo.fit(w, h, notch), at = `${w}x${h} notch ${notch}`, by = geo.settle(f), place = (v) => f.y + (v + by) * f.m;
    assert.ok(Math.abs(f.x + (347 * z + x) * f.m - f.w / 2) < 60 * f.m, `${at}: Tokyo is off to the side`);
    assert.ok(place(381) > 100 - f.lift && place(503) < f.h - 270, `${at}: the cities are under the title or the passport`);
    const gap = f.h - 289 - place(496);
    assert.ok(gap > 14 && gap < 34, `${at}: ${gap} px of sea between the cities and the passport`);
    const landed = f.y + (geo.land(f) + 496) * f.m;
    assert.ok(landed > f.h * 0.65 && landed < f.h * 0.8, `${at}: the plane lands ${landed} px down, over too much sea`);
    for (const dy of [geo.land(f), by]) {
      assert.ok(f.x + ((EAST.left + EAST.width) * z + x) * f.m >= f.w, `${at}: the picture ends at the right`);
      assert.ok(f.y + (EAST.top * z + y + dy) * f.m <= 0 && f.y + (844 * z + y + dy) * f.m >= f.h, `${at}: the picture ends above or below`);
    }
  }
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

test('on every phone shape the map can be dragged both ways, and even the bounce never shows its edge', () => {
  for (const focus of [[187, 532], [233, 529]]) for (let w = 320; w <= 1440; w += 35) for (let h = 480; h <= 1100; h += 31) {
    const f = geo.fit(w, h, 47), r = geo.rest(f, focus), at = `${w}x${h}`, from = [-f.x / f.m, -f.y / f.m], size = [390 * geo.REST, 844 * geo.REST];
    for (const i of [0, 1]) {
      const to = from[i] + [f.w, f.h][i] / f.m, base = [r.x, r.y][i];
      assert.ok(r.min[i] < -7 && r.max[i] > 7, `${at}: no room to drag`);
      assert.ok(base + r.max[i] + geo.GIVE <= from[i] + 1e-6 && base + r.min[i] - geo.GIVE + size[i] >= to - 1e-6, `${at}: the edge of the map shows`);
    }
  }
});

test('photo tiles never overlap or leave the map, however close the places are', () => {
  const box = [8, 180, 382, 570], w = 97, h = 91;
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

test('a trip that has not been sealed cannot be built for publishing', async () => {
  const root = mkdtempSync(join(tmpdir(), 'build-')), app = { root, configFile: resolve('vite.config.ts'), logLevel: 'silent' };
  writeFileSync(join(root, 'index.html'), '<p>Ticket</p>');
  await assert.rejects(build(app), /no trip\.sealed/);
  await build({ ...app, mode: 'preview' }); // the private preview needs no seal
  writeFileSync(join(root, 'trip.sealed'), 'sealed');
  await build(app);
});

test('the camera of a set of places never shows the edge of the map, and only goes in a little', async () => {
  for (const [w, h, notch] of [[320, 568, 0], [375, 553, 0], [375, 667, 0], [390, 844, 47], [430, 932, 59], [768, 1024, 0]]) {
    const f = geo.fit(w, h, notch), left = -f.x / f.m, top = -f.y / f.m, right = left + f.w / f.m, bottom = top + f.h / f.m;
    for (const points of [[[20, 220]], [[370, 560], [365, 550]], [[264, 402], [190, 350], [243, 385]], [[20, 220], [370, 560]], [[18, 215], [18, 215]], 'landmarks']) {
      for (const north of [0, 135]) {
      const c = points === 'landmarks' ? geo.overview(f, [187, 532], north) : geo.frame(f, points, north);
      assert.ok(c.z >= geo.WIDE && c.z <= geo.CLOSER);
      const g = geo.GIVE;
      assert.ok(c.x + c.max[0] + g <= left + 0.01 && c.y + c.max[1] + g - north * c.z <= top + 0.01, `${w}x${h} left or top`);
      assert.ok(c.x + c.min[0] - g + geo.ART.w * c.z >= right - 0.01 && c.y + c.min[1] - g + geo.ART.h * c.z >= bottom - 0.01, `${w}x${h} right or bottom`);
    }}
  }
});

test('photo tiles stay on the screen, apart, and off their own place wherever the map is dragged', async () => {
  const { MINI } = geo, sets = [[[264, 402], [190, 350], [243, 385]], [[181, 367], [104, 394], [30, 371]], [[156, 503], [288, 265], [276, 435], [-46, 1212]], [[41, 72], [217, 546], [26, 393]]];
  for (const [w, h, notch] of [[320, 568, 0], [375, 553, 0], [390, 844, 47], [430, 932, 59]]) {
    const f = geo.fit(w, h, notch), box = geo.sight(f);
    for (const set of sets) for (let dx = -320; dx <= 320; dx += 40) for (let dy = -320; dy <= 320; dy += 40) {
      const c = geo.frame(f, set), places = set.map(([x, y]) => [x * c.z + c.x + dx, y * c.z + c.y + dy]), at = geo.hold(places.map(([x, y]) => [x, y - 70]), places, box), say = `${w}x${h} ${JSON.stringify(set)} ${dx},${dy}`;
      at.forEach((p, i) => {
        assert.ok(p[0] - MINI.w / 2 >= box[0] - 0.01 && p[0] + MINI.w / 2 <= box[2] + 0.01 && p[1] - MINI.h / 2 >= box[1] - 0.01 && p[1] + MINI.h / 2 <= box[3] + 0.01, `off the screen: ${say}`);
        at.slice(i + 1).forEach((q) => assert.ok(Math.abs(p[0] - q[0]) >= MINI.w - 1 || Math.abs(p[1] - q[1]) >= MINI.h - 1, `one covers another: ${say}`));
        const end = geo.tip(p, places[i], box);
        assert.ok(Math.abs(end.at[0] - p[0]) >= MINI.w / 2 - 1 || Math.abs(end.at[1] - p[1]) >= MINI.h / 2 - 1, `the end of its line is hidden: ${say}`);
        if (end.turn === undefined) assert.deepEqual(end.at, places[i]);
        else assert.ok(Math.abs(Math.atan2(places[i][1] - p[1], places[i][0] - p[0]) * 180 / Math.PI - end.turn) < 0.01);
      });
    }
  }
});

test('the tile of a place out of sight waits at the edge nearest to it, wherever the map is dragged', () => {
  const { MINI } = geo, f = geo.fit(390, 844, 47), box = geo.sight(f), [l, t, r, b] = box, rest = [[60, 900], [200, 400]];
  const leans = geo.lean([[70, b - 60], [200, 330]], rest, box);
  for (const [dx, dy] of [[0, 0], [0, -150], [120, -200], [-300, 0], [-300, -900], [400, -900], [0, 300]]) {
    const places = rest.map(([x, y]) => [x + dx, y + dy]), at = places.map((p, i) => geo.hold([[p[0] + leans[i][0], p[1] + leans[i][1]]], [p], box)[0]);
    places.forEach(([x, y], i) => {
      const [p, q] = at[i], say = `${dx},${dy} tile ${i} at ${p},${q}`, near = 24;
      if (y > b + 80) assert.ok(q + MINI.h / 2 > b - near, say);
      if (y < t - 20) assert.ok(q - MINI.h / 2 < t + near, say);
      if (x < l - 60) assert.ok(p - MINI.w / 2 < l + near, say);
      if (x > r + 60) assert.ok(p + MINI.w / 2 > r - near, say);
    });
  }
});

test('every landmark shows between the title and the card, apart from the others, on every phone', async () => {
  const names = { sensoji: 'Senso-ji', skytree: 'Skytree', ttower: 'Tokyo Tower', shibuya: 'Shibuya Crossing', landmark: 'Landmark Tower', cosmo: 'Cosmo Clock', brick: 'Red Brick Warehouse', china: 'Chinatown' };
  const sets = [[[187, 532], [['sensoji', 208.27, 267.59, -15], ['skytree', 254.82, 254.32, 15], ['ttower', 233.93, 464.9], ['shibuya', 119.66, 532.76]]], [[233, 529], [['landmark', 163.58, 280.69], ['cosmo', 251.85, 313.16], ['brick', 303.29, 400.63], ['china', 203.33, 529.32]]]];
  for (const [w, h, notch] of [[320, 568, 0], [375, 553, 0], [375, 667, 0], [360, 640, 0], [390, 844, 47], [430, 932, 59]]) for (const [focus, list] of sets) {
    const f = geo.fit(w, h, notch), cam = geo.overview(f, focus), pins = list.map(([id, x, y, tag]) => ({ id, name: names[id], at: [x, y], tag })), off = geo.perch(f, cam, pins);
    const at = pins.map((q, i) => [cam.x + q.at[0] * cam.z + off[i][0], cam.y + q.at[1] * cam.z + off[i][1]]);
    if (focus[0] === 187) assert.ok(at[0][0] < at[1][0], `${w}x${h} Skytree is left of Senso-ji`);
    at.forEach(([x, y], i) => {
      const say = `${w}x${h} ${pins[i].name}`;
      assert.ok((y - geo.MARK.up) * f.m + f.y >= 152 - f.lift - 2, `${say} is behind the title`);
      assert.ok((y + geo.MARK.down) * f.m + f.y <= f.h - geo.CARD + 12, `${say} is behind the card`);
      assert.ok(x * f.m + f.x > 30 && x * f.m + f.x < f.w - 30, `${say} is off the side`);
      at.slice(i + 1).forEach((q, j) => assert.ok(Math.abs(q[0] - x) > 40 || Math.abs(q[1] - y) > 60, `${say} covers ${pins[i + 1 + j].name}`));
    });
  }
});

test('landmarks stay on the screen and apart wherever the map is dragged, tied to their places', () => {
  const sets = [[[187, 532], [['Senso-ji', 208.27, 267.59, -15], ['Skytree', 254.82, 254.32, 15], ['Tokyo Tower', 233.93, 464.9], ['Shibuya Crossing', 119.66, 532.76]]], [[233, 529], [['Landmark Tower', 163.58, 280.69], ['Cosmo Clock', 251.85, 313.16], ['Red Brick Warehouse', 303.29, 400.63], ['Chinatown', 203.33, 529.32]]]];
  const { up, down, side } = geo.MARK;
  for (const [w, h, notch] of [[375, 667, 0], [390, 745, 0], [390, 844, 47], [430, 932, 59]]) sets.forEach(([focus, list], k) => {
    const f = geo.fit(w, h, notch), cam = geo.overview(f, focus, k ? 135 : 0), pins = list.map(([name, x, y, tag]) => ({ name, at: [x, y], tag })), names = geo.labels(f, cam, pins), box = geo.sight(f), off = geo.perch(f, cam, pins);
    const steps = [0, 0.25, 0.5, 0.75, 1], along = (i, n) => cam.min[i] + (cam.max[i] - cam.min[i]) * n;
    for (const u of steps) for (const v of steps) {
      const real = pins.map((q) => [cam.x + along(0, u) + q.at[0] * cam.z, cam.y + along(1, v) + q.at[1] * cam.z]);
      const want = real.map(([x, y], i) => { const left = off[i][1] > 0 ? Math.min(1, Math.max(0, (off[i][1] - along(1, v)) / off[i][1])) : 0; return [x + off[i][0] * left, y + off[i][1] * left]; });
      const at = geo.stay(want, real, names, box);
      at.forEach(([x, y], i) => {
        const say = `${w}x${h} ${pins[i].name} at ${u},${v}`;
        assert.ok(x - side >= box[0] - 1 && x + side <= box[2] + 1 && y - up >= box[1] - 13 && y + down <= box[3] + 1, `${say} is off the screen`);
        at.slice(i + 1).forEach((q, j) => assert.ok(Math.abs(q[0] - x) > side * 2 - 8 || Math.abs(q[1] - y) > up + 12, `${say} covers ${pins[i + 1 + j].name}`));
        const end = geo.tie([x, y], real[i], names[i], box);
        if (end && end.turn === undefined) assert.deepEqual(end.at, real[i]);
        if (!end) assert.ok(Math.hypot(real[i][0] - x, real[i][1] - y) < 90, `${say} is not tied to its place`);
      });
    }
  });
});

test('no edge of a picture shows on the trip to the far place and back, from any view and broken off anywhere', () => {
  const tall = (h) => [300, 420].map((dot) => Math.min(dot, h));
  for (const [w, h, notch] of [[320, 568, 0], [375, 553, 0], [375, 667, 0], [390, 844, 47], [430, 932, 59], [768, 1024, 0]]) {
    const f = geo.fit(w, h, notch), [l, t, r, b] = away.screenOf(f), all = geo.overview(f, [187, 532]), views = [all, geo.rest(f, [187, 532]), geo.frame(f, [[288, 265], [156, 503]])];
    for (const v of [...views]) for (const x of ['min', 'max']) for (const y of ['min', 'max']) views.push({ x: v.x + v[x][0], y: v.y + v[y][1], z: v.z });
    // A place that is open, in every corner of the map.
    for (const p of [[20, 220], [370, 220], [20, 555], [370, 555], [160, 500]]) views.push({ x: Math.min(0, Math.max(390 * (1 - 2.6), 195 - p[0] * 2.6)), y: Math.min(0, Math.max(844 * (1 - 2.6), 420 - p[1] * 2.6)), z: 2.6 });
    for (const dot of tall(h)) {
      const far = { x: 195 - (away.FAR.at[0] + 3) * away.NEAR, y: dot - (away.FAR.at[1] - 2.7) * away.NEAR, z: away.NEAR };
      const check = (path, say) => path.forEach((c, i) => { for (let m = 0; m <= 6; m++) for (let n = 0; n <= 10; n++) {
        const at = [(l + ((r - l) * m) / 6 - c.x) / c.z, (t + ((b - t) * n) / 10 - c.y) / c.z];
        assert.ok(away.covered(at, c.z), `${w}x${h} ${say} moment ${i}: ${at.map((q) => q.toFixed(0))} at ${c.z.toFixed(1)}`);
      } });
      views.forEach((v, k) => {
        const there = away.journey(v, far).path;
        check(there, `there from ${k}`); check(away.journey(far, v).path, `back to ${k}`);
        for (const i of [6, 18, 27, 36, 48]) { check(away.journey(there[i], v).path, `turned at ${i}, to ${k}`); check(away.journey(away.journey(far, v).path[i], far).path, `turned back at ${i}, from ${k}`); }
      });
    }
  }
});

test('every picture has a small copy for a weak connection, of the same shape, and the story runs on 750 KB of them', async () => {
  const { NEEDS, EXTRA } = await vite.ssrLoadModule('/src/art.ts'), dir = resolve('src/art');
  // Width and height, from the first bytes of a WebP file.
  const size = (file) => {
    const b = readFileSync(file), kind = b.toString('latin1', 12, 16);
    if (kind === 'VP8X') return [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1];
    if (kind === 'VP8L') { const v = b.readUInt32LE(21); return [(v & 0x3fff) + 1, ((v >> 14) & 0x3fff) + 1]; }
    return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
  };
  const names = readdirSync(dir).filter((f) => f.endsWith('.webp')).map((f) => f.slice(0, -5));
  assert.deepEqual([...Object.values(NEEDS), ...Object.values(EXTRA)].flat().sort(), names.sort(), 'a picture is fetched that is not there, or is there and never fetched');
  for (const n of names) {
    const [w, h] = size(join(dir, `${n}.webp`)), [a, b] = size(join(dir, 'light', `${n}.webp`));
    assert.ok(a < w && Math.abs(b - (h * a) / w) <= 2, `${n}: the small copy is out of date. Run python3 scripts/light.py`);
  }
  const weigh = Object.values(NEEDS).flat().reduce((sum, n) => sum + readFileSync(join(dir, 'light', `${n}.webp`)).length, 0);
  assert.ok(weigh < 750 * 1024, `the small pictures weigh ${Math.round(weigh / 1024)} KB`);
});

test('the opening itinerary zooms about the fingers and never leaves its place', async () => {
  const { settled, around, MOST } = await vite.ssrLoadModule('/src/zoom.ts');
  const rest = { x: 17, y: 60, w: 356, h: 483 }, area = { x: 17, y: 20, w: 356, h: 563 };
  assert.deepEqual(settled({ x: 90, y: -300, z: 0.6 }, rest, area), { x: 0, y: 0, z: 1 }, 'let go too small, it lies where it was');
  for (let z = 1; z <= 6; z += 0.37) for (const [x, y] of [[0, 0], [4000, 4000], [-4000, 4000], [-4000, -4000], [35, -80]]) {
    const v = settled({ x, y, z }, rest, area), l = rest.x + v.x, t = rest.y + v.y, w = rest.w * v.z, h = rest.h * v.z, e = 0.02;
    assert.ok(v.z <= MOST && l <= area.x + e && l + w >= area.x + area.w - e, 'a gap at the side');
    assert.ok(h <= area.h ? Math.abs(t + h / 2 - area.y - area.h / 2) < e : t <= area.y + e && t + h >= area.y + area.h - e, 'a gap above or below');
  }
  const a = { x: -30, y: 12, z: 1.4 }, b = around(a, 2.8, 200, 300, rest), under = (v) => [(200 - rest.x - v.x) / v.z, (300 - rest.y - v.y) / v.z];
  under(a).forEach((n, i) => assert.ok(Math.abs(n - under(b)[i]) < 1e-9, 'what is under the fingers slips away'));
});

test('five photos on one map: no line crosses another, none is covered, and each stays near its place', () => {
  for (let w = 320; w <= 440; w += 20) for (let h = 600; h <= 956; h += 24) {
    const f = geo.fit(w, h, h > 740 ? 47 : 20), box = geo.sight(f), [l, t, r, b] = box;
    // Three close together at the bottom, one of them far out of sight, one up on the right and one at the right edge.
    const places = [[l + 50, b + 900], [l + 78, b + 6], [l + 150, b + 4], [r - 70, t + 22], [r - 78, b - 60]], home = places.map(([x, y]) => [x, Math.min(b, y) - 64]);
    const so = geo.hold(home, places, box), at = `${w}x${h}`;
    assert.ok(!geo.tangled(so, places, box), `${at}: lines cross`);
    so.forEach((p, i) => {
      const end = geo.tip(p, places[i], box).at;
      assert.ok(Math.hypot(p[0] - end[0], p[1] - end[1]) < 215, `${at}: photo ${i} is far from its place`);
      so.forEach((q, j) => assert.ok(j <= i || Math.abs(p[0] - q[0]) >= geo.MINI.w - 1 || Math.abs(p[1] - q[1]) >= geo.MINI.h - 1, `${at}: photo ${i} covers ${j}`));
    });
  }
});
