import type { ComponentChildren } from 'preact';
import { art } from '../art';

/** Narita from above, framed like the photos on the city maps. Terminal 3, where Jeju Air leaves from, is the orange one:
    it stands at 67% across and 45% down the picture. */
export function Narita({ terminal, height, children }: { terminal?: string; height: number; children?: ComponentChildren }) {
  const at = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`Narita International Airport ${terminal ?? ''}`.trim())}`;
  return (
    <div class="airport">
      <div class="airport-map" style={{ height }}>
        <img src={art('narita')} alt={`Map of Narita Airport${terminal ? `, with ${terminal} marked` : ''}`} draggable={false} />
        {terminal && <span aria-hidden="true" class={`map-name${height < 130 ? ' beside' : ''}`}>{terminal}</span>}
      </div>
      <a href={at} target="_blank" rel="noopener" aria-label="Open Narita Airport in Google Maps">
        <b>Narita Airport (NRT)</b>
        <em>Open in Maps<svg aria-hidden="true" width="11" height="11" viewBox="0 0 11 11"><path d="M2 9 L9 2 M3.6 2 H9 V7.4" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" /></svg></em>
      </a>
      {children}
    </div>
  );
}
