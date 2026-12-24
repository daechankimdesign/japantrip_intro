// The boarding pass as a real sheet of paper: it bends under the finger, and comes apart along its perforation.
// All numbers are ticket px (366 x 152, the proportions of a real pass).
import type { Trip } from './trip';
import logoUrl from './brand/jejuair-white.webp';
import pictureUrl from './brand/ticket.webp';

export const PASS = { w: 366, h: 152, perf: 270 };
/** Room around the ticket for the paper to move in. */
export const ROOM = { left: 12, right: 96, y: 96 };
const { w: W, h: H, perf: PERF } = PASS;
const ORANGE = '#FF5000', INK = '#1B1D22', GREY = '#5F636B';
const MONO = '"B612 Mono", ui-monospace, Menlo, monospace', SANS = '-apple-system, BlinkMacSystemFont, "Inter Variable", "Apple SD Gothic Neo", sans-serif';

// ---------------------------------------------------------------- what is printed on it
let logo: HTMLImageElement | undefined, picture: HTMLImageElement | undefined;
const load = async (url: string) => { const i = new Image(); i.src = url; await i.decode(); return i; };
/** The picture on the ticket, the airline's lettering and the ticket typeface. The ticket still prints if any of them fails to load. */
export const inkReady = () => Promise.allSettled([
  document.fonts.load(`700 12px ${MONO}`, 'A'), document.fonts.load(`400 12px ${MONO}`, 'A'),
  load(logoUrl).then((i) => { logo = i; }), load(pictureUrl).then((i) => { picture = i; }),
]);

/** What one ticket says. An empty field is left off. */
export interface Pass { code: string; date: string; departs: string; boards: string; gate: string; seat: string; from: string; fromCity: string; to: string; toCity: string; terminal?: string; arrives?: string }
/** The way there. Its terminal is only in the airline's itinerary. */
export const outPass = ({ there, ticket }: Trip): Pass => ({ ...there, terminal: ticket?.legs[0]?.from.terminal.match(/\w+$/)?.[0] });
/** The way home, in the words of the first ticket. Its date there has no weekday. */
export function returnPass({ there, home }: Trip): Pass {
  return {
    code: home.code, date: home.date.replace(/^[a-z]{3,}\s+(?=\d)/i, ''), departs: home.departs, arrives: home.arrives, terminal: home.terminal?.match(/\w+$/)?.[0],
    boards: '', gate: '', seat: '', from: home.from, fromCity: there.toCity, to: home.to, toCity: home.to === 'ICN' ? 'Incheon' : there.fromCity,
  };
}

