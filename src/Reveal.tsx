import { Component } from 'preact';
import { arrive, onArrival, onArt, poised, ready, rescue, startLoading, stir, warm } from './art';
import { dressBars, shrinkBar } from './bars';
import { ART, citiesFor, fit, type City, type CityKey, type View } from './geo';
import { capture, CHECK, CROSSING, isCalm, NIGHTFALL, OPENS, PRINT, PULL, RETURN, scaleOf } from './motion';
import { asks, Check } from './scenes/Check';
import { CityMap } from './scenes/CityMap';
import { FlightySheet } from './scenes/FlightySheet';
import { Home } from './scenes/Home';
import { Orbit } from './scenes/Orbit';
import { MARK, Passport } from './scenes/Passport';
import { Printer } from './scenes/Printer';
import { ReturnTicket } from './scenes/ReturnTicket';
import type { Trip } from './trip';

// The story, one step at a time.
export const STEP = {
  printer: 0, ticket: 1, orbit: 2, passport: 3,
  stampTokyo: 4, tokyoDay: 5, tokyoNight: 6,
  stampYokohama: 7, yokohamaDay: 8, yokohamaNight: 9, itinerary: 10, ticketHome: 11, home: 12,
} as const;
export const isStampStep = (s: number) => s === STEP.stampTokyo || s === STEP.stampYokohama;
export const isNight = (s: number) => s === STEP.tokyoNight || s === STEP.yokohamaNight;
const isDay = (s: number) => s === STEP.tokyoDay || s === STEP.yokohamaDay;

/** no: not yet. up: raised to strike. down: coming down. inked: it has hit the page. yes: the stamp has left. */
export type Ink = 'no' | 'up' | 'down' | 'inked' | 'yes';
export interface Preview { start?: string; pull?: string; sheet?: string; spot?: string; tab?: string; ink?: string; notch?: string }

export interface State {
  step: number;
  /** False only for a scene opened directly: nothing has moved yet, so nothing animates. */
  live: boolean;
  waiting: boolean;
  vw: number; vh: number; notch: number;
  /** She has said that it is her: the itinerary is gone, and the printer may start. */
  met: boolean;
  // ticket
  torn: boolean;
  /** Looking the ticket over. 0: it is printing. 1: its left side. 2: the highlighter circles where and when. 3: the tip, ready to tear. */
  look: 0 | 1 | 2 | 3;
  /** The orbit camera: close over Seoul, or pulled back. */
  wide: boolean;
  /** The plane has landed, and the passport looks up from the foot of the screen. */
  arrived: boolean;
  // passport
  ink: Record<CityKey, Ink>;
  tool: { dx: number; dy: number; over: boolean } | null;
  tug: number | null;
  /** Freshly stamped: the passport is about to go down by itself. */
  auto: boolean;
  /** How long the passport takes to leave against its full time: shorter when she has already pulled part of the way. */
  pace: number;
  // city
  /** The camera is falling, or has just fallen, into the city. */
  dive: boolean;
  /** The passport has just been pulled off the map. */
  shown: boolean;
  /** Day is becoming night, or night day. */
  turning: boolean;
  tab: 'landmarks' | 'places';
  pick: number | null; via: number | null; touched: boolean;
  /** The ticket home. 0: still left of the screen. 1: it slides in. 2: close up, with the circles. 3: it slides out. */
  leg: 0 | 1 | 2 | 3;
  // home
  sheet: boolean; copied: number | null; copyOk: boolean;
}
interface Props { trip: Trip; preview: Preview }

const HOME_KEY = 'ticket:home';
const THEME = ['#FFFFFF', '#FFFFFF', '#03060F', '#03060F', '#03060F', '#F7F3EA', '#0E1226', '#03060F', '#F7F3EA', '#0A1730', '#F7F3EA', '#F7F3EA', '#F7F3EA'];
/** How long each scene moves after it opens, ms. Meanwhile nothing is fetched or decoded that can wait. */
const MOVES = [0, 5200, 5200, 2200, 1200, 1800, 2000, 2200, 1800, 2000, 1000, 7000, 1000];
const LABEL = ['', 'Tear it for me', '', '', '', 'Time to eat!', 'Next stop: Yokohama', '', 'Time to eat!', 'See the full itinerary', 'See the flight home', '', 'Add to Flighty'];

const inkAt = (step: number, now = true): State['ink'] => {
  const at = (s: number): Ink => (step > s || (step === s && now) ? 'yes' : 'no');
  return { tokyo: at(STEP.stampTokyo), yokohama: at(STEP.stampYokohama) };
};

