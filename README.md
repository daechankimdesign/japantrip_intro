# A ticket for you

A phone web app that reveals a trip: print the ticket, tear it, zoom out from Seoul, stamp the passport, fall into Tokyo and Yokohama, and go home. She opens it with a QR code.

## Put the real trip in

1. `npm install`
2. `cp trip.example.json trip.json` and replace everything in `[BRACKETS]`. Use `""` to leave something off the page.
3. `npm run seal -- https://the-address-it-will-live-at/`
4. Commit `trip.sealed` and `sealed/`, and merge to `main`: GitHub Actions builds and publishes the site. To host it elsewhere, run `npm run build` and publish the `dist` folder. The build stops if the trip has not been sealed.
5. Print `ticket-qr.png`.

Changed something later? Repeat steps 3 and 4. The printed QR code keeps working as long as you keep `.trip-key`.

### The days

`itinerary` is one way to spend the trip, shown just before the flight home. Each day has a `day`, a `where` and its `stops`; each stop has a `when`, a `what` and a `note`. When `what` is exactly the name of a landmark, place or restaurant, its picture stands beside it.

### Landmarks, places and food

Each city has three tabs. `landmarks` are the four drawn buildings: delete one to leave it off, but keep the ids. They can carry the same details as a place, such as `local`, `open`, `price`, `address`, `note`, `book` and `site`. `places` and `food` are lists of framed photo tiles, as many as you like up to about eight each:

```json
{
  "name": "A Museum", "short": "Museum", "kind": "Art museum", "local": "日本語の名前",
  "about": "Why you picked it", "open": "10:00–17:00", "closed": "Mon 22 Feb", "price": "¥1,000", "address": "...",
  "latlng": [35.6586, 139.7454],
  "rating": 4.4, "reviews": 1234,
  "photos": [{ "file": "museum-1.webp", "by": "Photo: Someone, CC BY 4.0" }]
}
```

The last page shows a map of Narita when the flight home leaves from `NRT`. Add `"terminal": "Terminal 3"` to `home` to name the orange terminal on it.

Give `there` and `home` a `day`, such as `"2027-02-20"`, and the last page opens each flight straight in Flighty. That works for the airlines listed in `src/scenes/FlightySheet.tsx`, now only Jeju Air: Flighty's number for another airline is in the source of any flight page shared from its app. Without a `day` she copies the flight numbers.

`ticket` in `trip.json` holds the airline's own itinerary. With it, the last page offers it as a PDF, made on her phone, so no readable copy is published. Leave it out and the button goes away. Its shape is `Ticket` in `src/trip.ts`.

With `ticket` and `name` (her name), the story opens on that itinerary and asks whether she is the one on it. Her yes sends it away and the ticket starts printing. Leave out either one and the story starts with the printer.

For a place, only `name` is required. `closed` is the days it is shut, best as trip dates such as "Mon 22 Feb", and greys out those days in the open place. `about` is the line under the name in the list: keep it to about 40 letters, or it is cut off. The days themselves come from `itinerary`, written like "Sat 20 Feb". Leave out days that do not fall in the trip. `latlng` is where the tile points; a place outside the map gets an arrow at its edge. `rating` is Google's score and stays off the tile until you fill it in. `note`, `order`, `book` (booking), `pay` (payment), `station` and `site` add lines to the open place. The address opens Google Maps. Photos are WebP files in `photos/`. Without one, the frame shows the `local` name.

## Privacy

`trip.json`, `photos/`, `.trip-key` and the QR code are ignored by git, so keep your own copy. What gets published is `trip.sealed` and `sealed/`, encrypted with a key that exists only in the QR code. Without it the page says to scan the code. The artwork is not encrypted: someone reading the repo or the site's files can still tell it is about Tokyo and Yokohama.

## Working on it

- `npm run dev` shows your `trip.json` if there is one. Add `?example` for the blank template. Open any moment directly with `?start=5`, plus `spot=3`, `tab=places`, `sheet=open`, `pull=60`, `ink=no`. Steps are listed at the top of `src/Reveal.tsx`.
- `npx vite build --mode preview` makes a build with your `trip.json` in plain text. For your own eyes only: never publish it.
- The ticket is a sheet of paper simulated in `src/paper.ts`; the timing of the dive is `DIVE` in `src/motion.ts`.
- `npm test` checks the layout on every phone shape, the map coordinates and the sealing.
- `npm run limits` plays the whole story in Chrome on a slowed-down processor and fails if a scene freezes for more than 50 ms or holds more than 80 MB of pictures. `-- --why` says what a freeze was spent on, and `-- --kbps 400` times the story on a weak connection.
- After changing a picture in `src/art/`, run `python3 scripts/light.py`. It makes the small copies that a weak connection gets first.
- After the last page, reloading the same tab returns to the flights, so coming back from Flighty does not restart the story. The circling arrow on that page replays it.

Map data © OpenStreetMap contributors, Overture Maps Foundation. Imagery © ESA WorldCover 2021, contains modified Copernicus Sentinel data.