export function printPass(passenger: string, t: Pass, scale: number, back = false): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.round(W * scale); c.height = Math.round(H * scale);
  const g = c.getContext('2d')!;
  g.scale(c.width / W, c.height / H);
  const put = (text: string, x: number, y: number, size: number, o: { max?: number; bold?: boolean; color?: string; face?: string; space?: number } = {}) => {
    g.fillStyle = o.color ?? INK;
    g.letterSpacing = `${o.space ?? 0}px`;
    const face = (s: number) => { g.font = `${o.bold ? 700 : 400} ${s}px ${o.face ?? MONO}`; };
    face(size);
    const wide = g.measureText(text).width;
    if (o.max && wide > o.max) face((size * o.max) / wide);
    g.fillText(text, x, y);
  };
  // A small label over its value. Anything left empty in the trip is left off the ticket, label and all.
  const field = (label: string, value: string, x: number, y: number, size: number, max: number, o: { bold?: boolean; small?: number } = {}) => {
    if (!value) return;
    put(label, x, y, o.small ?? 6, { face: SANS, color: GREY, max });
    put(value.toUpperCase(), x, y + size + 1.5, size, { bold: o.bold, max });
  };
  const wordmark = (x: number, y: number, w: number) => logo && g.drawImage(logo, x, y, w, (w * logo.height) / logo.width);

  // The picture holds everything that is the same on both tickets. Without it they are plain, with only the lettering.
  if (picture) g.drawImage(picture, 0, 0, W, H);
  else {
    const paper = g.createLinearGradient(0, 0, W, H);
    paper.addColorStop(0, '#FFFFFF'); paper.addColorStop(1, '#F8F9FA');
    g.fillStyle = paper; g.fillRect(0, 0, W, H);
    g.fillStyle = ORANGE; g.fillRect(27, 0, W, 22);
    g.fillStyle = 'rgba(27,29,34,.2)';
    for (let y = 23.5; y < H; y += 3.4) g.fillRect(PERF - 0.25, y, 0.5, 1.7);
    // which way it goes into the gate
    g.fillStyle = ORANGE; g.beginPath(); g.moveTo(11, 77); g.lineTo(19, 71.5); g.lineTo(19, 82.5); g.fill();
    g.save(); g.translate(25, 87); g.rotate(-Math.PI / 2); put('INSERT', 0, 0, 5, { face: SANS, color: ORANGE, space: 0.3 }); g.restore();
    wordmark(37, 4, 62);
    put('BOARDING PASS  탑승권', 111, 14.2, 7, { face: SANS, color: '#fff', space: 0.7 });
    wordmark(279, 6, 42);
    put('탑승권', 338, 14, 6.5, { face: SANS, color: '#fff' });
  }

  const from = `${t.fromCity} ${t.from}`, to = `${t.toCity} ${t.to}`;
  // Placed around the drawings: Snoopy and his house take the middle from 180 on, below 76, and the right corner of the stub.
  field('NAME 성명', passenger, 37, 34, 10.5, 78, { bold: true });
  field('FROM 출발지', from, 37, 57, 10.5, 78);
  field('TO 도착지', to, 37, 81, 10.5, 78);
  field('FLIGHT 편명', t.code, 123, 34, 17, 56, { bold: true });
  field('DATE 날짜', t.date, 185, 34, 11, 50);
  field('TIME 시간', t.departs, 185, 55, 11, 50);
  field('TERMINAL 터미널', t.terminal ?? '', 123, 62, 16, 50, { bold: true });
  field('ARRIVES 도착', (back && t.arrives) || '', 123, 90, 11, 50);
  field('GATE', t.gate, 123, 90, 10, 15, { bold: true });
  field('SEAT', t.seat, 142, 90, 10, 14, { bold: true });
  field('BOARDING', t.boards, 160, 90, 10, 18);
  put('A gift, not valid for travel.', 37, 134, 7, { face: SANS, color: '#C23C00' });
  put('선물로 만든 티켓입니다. 실제 탑승권이 아닙니다.', 37, 143, 6.5, { face: SANS, color: GREY });

  field('NAME 성명', passenger, 279, 34, 8.5, 66, { bold: true, small: 5.5 });
  field('FROM 출발지', from, 279, 52, 8.5, 79, { small: 5.5 });
  field('TO 도착지', to, 279, 70, 8.5, 79, { small: 5.5 });
  if (t.code) { g.fillStyle = '#FF8A55'; g.fillRect(277.5, 84, 38, 11); put(t.code.toUpperCase(), 280, 92.4, 8.5, { max: 33 }); }
  put(t.date.toUpperCase(), 320, 92.4, 8, { max: 38 });
  field('GATE', t.gate, 279, 105, 9, 18, { small: 5.5 });
  field('BOARDING', t.boards, 300, 105, 9, 21, { small: 5.5 });
  field('SEAT', t.seat, 279, 122, 9, 18, { bold: true, small: 5.5 });
  put('선물용 GIFT', 279, 143, 6, { face: SANS, color: GREY });
  return c;
}

