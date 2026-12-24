// Photos of the places in the trip. In the published app they are sealed like the rest of the trip, and opened here
// with the key from the QR code. While developing, and in a private preview build, they are read straight from photos/.
import { useEffect, useState } from 'preact/hooks';

const open = import.meta.env.MODE !== 'production';
const plain = import.meta.env.MODE !== 'production' ? import.meta.glob<string>('../photos/*.webp', { query: '?url', import: 'default' }) : {};
const sealed = import.meta.glob<string>('../sealed/*.bin', { query: '?url', import: 'default', eager: true });
const known = new Map<string, Promise<string>>(), here = new Map<string, string>();
let key: CryptoKey | undefined;
export const setPhotoKey = (k: CryptoKey) => { key = k; };

async function find(name: string): Promise<string> {
  if (open) return plain[`../photos/${name}`]();
  const box = await (await fetch(sealed[`../sealed/${name}.bin`])).arrayBuffer();
  return URL.createObjectURL(new Blob([await crypto.subtle.decrypt({ name: 'AES-GCM', iv: box.slice(0, 12) }, key!, box.slice(12))], { type: 'image/webp' }));
}
/** The photo's address once it is here. Undefined while it is on its way, null when there is none or it cannot be opened. */
export function usePhoto(name: string | undefined, wanted: boolean) {
  const [url, set] = useState<string | null | undefined>(name ? here.get(name) : null);
  useEffect(() => {
    if (!name || !wanted || here.has(name)) return set(name ? here.get(name) : null);
    let on = true;
    if (!known.has(name)) known.set(name, find(name).then(async (u) => {
      // Decoded before it is shown, so that nothing that moves has to wait for it.
      const img = new Image();
      img.src = u;
      await img.decode().catch(() => {});
      here.set(name, u);
      return u;
    }));
    known.get(name)!.then((u) => { if (on) set(u); }, () => { known.delete(name); if (on) set(null); });
    return () => { on = false; };
  }, [name, wanted]);
  return url;
}
