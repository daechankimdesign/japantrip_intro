// Reads the QR code with the camera, here on the phone: no picture is kept or sent. iPhones have no reader of their own for
// web pages, so a small one is fetched when the camera opens.

/** The part of her link that opens the trip, or null when a code is something else. It is only ever tried as a key, never visited. */
export const keyIn = (text: string) => /#([\w-]{22}={0,2})$/.exec(text.trim())?.[1] ?? null;

type Reader = (data: Uint8ClampedArray, w: number, h: number, how?: { inversionAttempts?: 'dontInvert' | 'attemptBoth' }) => { data: string } | null;
const reader = async () => { const m = (await import('jsqr')).default as unknown as Reader | { default: Reader }; return typeof m === 'function' ? m : m.default; };

/** Whether the picture can be live. Some browsers inside other apps have no camera for pages; there she takes a photo instead. */
export const canScan = () => !!navigator.mediaDevices?.getUserMedia;

/** Shows the camera in `video` and tells every code in the square middle of the picture, until the returned function is called.
    Rejects when she says no, or there is no camera. */
export async function scan(video: HTMLVideoElement, tell: (text: string) => void, lost: () => void, off: AbortSignal) {
  const read = reader();
  read.catch(() => {});
  const camera = (video: MediaTrackConstraints | true) => navigator.mediaDevices.getUserMedia({ audio: false, video });
  // A camera that cannot do what is asked for may still do as it likes. A no stays a no.
  const stream = await camera({ facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 1280 } }).catch((e: Error) => { if (off.aborted || e.name === 'NotAllowedError') throw e; return camera(true); });
  const stop = () => { stream.getTracks().forEach((t) => t.stop()); video.srcObject = null; };
  // She may have gone back while the phone was asking.
  if (off.aborted) return stop();
  off.addEventListener('abort', stop);
  stream.getVideoTracks()[0].addEventListener('ended', () => { if (!off.aborted) lost(); });
  video.srcObject = stream;
  // A phone may refuse the first start, in Low Power Mode for one. That says nothing about the camera: the picture decides.
  const start = () => video.play().catch(() => {});
  start();
  for (let i = 0; !video.videoWidth; i++) {
    if (off.aborted) return;
    if (i === 50) { stop(); throw new DOMException('No picture', 'NotReadableError'); }
    await new Promise((go) => setTimeout(go, 100));
    if (video.paused) start();
  }
  const look = await read, size = 480, canvas = document.createElement('canvas'), c = canvas.getContext('2d', { willReadFrequently: true })!;
  canvas.width = canvas.height = size;
  const frame = () => {
    if (off.aborted) return;
    if (video.paused && !video.dataset.found) start();
    const { videoWidth: w, videoHeight: h } = video, side = Math.min(w, h);
    if (side) {
      c.drawImage(video, (w - side) / 2, (h - side) / 2, side, side, 0, 0, size, size);
      const code = look(c.getImageData(0, 0, size, size).data, size, size, { inversionAttempts: 'dontInvert' });
      if (code?.data) tell(code.data);
    }
    setTimeout(frame, 120);
  };
  frame();
}

/** The code on a photo, or null. */
export async function readPhoto(file: File) {
  const url = URL.createObjectURL(file), image = new Image();
  try {
    image.src = url;
    await image.decode();
    const look = await reader(), canvas = document.createElement('canvas'), c = canvas.getContext('2d', { willReadFrequently: true })!;
    // A small copy is quick and reads best when the code is large. Finer ones are for a code far away.
    for (const most of [700, 1200, 2000]) {
      const k = Math.min(1, most / Math.max(image.naturalWidth, image.naturalHeight)), w = (canvas.width = Math.round(image.naturalWidth * k)), h = (canvas.height = Math.round(image.naturalHeight * k));
      c.drawImage(image, 0, 0, w, h);
      const code = look(c.getImageData(0, 0, w, h).data, w, h);
      if (code?.data) return code.data;
      if (k === 1) break;
    }
    return null;
  } finally { URL.revokeObjectURL(url); }
}
