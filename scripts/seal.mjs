// Locks her details and makes the QR code that opens them.
//   npm run seal -- https://where-the-app-lives.example/
// Reads trip.json (yours, never committed). Writes trip.sealed and sealed/ (safe to commit) and ticket-qr.svg / .png (never commit).
import { createCipheriv, randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import QRCode from 'qrcode';

const stop = (message) => { console.error(message); process.exit(1); };
const draft = process.argv.includes('--draft'), link = process.argv.slice(2).find((a) => !a.startsWith('--'));

if (!link) stop('Give the address the app lives at:\n  npm run seal -- https://example.com/');
let url;
try { url = new URL(link); } catch { stop(`"${link}" is not a full address. It should start with https://`); }
if (url.protocol !== 'https:' && url.hostname !== 'localhost') stop('The address must start with https://, or her phone will refuse to unlock the ticket.');
if (!existsSync('trip.json')) stop('There is no trip.json yet. Make one and fill it in:\n  cp trip.example.json trip.json');

let trip;
try { trip = JSON.parse(readFileSync('trip.json', 'utf8')); } catch (e) { stop(`trip.json has a typo: ${e.message}`); }

// Same shape as the example, and nothing still in [BRACKETS].
const example = JSON.parse(readFileSync('trip.example.json', 'utf8')), missing = [], blanks = [];
const optional = /^(tokyo|yokohama)\.landmarks\.[^.]+$/;
(function compare(want, have, at) {
  for (const k of Object.keys(want)) {
    const path = at ? `${at}.${k}` : k;
    if (have?.[k] === undefined) { if (!optional.test(path)) missing.push(path); }
    else if (typeof want[k] === 'object' && !Array.isArray(want[k])) compare(want[k], have[k], path);
  }
})(example, trip, '');
(function look(v, at) {
  if (typeof v === 'string') { if (/\[[^\]]+\]/.test(v)) blanks.push(`${at} is still ${v}`); }
  else if (v && typeof v === 'object') for (const k of Object.keys(v)) look(v[k], at ? `${at}.${k}` : k);
})(trip, '');
if (missing.length) stop(`trip.json is missing:\n  ${missing.join('\n  ')}`);
const stops = ['tokyo', 'yokohama'].flatMap((c) => ['places', 'food'].flatMap((v) => trip[c][v].map((p, i) => ({ p, at: `${c}.${v}.${i}` }))));
const nameless = stops.filter(({ p }) => !p.name);
if (nameless.length) stop(`These need a name:\n  ${nameless.map(({ at }) => at).join('\n  ')}`);
const photos = stops.flatMap(({ p }) => p.photos ?? []);
const lost = photos.filter((p) => !existsSync(`photos/${p.file}`));
if (lost.length) stop(`Not in the photos folder:\n  ${lost.map((p) => p.file).join('\n  ')}`);
if (blanks.length && !draft) stop(`Still to fill in:\n  ${blanks.join('\n  ')}\n\nUse "" to leave something off the page, or add --draft to seal it anyway.`);

// The key is made once and kept, so sealing again after a change does not break a QR code you already printed.
if (!existsSync('.trip-key')) writeFileSync('.trip-key', randomBytes(16).toString('base64url'), { mode: 0o600 });
const key = Buffer.from(readFileSync('.trip-key', 'utf8').trim(), 'base64url');
const seal = (data) => {
  const iv = randomBytes(12), cipher = createCipheriv('aes-128-gcm', key, iv);
  return Buffer.concat([iv, cipher.update(data), cipher.final(), cipher.getAuthTag()]);
};
// The photos show where she is going too, so they are sealed one by one, under numbers instead of names.
rmSync('sealed', { recursive: true, force: true });
photos.forEach((p, i) => {
  if (i === 0) mkdirSync('sealed');
  writeFileSync(`sealed/${i}.bin`, seal(readFileSync(`photos/${p.file}`)));
  p.file = String(i);
});
writeFileSync('trip.sealed', seal(Buffer.from(JSON.stringify(trip))).toString('base64'));

url.hash = key.toString('base64url');
await QRCode.toFile('ticket-qr.svg', url.href, { errorCorrectionLevel: 'M', margin: 4 });
await QRCode.toFile('ticket-qr.png', url.href, { errorCorrectionLevel: 'M', margin: 4, width: 1200 });
console.log(`Sealed. Now build and publish, then print ticket-qr.png.\nHer link (keep it secret until the day):\n  ${url.href}`);
