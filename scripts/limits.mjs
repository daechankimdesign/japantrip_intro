// Plays the whole story in a real browser, as a phone would, and measures what it asks of the phone:
//   npm run limits                 the longest freeze and the pictures on screen in every scene, on a slowed-down processor
//   npm run limits -- --why        the same, and what the longest freeze of each scene was spent on
//   npm run limits -- --kbps 400   how long she waits for each scene on a weak connection
// It fails when a limit is broken. Needs Chrome, or its path in CHROME. Freezes depend on the computer: compare runs on the same one.
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { homedir, tmpdir } from 'node:os';
import { extname, join } from 'node:path';

/** What a scene may take: decoded pictures being drawn, MB; the longest freeze, ms; the longest wait on the weakest connection, seconds. */
const LIMIT = { pictures: 80, freeze: 50, wait: 8 };
const args = process.argv.slice(2), flag = (n) => (args.includes(n) ? args[args.indexOf(n) + 1] : undefined);
const kbps = Number(flag('--kbps') ?? 0), slower = Number(flag('--cpu') ?? 4), shots = flag('--shots'), saver = args.includes('--saver');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const temp = mkdtempSync(join(tmpdir(), 'limits-')), site = flag('--dir') ?? join(temp, 'site');
let browser;
process.on('exit', () => rmSync(temp, { recursive: true, force: true }));
/** The browser first has to let go of its files. */
const leave = async (code) => { if (browser && browser.exitCode === null) { const gone = new Promise((r) => browser.once('exit', r)); await send('Browser.close'); await Promise.race([gone, sleep(4000)]); browser.kill('SIGKILL'); await sleep(200); } process.exit(code); };
if (!flag('--dir')) execFileSync('npx', ['vite', 'build', '--mode', 'preview', '--outDir', site, '--logLevel', 'error'], { stdio: 'inherit' });

