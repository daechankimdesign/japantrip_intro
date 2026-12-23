/**
 * Colours for isometric drawings, resolved from three tokens: surface, ink and accent.
 * No dependencies.
 *
 * Every painted element gets plain hex fill and stroke attributes, so the SVG looks right in any
 * renderer, Figma, Inkscape and librsvg included. In 'web' mode a scoped <style> is added on top.
 * It rebuilds the same roles with CSS custom properties and color-mix(), so a browser page can
 * restyle the drawing by setting --iso-surface, --iso-ink and --iso-accent on the root. Renderers
 * that do not understand that CSS drop it and keep the hex attributes. 'flat' mode writes no
 * <style> at all, which is the safe choice for Figma import.
 */

const clamp = (v) => Math.min(1, Math.max(0, v));
const toLinear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const toGamma = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);

function parseHex(hex) {
  let h = hex.replace('#', '').trim();
  if (h.length === 3) h = [...h].map((c) => c + c).join('');
  if (!/^[0-9a-f]{6}$/i.test(h)) throw new Error(`paint: expected a hex colour like #1a1a1a, got ${hex}`);
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
}

function toOklab(hex) {
  const [r, g, b] = parseHex(hex).map(toLinear);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

function fromOklab([L, A, B]) {
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3;
  const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3;
  const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
  const rgb = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
  return '#' + rgb.map((c) => Math.round(clamp(toGamma(clamp(c))) * 255).toString(16).padStart(2, '0')).join('');
}

/** The same mix as CSS color-mix(in oklab, a, b t), with t from 0 to 1. */
export function mix(a, b, t) {
  const [p, q] = [toOklab(a), toOklab(b)];
  return fromOklab(p.map((v, i) => v + (q[i] - v) * t));
}

/** Perceived lightness of a hex colour, from 0 (black) to 1 (white). */
export const lightness = (hex) => toOklab(hex)[0];

/**
 * How much of the ink (or accent) each role mixes into the surface. On a light surface the top
 * stays the surface and the side faces darken. On a dark surface the order flips toward the ink,
 * so the top is still the lightest face and the drawing still reads as lit from above.
 */
export const RECIPES = {
  light: {
    off: { top: 0, left: 0.03, right: 0.07, edge: 0.32, etch: 0.16 },
    on: { top: 0.08, left: 0.16, right: 0.26, etch: 0.5 },
    name: 0.55,
  },
  dark: {
    off: { top: 0.12, left: 0.08, right: 0.05, edge: 0.42, etch: 0.24 },
    on: { top: 0.32, left: 0.22, right: 0.13, etch: 0.55 },
    name: 0.6,
  },
};

/**
 * The colour of every role, from the project's three tokens. `scheme` defaults to 'dark' when the
 * surface is dark.
 *
 * @param {{ surface?: string, ink?: string, accent?: string, scheme?: 'light' | 'dark' }} [tokens]
 */
export function roles({ surface = '#ffffff', ink = '#171717', accent, scheme } = {}) {
  accent ??= ink;
  scheme ??= lightness(surface) < 0.5 ? 'dark' : 'light';
  const r = RECIPES[scheme];
  const off = Object.fromEntries(Object.entries(r.off).map(([k, t]) => [k, mix(surface, ink, t)]));
  // Detail on a tinted part mixes toward the accent too, so it stays visible on the darker faces.
  const on = {
    ...Object.fromEntries(Object.entries(r.on).map(([k, t]) => [k, mix(surface, accent, t)])),
    edge: accent,
  };
  return { scheme, surface, ink, accent, off, on, name: mix(surface, ink, r.name), value: ink };
}

/**
 * What each kind of element paints. `fill` and `stroke` name roles, `null` means none.
 * 'face-left' and 'face-right' are filled and outlined, for tube caps and small panels.
 * 'halo' is the one stroke wider than 1: it paints the surface colour, so it reads as a gap, not a line.
 */
const KINDS = {
  top: { fill: 'top', stroke: 'edge' },
  // Fill only, in the top role: for lofted shapes built from slices, where each slice is a fill
  // and only some of them keep an outline.
  'top-fill': { fill: 'top', stroke: null },
  left: { fill: 'left', stroke: null },
  right: { fill: 'right', stroke: null },
  'face-left': { fill: 'left', stroke: 'edge' },
  'face-right': { fill: 'right', stroke: 'edge' },
  edges: { fill: null, stroke: 'edge' },
  etch: { fill: null, stroke: 'etch' },
  light: { fill: 'light', stroke: null },
  leader: { fill: null, stroke: 'edge' },
  // Drawn under a leader where it crosses other lines: a band of surface colour that opens a gap.
  halo: { fill: null, stroke: 'surface', width: 2.5 },
  anchor: { fill: 'surface', stroke: 'edge' },
  name: { fill: 'name', stroke: null },
  value: { fill: 'value', stroke: null },
};

/**
 * Writes the attributes of every element, and the root, for one drawing.
 *
 * @param {{ roles: ReturnType<typeof roles>, mode?: 'web' | 'flat', scope?: string, font?: string, fontSize?: number }} options
 *   `scope` prefixes every id and every CSS selector, so two drawings on one page never share a
 *   clip path or a style. Give each drawing its own.
 */
export function painter({ roles: palette, mode = 'web', scope = 'iso', font = 'system-ui, sans-serif', fontSize = 11 }) {
  if (!/^[a-z][a-z0-9-]*$/i.test(scope)) throw new Error(`paint: scope must be a CSS-safe name, got ${scope}`);
  const colour = (role, state) => {
    if (role === 'surface' || role === 'name' || role === 'value') return palette[role];
    // A ghost is drawn as dashed lines only, to show what stands in front of something the
    // viewer needs to see. 'ghost-on' keeps the accent for ghosts that carry data.
    if (state === 'ghost' || state === 'ghost-on') {
      if (role === 'light') return palette.accent;
      return state === 'ghost-on' ? palette.accent : palette.off.edge;
    }
    if (role === 'light') return state === 'off' ? palette.off.etch : palette.accent;
    return (state === 'off' ? palette.off : palette.on)[role];
  };

  /**
   * The attributes for one element. `state` is 'off', 'on' (shows data), 'partial' (on, with a
   * dashed top), or 'ghost' / 'ghost-on' (no fill, dashed edges: a cutaway that shows what is
   * behind it).
   */
  function attrs(kind, state = 'off') {
    const spec = KINDS[kind];
    if (!spec) throw new Error(`paint: unknown kind ${kind}`);
    const ghost = state === 'ghost' || state === 'ghost-on';
    if (ghost) {
      // Faces vanish; edges, tops and detail become dashed lines.
      if (kind === 'left' || kind === 'right') return 'fill="none"';
      if (kind === 'light') return `fill="${palette.accent}"`;
      const dash = kind === 'etch' ? '' : ' stroke-dasharray="3 2"';
      return `fill="none" stroke="${kind === 'etch' ? palette.off.etch : colour('edge', state)}"${dash}${mode === 'web' ? ` class="${kind} ${state}"` : ''}`;
    }
    const out = [`fill="${spec.fill ? colour(spec.fill, state) : 'none'}"`];
    if (spec.stroke) out.push(`stroke="${colour(spec.stroke, state)}"`);
    if (spec.width) out.push(`stroke-width="${spec.width}"`);
    if (state === 'partial' && kind === 'top') out.push('stroke-dasharray="2.5 2.5"');
    if (mode === 'web') out.push(`class="${kind}${state === 'off' ? '' : ' ' + state}"`);
    return out.join(' ');
  }

  /** The prefixed id, and the url() that points to it. */
  const id = (name) => `${scope}-${name}`;
  const url = (name) => `url(#${id(name)})`;

  /** Attributes for the root <svg>. `data-surface` tells sheet.mjs what to paint behind it. */
  const root = () =>
    [
      `class="${scope}"`,
      `data-surface="${palette.surface}"`,
      `data-scheme="${palette.scheme}"`,
      'stroke-width="1" stroke-linecap="round" stroke-linejoin="miter"',
      `font-family="${font}" font-size="${fontSize}"`,
    ].join(' ');

  /** The scoped <style> for 'web' mode, or nothing for 'flat'. */
  function style() {
    if (mode === 'flat') return '';
    const r = RECIPES[palette.scheme];
    const m = (from, to, t) => (t === 0 ? `var(${from})` : `color-mix(in oklab, var(${from}), var(${to}) ${+(t * 100).toFixed(1)}%)`);
    const s = `.${scope}`;
    return `<style>
  ${s} {
    --iso-surface: ${palette.surface}; --iso-ink: ${palette.ink}; --iso-accent: ${palette.accent};
    --iso-top: ${m('--iso-surface', '--iso-ink', r.off.top)};
    --iso-left: ${m('--iso-surface', '--iso-ink', r.off.left)};
    --iso-right: ${m('--iso-surface', '--iso-ink', r.off.right)};
    --iso-edge: ${m('--iso-surface', '--iso-ink', r.off.edge)};
    --iso-etch: ${m('--iso-surface', '--iso-ink', r.off.etch)};
    --iso-light: var(--iso-etch);
  }
  ${s} .on, ${s} .partial {
    --iso-top: ${m('--iso-surface', '--iso-accent', r.on.top)};
    --iso-left: ${m('--iso-surface', '--iso-accent', r.on.left)};
    --iso-right: ${m('--iso-surface', '--iso-accent', r.on.right)};
    --iso-edge: var(--iso-accent);
    --iso-etch: ${m('--iso-surface', '--iso-accent', r.on.etch)};
    --iso-light: var(--iso-accent);
  }
  ${s} .top { fill: var(--iso-top); stroke: var(--iso-edge); }
  ${s} .top-fill { fill: var(--iso-top); }
  ${s} .left { fill: var(--iso-left); }
  ${s} .right { fill: var(--iso-right); }
  ${s} .face-left { fill: var(--iso-left); stroke: var(--iso-edge); }
  ${s} .face-right { fill: var(--iso-right); stroke: var(--iso-edge); }
  ${s} .edges, ${s} .leader { fill: none; stroke: var(--iso-edge); }
  ${s} .halo { fill: none; stroke: var(--iso-surface); }
  ${s} .ghost, ${s} .ghost-on { fill: none; }
  ${s} .ghost:not(.etch) { stroke: var(--iso-edge); stroke-dasharray: 3 2; }
  ${s} .ghost-on:not(.etch) { stroke: var(--iso-accent); stroke-dasharray: 3 2; }
  ${s} .etch { fill: none; stroke: var(--iso-etch); }
  ${s} .light { fill: var(--iso-light); }
  ${s} .anchor { fill: var(--iso-surface); stroke: var(--iso-edge); }
  ${s} .name { fill: ${m('--iso-surface', '--iso-ink', r.name)}; }
  ${s} .value { fill: var(--iso-ink); font-variant-numeric: tabular-nums; }
</style>`;
  }

  return { attrs, id, url, root, style, mode, scope, roles: palette };
}
