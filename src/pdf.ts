// The airline's itinerary as an A4 PDF, drawn here on the phone from the unlocked trip: the published app holds no copy of it.
// The page is one sharp picture, so that it looks the same everywhere. The codes, dates and times lie over it as
// invisible text, so they can be searched for and copied.
import type { Ticket } from './trip';
import logoUrl from './brand/jejuair-white.webp';

const W = 595, H = 842, SCALE = 3, L = 44, R = W - 44;
const ORANGE = '#F15A29', INK = '#1B1D22', GREY = '#66696F', FACE = '-apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Noto Sans KR", "Noto Sans CJK KR", "Malgun Gothic", sans-serif';
type Text = { text: string; x: number; y: number; size: number };

const picture = (src: string) => new Promise<HTMLImageElement | null>((ok) => { const i = new Image(); i.onload = () => i.decode().catch(() => {}).then(() => ok(i)); i.onerror = () => ok(null); i.src = src; });

/** Lets the page draw a frame in between. */
const breath = () => new Promise((go) => setTimeout(go, 40));

async function draw(t: Ticket, logo: HTMLImageElement | null, scale = SCALE): Promise<{ canvas: HTMLCanvasElement; texts: Text[] }> {
  const canvas = document.createElement('canvas'), texts: Text[] = [];
  canvas.width = Math.round(W * scale); canvas.height = Math.round(H * scale);
  const g = canvas.getContext('2d')!;
  g.scale(scale, scale);
  g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
  const put = (text: string, x: number, y: number, size: number, o: { bold?: boolean; color?: string; align?: 'left' | 'right' | 'center' } = {}) => {
    g.font = `${o.bold ? 700 : 400} ${size}px ${FACE}`; g.fillStyle = o.color ?? INK;
    const w = g.measureText(text).width, at = o.align === 'right' ? x - w : o.align === 'center' ? x - w / 2 : x;
    g.fillText(text, at, y);
    // Plain runs become text; anything else, such as Korean, stays in the picture only.
    for (const m of text.matchAll(/[\x21-\x7e]*[A-Za-z0-9][\x21-\x7e]*/g)) texts.push({ text: m[0], x: at + g.measureText(text.slice(0, m.index)).width, y, size });
    return w;
  };
  const rule = (y: number, x0 = L, x1 = R, color = '#D9DBDE') => { g.fillStyle = color; g.fillRect(x0, y, x1 - x0, 0.75); };
  const round = (x: number, y: number, w: number, h: number, r: number) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };

  // The lettering is stored in white: here it takes the airline's orange, and blue for the stroke over the i.
  if (logo) {
    const c = document.createElement('canvas'), k = c.getContext('2d')!;
    c.width = logo.width; c.height = logo.height;
    k.drawImage(logo, 0, 0);
    k.globalCompositeOperation = 'source-atop';
    k.fillStyle = ORANGE; k.fillRect(0, 0, c.width, c.height);
    k.fillStyle = '#4BB4E6'; k.fillRect(c.width * 0.8, 0, c.width * 0.2, c.height * 0.2);
    g.drawImage(c, L, 40, 104, (104 * c.height) / c.width);
  }
  await breath();
  let x = L;
  x += put('Flight ', x, 112, 19, { bold: true });
  put('itinerary (e-ticket)', x, 112, 19, { bold: true, color: ORANGE });

  await breath();
  rule(134);
  [['Booking reference', t.ref], ['Booked on', t.booked], ['Seats', t.seats]].forEach(([k, v], i) => { put(k, L + 8, 157 + i * 23, 12); put(v, L + 152, 157 + i * 23, 12); });
  rule(218);

  g.save(); g.translate(L + 9, 247); g.rotate(-0.62); g.scale(0.42, 0.42); g.fillStyle = ORANGE;
  g.fill(new Path2D('M20 0 C20 -1.8 16 -2.7 11 -2.7 L6 -2.5 L-5 -18 L-8.5 -18.6 L-4 -2.4 L-14 -2 L-18.5 -7 L-20.4 -7.2 L-18.4 0 L-20.4 7.2 L-18.5 7 L-14 2 L-4 2.4 L-8.5 18.6 L-5 18 L6 2.5 L11 2.7 C16 2.7 20 1.8 20 0 Z')); g.restore();
  put('Flight details', L + 24, 252, 15, { bold: true });

  const top = 268, tall = 236, a = L + 18, b = R - 18;
  g.strokeStyle = '#D9DBDE'; g.lineWidth = 0.75; round(L, top, R - L, tall * t.legs.length, 4); g.stroke();
  for (const [i, leg] of t.legs.entries()) {
    await breath();
    const y = top + i * tall;
    if (i) rule(y, L, R, '#E9EAEC');
    put(leg.name, a, y + 28, 12.5, { bold: true }); put(leg.fare, b, y + 28, 12.5, { bold: true, color: ORANGE, align: 'right' });
    rule(y + 42, a, b, '#EEEFF1');
    const w = put('Flight ', a, y + 65, 12.5); put(leg.code, a + w, y + 65, 12.5);
    put(leg.from.city, a, y + 91, 17.5, { bold: true }); put(leg.to.city, b, y + 91, 17.5, { bold: true, align: 'right' });
    g.strokeStyle = INK; g.lineWidth = 1.5; g.beginPath(); g.moveTo(W / 2 - 9, y + 86); g.lineTo(W / 2 + 8, y + 86); g.lineTo(W / 2 + 3, y + 81.5); g.stroke();
    put(`(${leg.from.code})`, a, y + 112, 12.5); put(`(${leg.to.code})`, b, y + 112, 12.5, { align: 'right' });
    put(leg.from.time, a, y + 140, 11.5, { color: GREY }); put(leg.to.time, b, y + 140, 11.5, { color: GREY, align: 'right' });
    put(leg.from.terminal, a, y + 172, 14, { color: ORANGE }); put(leg.to.terminal, b, y + 172, 14, { color: ORANGE, align: 'right' });
    g.fillStyle = '#F5F5F6'; round(a, y + 190, b - a, 30, 3); g.fill();
    put(leg.bag, W / 2, y + 209, 11, { bold: true, align: 'center' });
  }
  await breath();
  put('This is a travel guide based on the original Jeju Air itinerary, translated into English.', L, H - 48, 9.5, { color: GREY });
  put('To check in, please use the original e-ticket from Jeju Air.', L, H - 34, 9.5, { color: GREY });
  return { canvas, texts };
}