// ---------------------------------------------------------------- how it moves
/** Torn this far, the paper finishes by itself. */
const ENOUGH = 0.3;
const ROWS = 224, COLS = 14, CORNER = 7, HOLE = 3.4;
const smooth = (a: number, b: number, v: number) => { const x = Math.min(1, Math.max(0, (v - a) / (b - a))); return x * x * (3 - 2 * x); };
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const rough = (i: number) => { const v = Math.sin(i * 127.1) * 43758.5453; return v - Math.floor(v); };

export class Sheet {
  /** How far the rip has come, 0 to 1, and where it wandered: px off the perforation, one per row. */
  rip = 0;
  path = new Float32Array(ROWS + 1);
  free = false;
  gone = false;
  held = false;
  private up = false; // the rip starts at the top edge and runs down, unless she pulls the other way
  private want = 0; private from = 0; private need = 56;
  opened = 0;
  private seed = 1 + Math.floor(Math.random() * 900);
  private turn = 0; private lift = 0; private give = 0; private bend = 0; private bendV = 0;
  private x = 0; private y = 0; private vx = 0;
  private gx = 0; private gy = 0; private dx = 0; private dy = 0; private reach = 0;
  private clock = 0; private auto = false; private posing = false;

  /** `room`: px between the finger and the edge of the screen. Near the edge a shorter pull is enough. */
  grab(gx: number, gy: number, room: number) {
    if (this.auto) return;
    Object.assign(this, { gx, gy, dx: 0, dy: 0, held: true, from: this.rip, need: gx > PERF - 24 ? clamp(room - 14, 22, 46) : 46 });
  }
  move(dx: number, dy: number) {
    if (this.auto) return;
    this.dx = dx; this.dy = dy;
    if (!this.opened) this.up = dy < -10 && -dy > Math.abs(dx);
    // Down along the perforation, or the tip pulled off to the side. From further left the finger first has to get there.
    const start = Math.max(0, PERF - 24 - this.gx), along = Math.abs(dy), pull = start ? Math.max(dx - start, along - 8) : Math.max(dx, dx * 0.5 + along);
    this.reach = start ? clamp(Math.max(dx / start, along / 40), 0, 1) : 1;
    if (!this.free) this.want = clamp(this.from + (pull - 5) / this.need, this.from, 1);
  }
  drop() { if (this.auto) return; this.held = false; this.dx = this.dy = this.reach = 0; if (this.free) this.fly(); else this.want = this.rip; }
  /** Without a finger, for keyboards and switches. */
  tearAlone() { this.auto = true; this.gx = 330; this.gy = 40; }
  private fly() { this.gone = true; this.vx = Math.max(this.vx, 260); }
  /** For looking at one moment while developing. */
  pose(rip: number) { this.posing = true; this.grab(330, 120, 60); this.move(rip * this.need + 5, 14); for (let i = 0; i < 80; i++) this.step(1 / 60, false); }

