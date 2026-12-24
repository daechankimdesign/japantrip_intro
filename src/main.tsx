import { render } from 'preact';
import '@fontsource-variable/inter/index.css';
import '@fontsource/barlow-condensed/500.css';
import '@fontsource/b612-mono/latin-400.css';
import '@fontsource/b612-mono/latin-700.css';
import './app.css';
import { Reveal, type Preview } from './Reveal';
import { Gate } from './scenes/Gate';
import { loadTrip, type Trip } from './trip';

const root = document.getElementById('app')!;
// While developing, any moment can be opened directly, e.g. ?start=5&spot=3
const q = new URLSearchParams(import.meta.env.DEV ? location.search : '');
const preview = Object.fromEntries(q) as Preview;

const show = (trip: Trip) => render(<Reveal trip={trip} preview={preview} />, root);

// Opened without the key, the page asks for her QR code. While developing, ?locked shows that page.
loadTrip(location.hash).then((trip) => {
  if (trip && !q.has('locked')) show(trip);
  else render(<Gate open={show} />, root);
});
