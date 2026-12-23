export * from '../../scripts/isometric.js';
export { painter, roles, mix } from '../../scripts/paint.js';
export { composer } from '../../scripts/compose.js';
export const args = () => Object.fromEntries(process.argv.slice(2).map((a) => a.split('=')));
export const TOKENS = { light: { surface: '#ffffff', ink: '#161616' }, dark: { surface: '#101113', ink: '#ececec' } };
// Every example is drawn in a square frame of this size, in px.
export const SIZE = 720;
