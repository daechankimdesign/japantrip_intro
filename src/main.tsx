import { render } from 'preact';
import '@fontsource-variable/inter/index.css';
import '@fontsource/barlow-condensed/500.css';
import '@fontsource/caveat/600.css';
import '@fontsource/b612-mono/latin-400.css';
import '@fontsource/b612-mono/latin-700.css';
import './app.css';
import { Reveal, type Preview } from './Reveal';
import { loadTrip } from './trip';

const root = document.getElementById('app')!;
// While developing, any moment can be opened directly, e.g. ?start=5&spot=3
const q = new URLSearchParams(import.meta.env.DEV ? location.search : '');
const preview = Object.fromEntries(q) as Preview;

loadTrip(location.hash).then((trip) => {
  render(
    trip ? <Reveal trip={trip} preview={preview} /> : (
      <main class="locked">
        <h1>This ticket opens with its QR&nbsp;code</h1>
        <p>Scan the code again to get in.</p>
      </main>
    ),
    root,
  );
});
