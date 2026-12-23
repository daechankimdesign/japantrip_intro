import type { CityKey } from './geo';

const white = { text: '#FFFFFF', hair: 'rgba(255,255,255,.2)', line: 'rgba(255,255,255,.16)', track: 'rgba(255,255,255,.12)', thumb: 'rgba(255,255,255,.24)' };
/** The interface over each city by night. Tokyo is indigo; Yokohama leans to the blue of its harbour, like its map.
    `veil` is the dark behind the title and `glow` the light of the roads, which falls under the tiles. Both as "red,green,blue". */
export const NIGHT: Record<CityKey, typeof white & { card: string; glass: string; tile: string; veil: string; glow: string }> = {
  tokyo: { ...white, card: 'rgba(36,40,64,.8)', glass: 'rgba(36,40,64,.74)', tile: '#282C47', veil: '14,18,38', glow: '255,186,114' },
  yokohama: { ...white, card: 'rgba(24,46,70,.8)', glass: 'rgba(24,46,70,.74)', tile: '#1B344F', veil: '9,22,40', glow: '255,200,102' },
};
