import { Component } from 'preact';
import { allSettled, onArt, ready, startLoading, warm } from './art';
import { ART, citiesFor, fit, type City, type CityKey, type View } from './geo';
import { capture, DIVE, EASE, isCalm, scaleOf } from './motion';
import { CityMap } from './scenes/CityMap';
import { FlightySheet } from './scenes/FlightySheet';
import { Home } from './scenes/Home';
import { Orbit } from './scenes/Orbit';
import { MARK, Passport } from './scenes/Passport';
import { Printer } from './scenes/Printer';
import type { Trip } from './trip';

// The story, one step at a time.
export const STEP = {
  printer: 0, ticket: 1, orbit: 2, passport: 3,
  stampTokyo: 4, tokyoDay: 5, tokyoNight: 6,
  stampYokohama: 7, yokohamaDay: 8, yokohamaNight: 9, home: 10,
} as const;
export const isStampStep = (s: number) => s === STEP.stampTokyo || s === STEP.stampYokohama;
export const isNight = (s: number) => s === STEP.tokyoNight || s === STEP.yokohamaNight;
const isDay = (s: number) => s === STEP.tokyoDay || s === STEP.yokohamaDay;

/** no: not yet. down: the wood is on the page. inked: the mark shows. yes: the stamp has left. */
export type Ink = 'no' | 'down' | 'inked' | 'yes';
export interface Preview { start?: string; pull?: string; sheet?: string; spot?: string; list?: string; tab?: string; ink?: string; dive?: string; notch?: string }

export interface State {
  step: number;
  /** False only for a scene opened directly: nothing has moved yet, so nothing animates. */
  live: boolean;
  waiting: boolean;
  vw: number; vh: number; notch: number;
  // ticket
  torn: boolean;
  /** The orbit camera: close over Seoul, or pulled back. */
  wide: boolean;
  // passport
  ink: Record<CityKey, Ink>;
  tool: { dx: number; dy: number; over: boolean } | null;
  tug: number | null;
  /** How long the dive takes against its full length: shorter when she has already pulled part of the way. */
  pace: number;
  // city
  dive: boolean; dusk: boolean; tab: 'landmarks' | 'places';
  pick: number | null; via: number | null; list: boolean; touched: boolean;
  // home
  sheet: boolean; copied: number | null; copyOk: boolean;
}
interface Props { trip: Trip; preview: Preview }

const HOME_KEY = 'ticket:home';
const THEME = ['#FFFFFF', '#FFFFFF', '#03060F', '#03060F', '#03060F', '#F7F3EA', '#0E1226', '#03060F', '#F7F3EA', '#0E1226', '#0B1830'];
const LABEL = ['Print my ticket', 'Tear it for me', 'Get my passport', 'Open it', '', 'Where to eat', 'On to Yokohama', '', 'Where to eat', 'How do I get home?', 'Add to Flighty'];

export class Reveal extends Component<Props, State> {
  cities: City[] = citiesFor(this.props.trip);
  private timers: number[] = [];
  private trip = 0;
  private stopArt?: () => void;
  private notchProbe = document.createElement('div');
  private hold: { x: number; y: number; k: number; moved: boolean; over: boolean } | null = null;
  private dragged = false;
  private tugged: { y: number; k: number; t: number; dy: number } | null = null;

  constructor(props: Props) {
    super(props);
    const p = props.preview;
    // Copying a code sends her to another app. If the phone drops this page meanwhile, she comes back to the flights, not the printer.
    let resume = 0;
    try { if (sessionStorage.getItem(HOME_KEY)) resume = STEP.home; } catch { /* private mode */ }
    const step = p.start ? Number(p.start) : resume;
    const inked = (at: number): Ink => (step > at || (step === at && p.ink !== 'no') ? 'yes' : 'no');
    this.state = {
      step, live: false, waiting: false, vw: innerWidth, vh: innerHeight, notch: Number(p.notch ?? 0),
      torn: false, wide: true,
      ink: { tokyo: inked(STEP.stampTokyo), yokohama: inked(STEP.stampYokohama) }, tool: null, tug: null, pace: 1,
      dive: false, dusk: false, tab: p.tab === 'places' ? 'places' : 'landmarks', pick: Number(p.spot ?? 0) || null, via: null, list: p.list === 'open', touched: false,
      sheet: p.sheet === 'open', copied: null, copyOk: false,
    };
  }