const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const server = createServer((q, r) => {
  const path = decodeURIComponent(q.url.split('?')[0]), file = join(site, path === '/' ? 'index.html' : path);
  if (!existsSync(file)) return r.writeHead(404).end();
  r.writeHead(200, { 'content-type': TYPE[extname(file)] ?? 'application/octet-stream', 'cache-control': 'max-age=600' }).end(readFileSync(file));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const chrome = [process.env.CHROME, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].find((p) => p && existsSync(p));
if (!chrome) throw new Error(`No Chrome found under ${homedir()} or in the usual places. Set CHROME to its path.`);
browser = spawn(chrome, ['--headless=new', ...(process.platform === 'darwin' ? ['--use-angle=metal'] : []), '--remote-debugging-port=0', `--user-data-dir=${join(temp, 'profile')}`, '--no-first-run', '--hide-scrollbars', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
const port = await new Promise((r) => { let all = ''; browser.stderr.on('data', (d) => { all += d; const m = /127\.0\.0\.1:(\d+)/.exec(all); if (m) r(m[1]); }); });
const page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === 'page');
const ws = new WebSocket(page.webSocketDebuggerUrl), calls = new Map(), errors = [];
await new Promise((r) => { ws.onopen = r; });
let id = 0, bytes = 0;
const send = (method, params = {}) => new Promise((r) => { calls.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
ws.onmessage = ({ data }) => {
  const d = JSON.parse(data);
  if (d.id) return calls.get(d.id)?.(d.result ?? d);
  if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.exception?.description ?? 'error');
  if (d.method === 'Network.loadingFinished') bytes += d.params.encodedDataLength;
};
const run = async (expression) => {
  const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description);
  return r.result?.value;
};
for (const d of ['Runtime', 'Page', 'Network']) await send(`${d}.enable`);
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 3, mobile: true });
if (kbps) await send('Network.emulateNetworkConditions', { offline: false, latency: 300, downloadThroughput: kbps * 125, uploadThroughput: kbps * 125 });
else await send('Emulation.setCPUThrottlingRate', { rate: slower });
await send('Page.addScriptToEvaluateOnNewDocument', { source: `
  ${saver ? "Object.defineProperty(navigator, 'connection', { value: { saveData: true } });" : ''}
  window.gaps = []; window.slow = [];
  new PerformanceObserver((l) => slow.push(...l.getEntries())).observe({ type: 'long-animation-frame' });
  { let last = 0; const tick = (t) => { if (last) gaps.push(t - last); last = t; requestAnimationFrame(tick); }; requestAnimationFrame(tick); }
  window.see = (q, words) => [...document.querySelectorAll(q)].find((e) => { const c = getComputedStyle(e); return c.visibility !== 'hidden' && !e.closest('[inert]') && e.tabIndex >= 0 && (!words || e.textContent.includes(words)); });
  // Every picture that is not hidden is held decoded, also one that is see-through or covered by another.
  window.held = () => { const all = new Map(); for (const i of document.images) if (i.naturalWidth && getComputedStyle(i).visibility !== 'hidden') all.set(i.src, i.naturalWidth * i.naturalHeight * 4 / 1e6); return [...all.values()].reduce((a, b) => a + b, 0); };` });

/** The scene, what to press to get there, and how long to look at it, ms. */
const STORY = [
  ['the ticket prints', null, '', 0],
  ['it is her', '.check .bar-next', '', 1500],
  ['crossing to Japan', '.stub', '', 6500],
  ['dive into Tokyo', '.take', '', 2600],
  ['Tokyo: the map', '.tool', '', 4600],
  ['Tokyo: a landmark', '.tile button', '', 2200],
  ['Tokyo: back out', '.back', '', 2200],
  ['Tokyo: places', '.bar-next', 'More places', 2800],
  ['Tokyo: night falls', '.bar-next', 'Time to eat', 2800],
  ['dive into Yokohama', '.bar-next', 'Next stop', 3200],
  ['Yokohama: the map', '.tool', '', 4600],
  ['Yokohama: places', '.bar-next', 'More places', 2600],
  ['Yokohama: night falls', '.bar-next', 'Time to eat', 2800],
  ['the itinerary', '.bar-next', 'See the full', 3000],
  ['the ticket home', '.bar-next', 'the flight home', 8800],
];
const start = Date.now(), broken = [];
await send('Page.navigate', { url: `http://127.0.0.1:${server.address().port}/` });
let shot = 0;
for (const [name, q, words, look] of STORY) {
  // A trip without a name or the airline's itinerary starts with the printer.
  if (q?.startsWith('.check') && !(await run("!!document.querySelector('.check')"))) continue;
  const from = Date.now();
  if (q) {
    const sel = `see(${JSON.stringify(q)}, ${JSON.stringify(words)})`;
    // As soon as she could press it. After pressing, the wait is over when the button no longer says "One moment".
    while (!(await run(`!!${sel}`))) { if (Date.now() - from > 120000) { console.log(`Never got to: ${name}`); await leave(1); } await sleep(60); }
    await run(`gaps.length = slow.length = 0; { const e = ${sel}; ${q === '.stub' ? "e.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))" : 'e.click()'}; }`);
  } else { while (!(await run("!!document.querySelector('.pass-paper')"))) await sleep(30); }
  const asked = Date.now();
  if (q) while (await run("[...document.querySelectorAll('.bar-next, .tug')].some((e) => e.textContent === 'One moment')")) await sleep(50);
  const wait = (q ? (Date.now() - asked) + Math.max(0, asked - from - (kbps ? 0 : 1e9)) : asked - start) / 1000;
  // The most pictures held while the scene comes to rest, after the two scenes have changed places.
  await sleep(Math.max(0, look - 300));
  const held = await run('held()'), freeze = q ? await run('Math.max(...gaps)') : 0;
  if (args.includes('--why') && freeze > 40) console.log(await run(`slow.sort((a, b) => b.duration - a.duration).slice(0, 3).map((e) => '    ' + [Math.round(e.duration) + ' ms', 'drawing ' + Math.round(e.startTime + e.duration - e.renderStart || 0), ...e.scripts.map((s) => s.invoker.slice(0, 40) + ' ' + s.sourceFunctionName + ' ' + Math.round(s.duration) + ', of it layout ' + Math.round(s.forcedStyleAndLayoutDuration))].join(' | ')).join('\\n')`));
  if (shots) { const { data } = await send('Page.captureScreenshot', { format: 'jpeg', quality: 80 }); (await import('node:fs')).writeFileSync(join(shots, `${String(shot++).padStart(2, '0')}.jpg`), Buffer.from(data, 'base64')); }
  await sleep(300);
  const bad = [held > LIMIT.pictures && 'pictures', !kbps && Math.round(freeze) > LIMIT.freeze && 'freeze', kbps && wait > LIMIT.wait && 'wait'].filter(Boolean);
  if (bad.length) broken.push(`${name}: ${bad.join(', ')}`);
  console.log(`${name.padEnd(24)} pictures ${held.toFixed(0).padStart(4)} MB   ${kbps ? `wait ${wait.toFixed(1).padStart(5)} s   ${(bytes / 1e6).toFixed(2)} MB so far` : `longest freeze ${freeze.toFixed(0).padStart(4)} ms`}${bad.length ? `   << ${bad.join(', ')}` : ''}`);
}
for (const e of errors) broken.push(e.split('\n')[0]);
console.log(broken.length ? `\nOver the limit:\n  ${broken.join('\n  ')}` : '\nWithin every limit.');
await leave(broken.length ? 1 : 0);