  step(dt: number, idle: boolean) {
    const ease = (r: number) => 1 - Math.pow(1 - r, dt * 60);
    this.clock += dt;
    if (this.held && !this.free && !this.posing && this.rip >= ENOUGH) this.auto = true;
    if (this.auto && !this.free) { this.want = Math.min(1, this.want + dt / 0.5); this.dx = Math.max(this.dx, this.want * 40); }
    // The perforation gives hole by hole.
    const grip = 0.3 + 0.12 * rough(Math.floor(this.rip * 40) + this.seed);
    if (!this.free) this.rip += (this.want - this.rip) * ease(grip);
    const rows = Math.round(this.rip * ROWS);
    for (; this.opened < rows; this.opened++) {
      const i = this.opened, r = this.up ? ROWS - i : i, a = i + this.seed;
      // A perforated ticket comes apart along its holes: one small even tooth per hole, and next to no wandering.
      this.path[r] = 0.42 * Math.cos((r / ROWS) * (H / HOLE) * Math.PI * 2) + 0.28 * Math.sin(a * 0.045) + (rough(a) - 0.5) * 0.12;
    }
    if (!this.free && this.rip > 0.985) {
      this.rip = 1; this.free = true;
      this.path[this.up ? 0 : ROWS] = this.path[this.up ? 1 : ROWS - 1];
      this.bendV += 260 * (this.up ? 1 : -1);
      if (this.auto) this.fly();
    }
    const way = this.up ? -1 : 1;
    const turn = this.gone ? this.turn + way * dt * 60 * 0.012 : this.free ? way * 0.1 + clamp(this.dy, -60, 60) * 0.002 : way * (this.held || this.auto ? 0.36 : 0.13) * this.rip;
    this.turn += (turn - this.turn) * ease(this.gone ? 1 : 0.22);
    const breath = idle && !this.held && !this.rip ? Math.max(0, Math.sin(this.clock * 2.1)) ** 3 * 20 : 0;
    const lift = this.held ? 8 + 14 * this.reach : this.free ? 16 : breath;
    this.lift += (lift - this.lift) * ease(0.18);
    this.give += ((this.free ? 1 : 0) - this.give) * ease(0.12);
    if (this.gone) { this.vx += 1900 * dt; this.x += this.vx * dt; this.y += 60 * dt; } else if (this.free) {
      const at = this.at(this.gx, this.gy), px = this.x, tx = this.gx + this.dx - at[0] + this.x, ty = this.gy + clamp(this.dy, -80, 80) - at[1] + this.y;
      this.x += (tx - this.x) * ease(0.34); this.y += (ty - this.y) * ease(0.34);
      this.vx = (this.x - px) / Math.max(dt, 0.004);
      this.bendV += clamp(this.vx, -700, 700) * dt * 1.6;
    }
    // Loose paper sways, then settles.
    this.bendV += (-this.bend * 170 - this.bendV * 9) * dt;
    this.bend = clamp(this.bend + this.bendV * dt, -26, 26);
  }

  /** px past the end of the rip, measured across the slanted fold that a pulled corner makes. */
  private past(x: number, y: number) {
    const end = this.up ? H * (1 - this.rip) : H * this.rip;
    return (this.up ? y - end : end - y) + 0.3 * (x - PERF) * Math.min(1, this.rip * 5);
  }
  height(x: number, y: number) {
    const open = smooth(0, 96, this.past(x, y)) * Math.min(1, this.rip * 4);
    const corner = smooth(0.1, 1.15, ((x - PERF) / (W - PERF)) * 0.62 + (this.up ? y / H : 1 - y / H) * 0.6);
    const v = (y - this.gy) / H;
    return open * 30 * (1 - 0.55 * this.give) + this.lift * corner + Math.abs(this.bend) * v * v * 1.6;
  }
  /** Where a point of the tip is now. */
  at(x: number, y: number): [number, number, number] {
    const open = smooth(0, 84, this.past(x, y)), a = this.turn * (open + (1 - open) * this.give);
    const row = clamp(Math.round((this.up ? 1 - this.rip : this.rip) * ROWS), 0, ROWS), fx = PERF + this.path[row], fy = this.up ? H * (1 - this.rip) : H * this.rip;
    const c = Math.cos(a), n = Math.sin(a), z = this.height(x, y), v = (y - this.gy) / H, p = z / 620;
    let X = fx + (x - fx) * c - (y - fy) * n + this.x - this.bend * v * v * 1.8, Y = fy + (x - fx) * n + (y - fy) * c + this.y;
    X += (X - PERF) * p; Y += (Y - H / 2) * p - z * 0.12;
    return [X, Y, z];
  }
  /** Rows that have come apart show torn fibres: 0 whole, 1 fully open. */
  torn(row: number) { return smooth(0, 7, this.up ? this.opened - (ROWS - row) : this.opened - row); }
}

