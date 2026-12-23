# A ticket for you

A phone web app that reveals a trip: print the ticket, tear it, zoom out from Seoul, stamp the passport, fall into Tokyo and Yokohama, and go home. She opens it with a QR code.

## Put the real trip in

1. `npm install`
2. `cp trip.example.json trip.json` and replace everything in `[BRACKETS]`. Use `""` to leave something off the page.
3. `npm run seal -- https://the-address-it-will-live-at/`
4. `npm run build`, then publish the `dist` folder at that address.
5. Print `ticket-qr.png`.

Changed something later? Repeat steps 3 and 4. The printed QR code keeps working as long as you keep `.trip-key`.

### Landmarks, places and food

Each city has three tabs. `landmarks` are the four drawn buildings: delete one to leave it off, but keep the ids. `places` and `food` are lists of framed photo tiles, as many as you like up to about eight each:

```json
{
  "name": "A Museum", "short": "Museum", "local": "日本語の名前",
  "about": "Why you picked it", "open": "Closed Mon", "price": "¥1,000", "address": "...",
  "latlng": [35.6586, 139.7454],
  "rating": 4.4, "reviews": 1234,
  "photos": [{ "file": "museum-1.webp", "by": "Photo: Someone, CC BY 4.0" }]
}
```

Only `name` is required. `latlng` is where the tile points; a place outside the map gets an arrow at its edge. `rating` is Google's score and stays off the tile until you fill it in. The address opens Google Maps. Photos are WebP files in `photos/`. Without one, the frame shows the `local` name.

## Privacy

`trip.json`, `photos/`, `.trip-key` and the QR code are ignored by git, so keep your own copy. What gets published is `trip.sealed` and `sealed/`, encrypted with a key that exists only in the QR code. Without it the page says to scan the code. The artwork is not encrypted: someone reading the repo or the site's files can still tell it is about Tokyo and Yokohama.

## Working on it

- `npm run dev` shows your `trip.json` if there is one. Add `?example` for the blank template. Open any moment directly with `?start=5`, plus `spot=3`, `tab=places`, `list=open`, `sheet=open`, `pull=60`, `ink=no`. Steps are listed at the top of `src/Reveal.tsx`.
- `npx vite build --mode preview` makes a build with your `trip.json` in plain text. For your own eyes only: never publish it.
- The ticket is a sheet of paper simulated in `src/paper.ts`; the timing of the dive is `DIVE` in `src/motion.ts`.
- `npm test` checks the layout on every phone shape, the map coordinates and the sealing.
- After the last page, reloading the same tab returns to the flights, so coming back from Flighty does not restart the story. Open a new tab to replay it.

Map data © OpenStreetMap contributors, Overture Maps Foundation. Imagery © ESA WorldCover 2021, contains modified Copernicus Sentinel data.