  componentDidMount() {
    this.notchProbe.style.cssText = 'position:fixed;top:0;height:env(safe-area-inset-top);visibility:hidden';
    document.body.append(this.notchProbe);
    this.measure();
    addEventListener('resize', this.measure);
    addEventListener('keydown', this.onKey);
    this.stopArt = onArt(() => this.forceUpdate());
    startLoading(this.state.step);
    this.dress();
  }
  componentWillUnmount() {
    removeEventListener('resize', this.measure);
    removeEventListener('keydown', this.onKey);
    this.stopArt?.();
    this.timers.forEach(clearTimeout);
    this.notchProbe.remove();
  }
  componentDidUpdate(_: Props, was: State) {
    if (was.step === this.state.step) return;
    this.dress();
    warm(this.state.step + 1);
    try { if (this.state.step === STEP.home) sessionStorage.setItem(HOME_KEY, '1'); else sessionStorage.removeItem(HOME_KEY); } catch { /* private mode */ }
  }
  private measure = () => {
    const notch = this.props.preview.notch ? Number(this.props.preview.notch) : this.notchProbe.offsetHeight;
    this.setState({ vw: innerWidth, vh: innerHeight, notch });
  };
  private onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && this.state.sheet) this.closeSheet(); };
  /** The phone's own bars take the scene's colour. */
  private dress() {
    const c = THEME[this.state.step];
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', c);
    document.body.style.background = c;
  }

  // ------------------------------------------------------------ moving through the story
  tr = (v: string) => (this.state.live && !isCalm() ? v : 'none');
  private later(fn: () => void, ms: number) { this.timers.push(window.setTimeout(fn, isCalm() ? 0 : ms)); }
  /** Run now if the scene's pictures are here, otherwise as soon as they are. */
  private whenReady(step: number, fn: () => void) {
    if (ready(step) || allSettled()) return fn();
    if (this.state.waiting) return;
    this.setState({ waiting: true });
    const stop = onArt(() => {
      if (!ready(step)) return;
      stop();
      this.setState({ waiting: false }, fn);
    });
  }
  go = (step: number, keepList = false, tab: State['tab'] = 'landmarks') => this.whenReady(step, () => {
    this.setState((o) => {
      const forward = o.step === step - 1, dive = isDay(step) && forward;
      const dusk = isNight(step) && forward;
      if (dusk) this.later(() => this.setState({ dusk: false }), 620);
      return { step, live: true, pick: null, via: null, touched: false, dusk, dive, tab, pace: dive ? Math.max(0.45, 1 - Math.max(0, o.tug ?? 0) / this.exit()) ** 0.7 : 1, tug: null, tool: null, list: keepList && o.list };
    });
  });
  /** How far the passport travels before its top edge has left the screen. */
  private exit() { const f = fit(this.state.vw, this.state.vh, this.state.notch); return f.h - f.bookTop + 12; }
  view(): View { return isNight(this.state.step) ? 'food' : this.state.tab; }
  spots() { return this.cities[this.state.step >= STEP.yokohamaDay ? 1 : 0][this.view()]; }
  /** The three tabs. Landmarks and places are by day, food is by night. */
  show = (view: View) => {
    const { step, list } = this.state, day = isNight(step) ? step - 1 : step;
    if (view === this.view()) return;
    if (view === 'food') this.go(day + 1, true); else if (step !== day) this.go(day, true, view); else this.setState({ live: true, tab: view, pick: null, via: null, touched: false, list });
  };
  next = () => {
    const { step, ink, pick, waiting } = this.state;
    if (waiting) return;
    if (step === STEP.ticket) return this.tear();
    if (step === STEP.stampTokyo && ink.tokyo !== 'yes') return this.press();
    if (step === STEP.stampYokohama && ink.yokohama !== 'yes') return this.press();
    if (step === STEP.home) return this.setState({ sheet: true, live: true });
    // The landmarks are a tour. Places and food are for browsing: the button goes on with the story unless she has opened one.
    if ((isDay(step) || isNight(step)) && (pick || this.view() === 'landmarks') && (pick ?? 0) < this.spots().length) return this.fly((pick ?? 0) + 1);
    if (isDay(step) && this.state.tab === 'landmarks') return this.show('places');
    this.go(step + 1);
  };
  back = () => {
    const { step, pick } = this.state;
    if (pick) return this.fly(pick > 1 ? pick - 1 : null);
    if (isDay(step) && this.state.tab === 'places') return this.show('landmarks');
    this.go(step - 1, false, isNight(step) ? 'places' : 'landmarks');
  };

  // ------------------------------------------------------------ the ticket stub
  /** By hand the tip is already flying off. Otherwise the paper first has to tear by itself. */
  tear(byHand = false) {
    if (this.state.torn) return;
    this.setState({ torn: true, live: true, wide: false });
    this.later(() => this.whenReady(STEP.orbit, () => {
      this.go(STEP.orbit);
      this.later(() => this.setState({ wide: true }), 550);
    }), byHand ? 420 : 1000);
  }

  // ------------------------------------------------------------ the wooden stamp: tap it, or drag it onto the page
  city(): CityKey { return this.state.step >= STEP.stampYokohama ? 'yokohama' : 'tokyo'; }
  private press() {
    const city = this.city(), put = (v: Ink) => this.setState((o) => ({ ink: { ...o.ink, [city]: v } }));
    if (this.state.ink[city] !== 'no') return;
    this.setState({ live: true });
    put('down');
    this.later(() => { put('inked'); navigator.vibrate?.(20); }, 420);
    this.later(() => put('yes'), 720);
  }
  toolDown = (e: PointerEvent) => {
    e.stopPropagation();
    if (this.state.ink[this.city()] !== 'no') return;
    this.dragged = false;
    this.hold = { x: e.clientX, y: e.clientY, k: scaleOf((e.currentTarget as Element).parentElement!, 346), moved: false, over: false };
    capture(e);
  };
  toolMove = (e: PointerEvent) => {
    const h = this.hold;
    if (!h) return;
    const dx = (e.clientX - h.x) / h.k, dy = (e.clientY - h.y) / h.k;
    if (!h.moved && Math.hypot(dx, dy) < 7) return;
    h.moved = true;
    const [rx, ry] = MARK[this.city()].rest;
    h.over = Math.hypot(dx + rx, dy + ry) < 120;
    this.setState({ live: true, tool: { dx, dy, over: h.over } });
  };
  toolUp = (e: PointerEvent) => {
    e.stopPropagation();
    const h = this.hold;
    this.hold = null;
    this.dragged = !!h?.moved;
    if (!h?.moved) return;
    this.setState({ tool: null });
    if (h.over) this.press();
  };
  toolTap = () => { if (this.dragged) this.dragged = false; else this.press(); };

  // ------------------------------------------------------------ the stamped passport slides down with the finger
  tugDown = (e: PointerEvent) => {
    if (!isStampStep(this.state.step) || this.state.ink[this.city()] !== 'yes') return;
    this.tugged = { y: e.clientY, k: scaleOf(e.currentTarget as Element, 346), t: performance.now(), dy: 0 };
    capture(e);
  };
  tugMove = (e: PointerEvent) => {
    const g = this.tugged;
    if (!g) return;
    const d = (e.clientY - g.y) / g.k;
    g.dy = d < 0 ? d * 0.15 : d;
    this.setState({ live: true, tug: g.dy });
  };
  tugUp = () => {
    const g = this.tugged;
    this.tugged = null;
    if (!g) return;
    const go = g.dy > 90 || (g.dy > 32 && performance.now() - g.t < 260);
    if (go && ready(this.state.step + 1)) return this.go(this.state.step + 1);
    this.setState({ tug: null });
    if (go) this.go(this.state.step + 1);
  };

  // ------------------------------------------------------------ the city camera
  /** Go to a place. From one place to another the camera lifts, travels, then comes down. */
  fly = (n: number | null) => {
    const from = this.state.pick, via = from && n && from !== n ? from : null, id = ++this.trip;
    this.setState({ live: true, touched: true, pick: n, via });
    if (via) this.later(() => { if (this.trip === id) this.setState({ via: null }); }, 600);
  };
  zoomOut = () => this.setState((o) => ({ live: true, touched: true, via: null, ...(o.pick ? { pick: null } : { list: false }) }));
  setList = (list: boolean) => this.setState({ live: true, touched: true, list });

  // ------------------------------------------------------------ flight codes
  closeSheet = () => this.setState({ sheet: false, live: true });
  copy = async (i: number, code: string) => {
    let copyOk = false;
    try { await navigator.clipboard.writeText(code); copyOk = true; } catch {
      const t = document.createElement('textarea');
      t.value = code;
      document.body.append(t);
      t.select();
      copyOk = document.execCommand('copy');
      t.remove();
    }
    this.setState({ copied: i, copyOk });
    this.timers.push(window.setTimeout(() => this.setState((o) => (o.copied === i ? { copied: null } : null)), 2200));
  };

  private cta() {
    const { step, pick, waiting } = this.state;
    if (waiting) return 'One moment';
    const spots = isDay(step) || isNight(step) ? this.spots() : [], n = pick ?? 0;
    if (n < spots.length && (n || this.view() === 'landmarks')) { const q = spots[n]; return (n ? 'Next, ' : 'First, ') + (('short' in q && q.short) || q.name); }
    return isDay(step) && this.state.tab === 'landmarks' ? 'Now, your places' : LABEL[step];
  }

  render() {
    const s = this.state, { step } = s, { trip, preview } = this.props, f = fit(s.vw, s.vh, s.notch), { tr } = this;
    // How far the dive has come: 0 behind the passport, a little while it is pulled, 1 on the map.
    const shot = s.live ? 0 : Number(preview.dive ?? 0), tug = shot ? 330 : s.tug, down = Math.max(0, tug ?? 0);
    // Pulling flies the whole way: by the time the passport is four fifths down, the drawn map is there.
    const exit = f.h - f.bookTop + 12, part = Math.min(1, down / (exit * 0.8)), pulled = shot || part * part * (3 - 2 * part), pace = s.pace;
    const falling = (e: number) => (tug !== null ? 'none' : e === 1 ? `transform ${(DIVE.fall * pace).toFixed(2)}s ${pace < 1 ? 'cubic-bezier(.3,.2,.25,1)' : 'cubic-bezier(.5,.02,.2,1)'}` : `transform .7s ${EASE}`);
    const bookUp = step === STEP.passport || isStampStep(step), night = isNight(step);
    const dark = night || (step >= STEP.orbit && step <= STEP.stampTokyo) || step === STEP.stampYokohama || step === STEP.home;
    const artBox = { width: ART.w, height: ART.h, transform: `translate(${f.x.toFixed(2)}px, ${f.y.toFixed(2)}px) scale(${f.m.toFixed(5)})` };
    const barHidden = s.torn && step < STEP.orbit, hasCta = step !== STEP.ticket && !isStampStep(step);

    return (
      <main class="stage" style={{ width: f.w, height: f.h, left: (s.vw - f.w * f.k) / 2, top: (s.vh - f.h * f.k) / 2, transform: `scale(${f.k})` }}>
        <Orbit s={s} tr={tr} fit={f} box={artBox} down={down} pulled={pulled} falling={falling} />
        {step <= STEP.orbit && <Printer app={this} s={s} tr={tr} fit={f} trip={trip} pull={Number(preview.pull ?? 0) / 100} />}
        {this.cities.map((c, i) => <CityMap key={c.key} app={this} s={s} tr={tr} fit={f} city={c} index={i} tug={tug} down={down} pulled={pulled} falling={falling} />)}

        {/* Night falls behind the passport */}
        <div class="dim" style={{
          opacity: bookUp ? Math.max(0, 1 - down / (exit * 0.4)) : 0, visibility: bookUp ? 'visible' : 'hidden',
          transition: tr(tug !== null ? 'none' : bookUp ? 'opacity .6s, visibility 0s' : 'opacity .5s, visibility 0s .5s'),
        }} />
        {step >= STEP.orbit && step <= STEP.yokohamaNight && <Passport app={this} s={s} tr={tr} fit={f} trip={trip} tug={tug} down={down} exit={exit} pace={pace} />}
        {step >= STEP.yokohamaNight && <Home s={s} tr={tr} fit={f} trip={trip} />}

        <nav class="bar" inert={s.sheet} style={{
          animation: s.live && !isCalm() && s.dive && isDay(step) ? `arrive .45s ${(DIVE.book * pace - 0.15).toFixed(2)}s both` : 'none',
          opacity: barHidden ? 0 : 1, visibility: barHidden ? 'hidden' : 'visible',
        }}>
          {step >= STEP.tokyoDay && (
            <button type="button" class="bar-back" onClick={this.back} aria-label="Go back" style={{ background: night ? 'rgba(255,255,255,.16)' : dark ? 'rgba(255,255,255,.18)' : 'rgba(118,118,128,.16)', color: dark ? '#FFFFFF' : '#1C1C1E' }}>
              <svg aria-hidden="true" width="20" height="20" viewBox="0 0 20 20"><path d="M12.5 3.5 L6 10 L12.5 16.5" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" /></svg>
            </button>
          )}
          {hasCta && <button type="button" class="bar-next" onClick={this.next} aria-busy={s.waiting} style={{ background: dark ? '#FFFFFF' : '#1C1C1E', color: dark ? '#1C1C1E' : '#FFFFFF' }}>{this.cta()}</button>}
        </nav>
        {step === STEP.home && <FlightySheet app={this} s={s} tr={tr} codes={[trip.there.code, trip.home.code]} />}
      </main>
    );
  }
}