/** A one-page PDF around a JPEG. */
export function wrap(jpeg: Uint8Array, px: [number, number], texts: Text[], title: string): Blob {
  const parts: BlobPart[] = [], at: number[] = [], encoder = new TextEncoder();
  let size = 0;
  const add = (p: string | Uint8Array) => { const b = typeof p === 'string' ? encoder.encode(p) : p; parts.push(b as Uint8Array<ArrayBuffer>); size += b.length; };
  const object = (n: number, body: () => void) => { at[n] = size; add(`${n} 0 obj\n`); body(); add('\nendobj\n'); };
  const safe = (s: string) => s.replace(/[\\()]/g, '\\$&');
  const content = `q ${W} 0 0 ${H} 0 0 cm /Page Do Q\nBT 3 Tr\n${texts.map((t) => `/F ${t.size} Tf 1 0 0 1 ${t.x.toFixed(1)} ${(H - t.y).toFixed(1)} Tm (${safe(t.text)}) Tj`).join('\n')}\nET`;
  add('%PDF-1.4\n%\u00e2\u00e3\n');
  object(1, () => add('<< /Type /Catalog /Pages 2 0 R /Lang (en) /ViewerPreferences << /DisplayDocTitle true >> >>'));
  object(2, () => add('<< /Type /Pages /Kids [3 0 R] /Count 1 >>'));
  object(3, () => add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Contents 4 0 R /Resources << /XObject << /Page 5 0 R >> /Font << /F 6 0 R >> >> >>`));
  object(4, () => add(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`));
  object(5, () => { add(`<< /Type /XObject /Subtype /Image /Width ${px[0]} /Height ${px[1]} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`); add(jpeg); add('\nendstream'); });
  object(6, () => add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'));
  object(7, () => add(`<< /Title (${safe(title)}) >>`));
  const table = size;
  add(`xref\n0 8\n0000000000 65535 f \n${at.slice(1).map((n) => `${String(n).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size 8 /Root 1 0 R /Info 7 0 R >>\nstartxref\n${table}\n%%EOF\n`);
  return new Blob(parts, { type: 'application/pdf' });
}

/** The same page as a picture, for the screen. `scale`: its px for each point of the A4 page. */
export const itineraryPage = async (t: Ticket, scale: number) => (await draw(t, await picture(logoUrl), scale)).canvas;

export async function ticketPdf(t: Ticket): Promise<Blob> {
  const { canvas, texts } = await draw(t, await picture(logoUrl));
  await breath();
  const jpeg = await new Promise<Blob>((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error('no picture'))), 'image/jpeg', 0.93));
  return wrap(new Uint8Array(await jpeg.arrayBuffer()), [canvas.width, canvas.height], texts, 'Jeju Air itinerary');
}
