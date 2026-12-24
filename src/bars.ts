// The phone's own bars. In iPhone Safari they take the colour of the scene, and the address bar shrinks after one swipe up.

/** What each step of the story shows at the very top and bottom of the screen. Same order as STEP in Reveal. */
const EDGES: [top: string, bottom: string][] = [
  ['#F1F3F7', '#F1F3F7'], ['#F1F3F7', '#F1F3F7'], // printer, ticket
  ['#060E1A', '#0E2544'], // orbit
  ['#313238', '#313339'], ['#313238', '#313339'], // passport, Tokyo stamp
  ['#F6F2E8', '#CDC7B8'], ['#0F1428', '#232948'], // Tokyo by day, by night
  ['#303238', '#313338'], // Yokohama stamp
  ['#F5F1E8', '#C9C5B7'], ['#0B182A', '#1B324E'], // Yokohama by day, by night
  ['#F7F3EA', '#F7F3EA'], ['#F7F3EA', '#F7F3EA'], ['#F7F3EA', '#F7F3EA'], // the days, the ticket home, home
];
/** The pages before the flight follow the phone's light or dark mode. They are one flat colour, `--first` in index.html, so that
 *  the bars match them whichever part Safari looks at. The scenes after them look the same in both modes. */
const FIRST = 2, DARK = '#14161C', night = matchMedia('(prefers-color-scheme: dark)');
let now = 0;
night.addEventListener('change', () => { if (now < FIRST) dressBars(now); });

/** Safari colours its bars after a fixed element at the edge of the screen, and keeps the first colour it finds for as long
 *  as that element stays. So every scene gets two new strips. They are over 10px tall or Safari skips them, and masked, so
 *  nobody sees them. Where it does not look again, it shows the page's own background instead. */
export function dressBars(step: number) {
  now = step;
  const [top, bottom] = step < FIRST && night.matches ? [DARK, DARK] : EDGES[step] ?? EDGES[0], root = document.documentElement;
  document.querySelectorAll('meta[name=theme-color]').forEach((m) => m.setAttribute('content', top));
  root.style.colorScheme = step < FIRST ? '' : 'light';
  root.style.background = document.body.style.background = top;
  // The first two are in index.html, there before the app is.
  document.querySelectorAll('.edge').forEach((s) => s.remove());
  for (const [side, colour] of [['top', top], ['bottom', bottom]]) {
    const s = document.createElement('div');
    s.className = 'edge';
    s.ariaHidden = 'true';
    s.style.cssText = `${side}:0;background-color:${colour}`;
    document.body.append(s);
  }
}

/** Safari only shrinks its address bar when the page scrolls. So the page is long behind the stage, which stays where it is,
 *  and a swipe up scrolls it. As soon as the bar is small the page holds still again, so that nothing brings the bar back. */
export function shrinkBar() {
  const alone = (navigator as { standalone?: boolean }).standalone || matchMedia('(display-mode: standalone)').matches;
  if (!/iPhone|iPod/.test(navigator.userAgent) || alone) return () => {};
  const root = document.documentElement.classList, off = new AbortController(), { signal } = off;
  let least = innerHeight, wide = innerWidth, from: { x: number; y: number; up?: boolean } | null = null, misses = 0;
  root.add('long', 'roomy');
  const small = () => innerHeight > least + 25;
  const size = () => {
    if (innerWidth !== wide) { wide = innerWidth; least = innerHeight; }
    least = Math.min(least, innerHeight);
    root.toggle('roomy', !small() && misses < 2);
  };
  addEventListener('resize', size, { signal });
  addEventListener('touchstart', (e) => { from = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null; }, { signal, passive: true });
  // On a map or the ticket only a swipe straight up is the page's. Every other drag still belongs to them.
  addEventListener('touchmove', (e) => {
    if (!from || !root.contains('roomy')) return;
    const dx = e.touches[0].clientX - from.x, dy = e.touches[0].clientY - from.y;
    from.up ??= dy < 0 && -dy > Math.abs(dx) * 1.5;
    if (!from.up && e.cancelable && (e.target as Element).closest?.('.pan, .stub')) e.preventDefault();
  }, { signal, passive: false });
  // In a browser whose bar does not shrink, stop taking those swipes.
  addEventListener('touchend', () => {
    const at = scrollY;
    if (from?.up && at > 0) setTimeout(() => { if (!small()) { misses++; size(); } }, 900);
    from = null;
  }, { signal, passive: true });
  return () => { off.abort(); root.remove('long', 'roomy'); };
}