export const Chevron = () => <svg aria-hidden="true" width="20" height="20" viewBox="0 0 20 20"><path d="M12.5 3.5 L6 10 L12.5 16.5" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" /></svg>;

export class Reveal extends Component<Props, State> {
  cities: City[] = citiesFor(this.props.trip);
  private timers: number[] = [];
  private trip = 0;
  private stopArt?: () => void;
  private stopBar?: () => void;
  /** Set while a step waits for its pictures. */
  private stopWait?: () => void;
  private stopWatch?: () => void;
  /** Counts where she asked to go: only the latest counts. */
  private wish = 0;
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
    this.state = {
      step, live: false, waiting: false, vw: innerWidth, vh: innerHeight, notch: Number(p.notch ?? 0),
      met: step > STEP.printer || !asks(props.trip), torn: false, wide: true, arrived: step >= STEP.orbit, look: step ? 3 : 0,
      ink: inkAt(step, p.ink !== 'no'), tool: null, tug: null, auto: false, pace: 1,
      dive: false, shown: false, turning: false, tab: p.tab === 'places' ? 'places' : 'landmarks', pick: Number(p.spot ?? 0) || null, via: null, touched: false, leg: step > STEP.ticketHome ? 3 : 0,
      sheet: p.sheet === 'open', copied: null, copyOk: false,
    };
  }

  componentDidMount() {
    this.notchProbe.style.cssText = 'position:fixed;top:0;height:env(safe-area-inset-top);visibility:hidden';
    document.body.append(this.notchProbe);
    this.stopBar = shrinkBar();
    this.measure();
    addEventListener('resize', this.measure);
    addEventListener('keydown', this.onKey);
    this.stopArt = onArt(() => this.forceUpdate());
    startLoading(this.state.step);
    this.dress();
    this.print();
    if (this.state.step === STEP.ticketHome) this.lookOverReturn();
  }
  componentWillUnmount() {
    removeEventListener('resize', this.measure);
    removeEventListener('keydown', this.onKey);
    document.removeEventListener('visibilitychange', this.print);
    this.stopArt?.();
    this.stopBar?.();
    this.stopWait?.();
    this.stopWatch?.();
    this.timers.forEach(clearTimeout);
    this.notchProbe.remove();
  }
  componentDidUpdate(_: Props, was: State) {
    const now = this.state;
    if (was.pick !== now.pick || was.tab !== now.tab || (was.ink !== now.ink && now.auto)) stir(1500);
    if (was.step === now.step) return;
    // Once it is up, the passport opens by itself. A tap opens it sooner.
    if (was.step === STEP.orbit && this.state.step === STEP.passport) this.later(() => { if (this.state.step === STEP.passport) this.next(); }, OPENS * 1000);
    if (this.state.step === STEP.ticketHome) this.lookOverReturn();
    this.dress();
    stir(MOVES[this.state.step]);
    arrive(this.state.step);
    // The passport comes up by itself after the flight, and no tap says that she waits for it. So the next scene is watched from here.
    this.stopWatch?.();
    this.stopWatch = rescue(now.step + 1, now.step === STEP.orbit ? 2500 : MOVES[now.step] + 1500);
    warm(this.state.step + 1);
    try { if (this.state.step === STEP.home) sessionStorage.setItem(HOME_KEY, '1'); else sessionStorage.removeItem(HOME_KEY); } catch { /* private mode */ }
  }
  private measure = () => {
    const notch = this.props.preview.notch ? Number(this.props.preview.notch) : this.notchProbe.offsetHeight;
    this.setState({ vw: innerWidth, vh: innerHeight, notch });
  };
  private onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && this.state.sheet) this.closeSheet(); };
  /** The phone's own bars take the scene's colour. */
  private dress() { dressBars(this.state.step); }

  // ------------------------------------------------------------ moving through the story
  tr = (v: string) => (this.state.live && !isCalm() ? v : 'none');
  private later(fn: () => void, ms: number) { this.timers.push(window.setTimeout(fn, isCalm() ? 0 : ms)); }
  /** Run now if the scene's pictures are here, otherwise as soon as they are. Only her latest choice waits. */
  private whenReady(step: number, fn: () => void) {
    this.stopWaiting();
    if (ready(step)) return fn();
    this.setState({ waiting: true });
    const calm = rescue(step), off = onArrival(() => {
      if (!ready(step)) return;
      this.stopWaiting();
      fn();
    });
    this.stopWait = () => { calm(); off(); };
  }
  /** She went somewhere else meanwhile: do not pull her away from it when the pictures arrive. */
  private stopWaiting() {
    this.wish++;
    if (!this.stopWait) return;
    this.stopWait();
    this.stopWait = undefined;
    this.setState({ waiting: false });
  }
  go = (step: number, tab: State['tab'] = 'landmarks') => this.whenReady(step, () => {
    const from = this.state.step, id = ++this.wish;
    // Day turns into night, or night into day, only once the other map is decoded. Otherwise it would pop up half way through.
    const other = (isNight(step) && step === from + 1) || (isDay(step) && step === from - 1) ? (isNight(step) ? step : step === STEP.tokyoDay ? STEP.passport : STEP.stampYokohama) : 0;
    if (other && !isCalm()) void poised(other).then(() => { if (this.wish === id && this.state.step === from) this.enter(step, tab); });
    else this.enter(step, tab);
  });
  private enter(step: number, tab: State['tab']) {
    this.setState((o) => {
      const forward = o.step === step - 1, shown = isDay(step) && forward;
      // The fall is over before the passport can be stamped. On the map itself it must be gone, or the camera stays where the
      // fall ended and never moves to the middle of the pins she looks at.
      const dive = forward && (step === STEP.passport || step === STEP.stampYokohama || (o.dive && step === STEP.stampTokyo));
      const turning = (isNight(step) && forward) || (isDay(step) && o.step === step + 1);
      if (turning) this.later(() => this.setState({ turning: false }), NIGHTFALL * 1000);
      return { step, live: true, leg: step === STEP.ticketHome ? 0 : o.leg, pick: null, via: null, touched: false, turning, dive, shown, tab, pace: shown ? Math.max(0.45, 1 - Math.max(0, o.tug ?? 0) / this.exit()) ** 0.7 : 1, tug: null, auto: false, tool: null };
    });
  }
  /** The ticket prints by itself, a moment after the page opens, and not before she is looking at it. */
  private print = () => {
    document.removeEventListener('visibilitychange', this.print);
    if (this.state.step !== STEP.printer || !this.state.met) return;
    if (document.hidden) return document.addEventListener('visibilitychange', this.print);
    this.later(() => { if (this.state.step === STEP.printer) this.next(); }, PRINT.wait * 1000);
  };
  /** It is her. The itinerary goes up, and then the printing begins. */
  confirm = () => {
    if (this.state.met) return;
    this.setState({ met: true, live: true });
    stir((CHECK.lift + PRINT.wait) * 1000);
    this.later(this.print, CHECK.lift * 1000);
  };
  /** Back to the first page, as if the ticket had never been printed. */
  restart = () => {
    this.stopWaiting();
    this.timers.forEach(clearTimeout);
    this.timers = [];
    this.trip++;
    this.setState({
      step: STEP.printer, live: false, met: !asks(this.props.trip), torn: false, wide: true, arrived: false, look: 0, ink: inkAt(STEP.printer), tool: null, tug: null, auto: false, pace: 1,
      dive: false, shown: false, turning: false, tab: 'landmarks', pick: null, via: null, touched: false, sheet: false, copied: null,
    }, this.print);
  };
  /** How far the passport travels before its top edge has left the screen. */
  private exit() { const f = fit(this.state.vw, this.state.vh, this.state.notch); return f.h - f.bookTop + 12; }
  view(): View { return isNight(this.state.step) ? 'food' : this.state.tab; }
  spots() { return this.cities[this.state.step >= STEP.yokohamaDay ? 1 : 0][this.view()]; }
  /** The three tabs. Landmarks and places are by day, food is by night. */
  show = (view: View) => {
    const { step } = this.state, day = isNight(step) ? step - 1 : step;
    if (view === this.view()) return this.stopWaiting();
    if (view === 'food') this.go(day + 1); else if (step !== day) this.go(day, view); else { this.stopWaiting(); this.setState({ live: true, tab: view, pick: null, via: null, touched: false }); }
  };
  next = () => {
    const { step, ink, waiting } = this.state;
    if (waiting) return;
    if (!this.state.met) return this.confirm();
    if (step === STEP.printer) { this.go(STEP.ticket); return this.lookOver(); }
    if (step === STEP.ticket) return this.state.look < 3 ? this.seen() : this.tear();
    if (step === STEP.orbit && !this.state.arrived) return;
    if (step === STEP.stampTokyo && ink.tokyo !== 'yes') return this.press();
    if (step === STEP.stampYokohama && ink.yokohama !== 'yes') return this.press();
    if (step === STEP.ticketHome) return this.sawReturn();
    if (step === STEP.home) return this.setState({ sheet: true, live: true });
    // Over the whole map the button leads on: landmarks, places, food, and then the next part of the trip.
    if (isDay(step) && this.state.tab === 'landmarks') return this.show('places');
    this.go(step + 1);
  };
  back = () => {
    const { step, pick } = this.state;
    if (pick) return this.zoomOut();
    // The ticket goes by on its own, so going back passes over it.
    if (step === STEP.home) return this.go(STEP.itinerary);
    if (isDay(step) && this.state.tab === 'places') return this.show('landmarks');
    this.go(step - 1, isNight(step) ? 'places' : 'landmarks');
  };

  // ------------------------------------------------------------ the ticket stub
  private lookOver() {
    const to = (look: 1 | 2 | 3, at: number) => this.later(() => this.setState((o) => (o.look < look ? { look } : null)), at * 1000);
    to(1, PRINT.left); to(2, PRINT.pen); to(3, PRINT.right);
  }
  /** A tap goes straight to the tip. */
  seen = () => { if (this.state.step === STEP.ticket && this.state.look < 3) this.setState({ look: 3 }); };
  /** The ticket home goes by on its own, with real time to read it also when nothing may move. */
  private lookOverReturn() {
    const id = ++this.trip, to = (leg: 1 | 2, at: number) => this.at(id, at, () => this.setState((o) => (o.leg < leg ? { leg, live: true } : null)));
    if (isCalm()) to(2, 0); else { to(1, RETURN.in); to(2, RETURN.close); }
    this.at(id, RETURN.out, this.sendOff);
  }
  private at(id: number, s: number, fn: () => void) { this.timers.push(window.setTimeout(() => { if (this.trip === id && this.state.step === STEP.ticketHome) fn(); }, s * 1000)); }
  /** It leaves, and the last page comes up as it does. */
  private sendOff = () => {
    if (this.state.leg === 3) return;
    const id = ++this.trip;
    this.setState({ leg: 3, live: true });
    this.at(id, isCalm() ? 0 : RETURN.slide * 0.7, () => this.go(STEP.home));
  };
  /** A tap goes straight to the circles, and from there on to the last page. */
  sawReturn = () => {
    if (this.state.step !== STEP.ticketHome || this.state.leg === 3) return;
    if (this.state.leg === 2) return this.sendOff();
    const id = ++this.trip;
    this.setState({ leg: 2, live: true });
    this.at(id, RETURN.out - RETURN.close, this.sendOff);
  };
  /** By hand the tip is already flying off. Otherwise the paper first has to tear by itself. */
  tear(byHand = false) {
    if (this.state.torn) return;
    this.setState({ torn: true, live: true, wide: false });
    this.later(() => this.whenReady(STEP.orbit, () => {
      this.go(STEP.orbit);
      this.later(() => this.setState({ wide: true }), CROSSING.wait * 1000);
      this.later(() => this.setState({ arrived: true }), (CROSSING.wait + CROSSING.passport) * 1000);
    }), byHand ? 420 : 1000);
  }

  // ------------------------------------------------------------ the wooden stamp: tap it, or drag it onto the page
  city(): CityKey { return this.state.step >= STEP.stampYokohama ? 'yokohama' : 'tokyo'; }
  private press() {
    const city = this.city(), { step } = this.state, put = (v: Ink) => this.setState((o) => ({ ink: { ...o.ink, [city]: v } }));
    if (this.state.ink[city] !== 'no') return;
    this.setState({ live: true, auto: true });
    // Up, then down hard. It stays for a beat after the blow.
    put('up');
    this.later(() => put('down'), 230);
    this.later(() => { put('inked'); navigator.vibrate?.([45, 30, 12]); }, 320);
    this.later(() => put('yes'), 640);
    // A moment to look at the mark, then on into the city. Taking hold of the passport stops this.
    this.timers.push(window.setTimeout(() => { if (this.state.auto && this.state.step === step) this.go(step + 1); }, 1650));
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
    this.setState({ auto: false });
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
    this.stopWaiting();
    const from = this.state.pick, via = from && n && from !== n ? from : null, id = ++this.trip;
    this.setState({ live: true, touched: true, pick: n, via });
    if (via) this.later(() => { if (this.trip === id) this.setState({ via: null }); }, 600);
  };
  zoomOut = () => this.setState(() => ({ live: true, touched: true, via: null, pick: null }));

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
    const { step, waiting } = this.state;
    if (waiting) return 'One moment';
    return isDay(step) && this.state.tab === 'landmarks' ? 'More places to explore' : LABEL[step];
  }

  render() {
    const s = this.state, { step } = s, { trip, preview } = this.props, f = fit(s.vw, s.vh, s.notch), { tr } = this;
    const tug = s.tug, down = Math.max(0, tug ?? 0), pace = s.pace, exit = f.h - f.bookTop + 12;
    const bookUp = step === STEP.passport || isStampStep(step), night = isNight(step);
    const dark = night || (step >= STEP.orbit && step <= STEP.stampTokyo) || step === STEP.stampYokohama;
    const artBox = { width: ART.w, height: ART.h, transform: `translate(${f.x.toFixed(2)}px, ${f.y.toFixed(2)}px) scale(${f.m.toFixed(5)})` };
    const barHidden = s.torn && step < STEP.orbit, hasCta = step !== STEP.printer && step !== STEP.ticket && step !== STEP.orbit && step !== STEP.passport && step !== STEP.ticketHome && !isStampStep(step);
    const turn = s.turning ? { transition: tr(`background ${NIGHTFALL}s ease-in-out, color ${NIGHTFALL}s ease-in-out`) } : {};

    return (
      <main class="stage" style={{ width: f.w, height: f.h, left: (s.vw - f.w * f.k) / 2, top: (s.vh - f.h * f.k) / 2, transform: `scale(${f.k})`, '--k': f.k, background: step >= STEP.itinerary ? THEME[step] : step <= STEP.ticket ? 'var(--first)' : undefined }}>
        <Orbit s={s} tr={tr} fit={f} box={artBox} trip={trip} focus={this.cities[0].focus} />
        {step <= STEP.orbit && <Printer app={this} s={s} tr={tr} fit={f} trip={trip} pull={Number(preview.pull ?? 0) / 100} />}
        {step === STEP.printer && asks(trip) && <Check app={this} s={s} tr={tr} fit={f} trip={trip} />}
        {this.cities.map((c, i) => <CityMap key={c.key} app={this} s={s} tr={tr} fit={f} city={c} days={trip.itinerary.map((d) => d.day)} index={i} />)}

        {/* The map darkens a little behind the passport, more where words stand on it */}
        <div class="dim" style={{
          opacity: bookUp ? Math.max(0, 1 - down / (exit * 0.7)) : 0, visibility: bookUp ? 'visible' : 'hidden',
          transition: tr(tug !== null ? 'none' : bookUp ? 'opacity 1.2s .2s, visibility 0s' : 'opacity .7s, visibility 0s .7s'),
        }} />
        {(step >= STEP.orbit || (step === STEP.ticket && s.look === 3)) && step <= STEP.yokohamaNight && <Passport app={this} s={s} tr={tr} fit={f} trip={trip} tug={tug} down={down} exit={exit} pace={pace} />}
        {step >= STEP.yokohamaNight && <Home app={this} s={s} tr={tr} fit={f} trip={trip} cities={this.cities} />}
        {step >= STEP.yokohamaNight && <ReturnTicket app={this} s={s} tr={tr} fit={f} trip={trip} />}

        <nav class="bar" inert={s.sheet} style={{
          animation: s.live && !isCalm() && s.shown ? `arrive .45s ${(PULL * pace * 0.7).toFixed(2)}s both` : 'none',
          opacity: barHidden ? 0 : 1, visibility: barHidden ? 'hidden' : 'visible',
        }}>
          {step === STEP.home && <button type="button" class="bar-again" onClick={this.back}>Back</button>}
          {hasCta && !s.pick && <button type="button" class="bar-next" onClick={this.next} aria-busy={s.waiting} style={{ ...turn, background: dark ? '#FFFFFF' : '#1C1C1E', color: dark ? '#1C1C1E' : '#FFFFFF' }}>{this.cta()}</button>}
        </nav>
        {step >= STEP.tokyoDay && step < STEP.home && step !== STEP.ticketHome && (
          <button type="button" class="back" inert={s.sheet} onClick={this.back} aria-label={s.pick ? 'Back to the whole map' : 'Go back'} style={{
            top: (isStampStep(step) ? Math.max(18, 54 - f.lift) : 62 - f.lift) - 1, ...turn, background: dark ? 'rgba(255,255,255,.18)' : step === STEP.itinerary ? 'rgba(118,118,128,.14)' : 'rgba(255,255,255,.72)', color: dark ? '#FFFFFF' : '#1C1C1E',
            animation: s.live && !isCalm() && s.shown ? `arrive .45s ${(PULL * pace * 0.7).toFixed(2)}s both` : 'none',
          }}><Chevron /></button>
        )}
        {step === STEP.home && <FlightySheet app={this} s={s} tr={tr} flights={[trip.there, trip.home]} />}
      </main>
    );
  }
}