// ---------------------------------------------------------------- how it is drawn
const VERT = 'attribute vec2 p;attribute vec2 q;attribute vec2 s;uniform vec4 v;varying vec2 a;varying vec2 b;void main(){a=q;b=s;gl_Position=vec4((p.x+v.x)/v.z*2.-1.,1.-(p.y+v.y)/v.w*2.,0.,1.);}';
const FRAG = `precision highp float;varying vec2 a;varying vec2 b;uniform sampler2D t;uniform vec4 r;uniform vec2 m;
float box(vec2 p,vec4 r,float c){vec2 h=(r.zw-r.xy)*.5-c;vec2 d=abs(p-(r.xy+r.zw)*.5)-h;return length(max(d,0.))+min(max(d.x,d.y),0.)-c;}
void main(){
 if(m.x>0.){float o=1.-smoothstep(-m.x,m.x,box(a,r,7.));gl_FragColor=vec4(.07,.09,.15,1.)*o*m.y;return;}
 vec3 c=texture2D(t,clamp(a/vec2(${W}.,${H}.),0.,1.)).rgb;c=mix(c,vec3(.985,.98,.965),b.y);
 float e=box(a,vec4(0.,0.,${W}.,${H}.),${CORNER}.);float o=1.-smoothstep(-.35,.35,e);
 vec3 k=b.x<1.?mix(vec3(.62,.66,.76),vec3(1.),clamp((b.x-.6)/.4,0.,1.)):vec3(b.x);gl_FragColor=vec4(min(c*k,1.),1.)*o;}`;

export class Painter {
  private gl: WebGLRenderingContext | null;
  private flat: CanvasRenderingContext2D | null = null;
  private art!: HTMLCanvasElement;
  private prog: WebGLProgram | null = null;
  private u: Record<string, WebGLUniformLocation | null> = {};
  private index = new Map<string, { buffer: WebGLBuffer; count: number }>();
  constructor(private canvas: HTMLCanvasElement, private scale: number) {
    const full = { w: W + ROOM.left + ROOM.right, h: H + ROOM.y * 2 };
    canvas.width = Math.round(full.w * scale); canvas.height = Math.round(full.h * scale);
    const gl = this.gl = canvas.getContext('webgl', { antialias: true, alpha: true, premultipliedAlpha: true });
    if (!gl) { this.flat = canvas.getContext('2d'); return; }
    const prog = gl.createProgram()!;
    for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) {
      const sh = gl.createShader(type)!;
      gl.shaderSource(sh, src); gl.compileShader(sh); gl.attachShader(prog, sh);
    }
    gl.linkProgram(prog);
    this.prog = prog;
  }
  /** The phone needs a moment to build the two programs. Asking for them too early makes the page wait. */
  link() {
    const { gl, prog } = this, full = { w: W + ROOM.left + ROOM.right, h: H + ROOM.y * 2 };
    if (!gl || !prog) return;
    this.prog = null;
    gl.useProgram(prog);
    for (const n of ['v', 'r', 'm']) this.u[n] = gl.getUniformLocation(prog, n);
    gl.uniform4f(this.u.v, ROOM.left, ROOM.y, full.w, full.h);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    ['p', 'q', 's'].forEach((n, i) => { const l = gl.getAttribLocation(prog, n); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 24, i * 8); });
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }
  setArt(art: HTMLCanvasElement) {
    this.art = art;
    const { gl } = this;
    if (!gl) return;
    this.link();
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, art);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
  }
  private mesh(verts: number[], rows: number, cols: number) {
    const gl = this.gl!, key = `${rows}x${cols}`;
    let ix = this.index.get(key);
    if (!ix) {
      const list: number[] = [];
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const i = r * (cols + 1) + c, j = i + cols + 1; list.push(i, i + 1, j, i + 1, j + 1, j); }
      ix = { buffer: gl.createBuffer()!, count: list.length };
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ix.buffer);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(list), gl.STATIC_DRAW);
      this.index.set(key, ix);
    }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ix.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.DYNAMIC_DRAW);
    gl.drawElements(gl.TRIANGLES, ix.count, gl.UNSIGNED_SHORT, 0);
  }
  draw(s: Sheet, tipGone = false) {
    const { gl } = this;
    if (!gl) return this.drawFlat(s, tipGone);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    const tip = !tipGone;

    // shadows: a tight one where the paper touches, a wide one that drifts away as the tip lifts
    for (const [blur, dark, drop] of [[3, 0.16, 1.5], [20, 0.17, 11]]) {
      gl.uniform2f(this.u.m, blur, dark);
      const cast = (x0: number, x1: number, moves: boolean) => {
        const v: number[] = [], n = 14, e = blur + 4;
        for (let r = 0; r <= n; r++) for (let c = 0; c <= n; c++) {
          const x = x0 - e + ((x1 - x0 + 2 * e) * c) / n, y = -e + ((H + 2 * e) * r) / n, [X, Y, z] = moves ? s.at(x, y) : [x, y, 0];
          v.push(X + z * 0.1, Y + drop + z * 0.55, x, y, 1, 0);
        }
        gl.uniform4f(this.u.r, x0, 0, x1, H);
        this.mesh(v, n, n);
      };
      if (!s.opened && tip) { cast(0, W, false); } else { cast(0, PERF, false); if (tip) cast(PERF, W, true); }
    }
    gl.uniform2f(this.u.m, 0, 0);

    // The body, then the tip. Each has a ragged strip of bare fibre along the rip.
    const body: number[] = [];
    for (let r = 0; r <= ROWS; r++) {
      const y = (H * r) / ROWS, t = s.torn(r), edge = PERF + s.path[r], fibre = t * (0.2 + 0.3 * rough(r + 31));
      for (const [x, bare] of [[0, 0], [edge - 0.4 * t, 0], [edge, t], [edge + fibre + (1 - t) * 0.6, t]]) body.push(x, y, x, y, 1 - 0.05 * t * smooth(PERF - 26, PERF, x), bare);
    }
    this.mesh(body, ROWS, 3);
    if (!tip) return;
    const v: number[] = [];
    for (let r = 0; r <= ROWS; r++) {
      const y = (H * r) / ROWS, t = s.torn(r), edge = PERF + s.path[r], fibre = t * (0.15 + 0.3 * rough(r + 77));
      for (let c = 0; c <= COLS; c++) {
        const x = c === 0 ? edge - fibre : c === 1 ? edge + 0.1 * t : c === 2 ? edge + 0.35 * t : edge + 0.35 * t + ((W - edge - 0.35 * t) * (c - 2)) / (COLS - 2);
        const [X, Y] = s.at(x, y), z = s.height(x, y);
        const light = 1 + 0.17 * Math.tanh((z - s.height(x + 3, y)) * 0.35 + (z - s.height(x, y + 3)) * 0.5);
        v.push(X, Y, x, y, light, c < 2 ? t : 0);
      }
    }
    this.mesh(v, ROWS, COLS);
  }
  /** Phones without WebGL still get a ticket that comes apart, only without the bending. */
  private drawFlat(s: Sheet, tipGone: boolean) {
    const g = this.flat, k = this.art.width / W;
    if (!g) return;
    g.setTransform(this.scale, 0, 0, this.scale, ROOM.left * this.scale, ROOM.y * this.scale);
    g.clearRect(-ROOM.left, -ROOM.y, 999, 999);
    g.drawImage(this.art, 0, 0, PERF * k, H * k, 0, 0, PERF, H);
    if (tipGone) return;
    const [x, y] = s.at(PERF, s.free ? 0 : H * 0.5), [x2, y2] = s.at(PERF, H);
    g.translate(x, y); g.rotate(Math.atan2(x - x2, y2 - y)); g.translate(0, s.free ? 0 : -H * 0.5);
    g.drawImage(this.art, PERF * k, 0, (W - PERF) * k, H * k, 0, 0, W - PERF, H);
  }
  dispose() { this.gl?.getExtension('WEBGL_lose_context')?.loseContext(); }
}
