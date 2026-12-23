# A ticket for you

A phone web app that reveals a trip: print the ticket, tear it, zoom out from Seoul, stamp the passport, fall into Tokyo and Yokohama, and go home. She opens it with a QR code.

## Put the real trip in

1. `npm install`
2. `cp trip.example.json trip.json` and replace everything in `[BRACKETS]`. Use `""` to leave something off the page.
3. `npm run seal -- https://the-address-it-will-live-at/`
4. `npm run build`, then publish the `dist` folder at that address.
5. Print `ticket-qr.png`.

Changed something later? Repeat steps 3 and 4. The printed QR code keeps working as long as you keep `.trip-key`.

### Food spots on the map

Each food spot has a default position. To stand it where the shop really is, add its coordinates:

```json
"ramen": { "name": "Ramen", "side": "Shop name", "about": "What to order", "station": "Shinjuku", "latlng": [35.6938, 139.7034] }
```

Delete a spot to leave it off; three per page works as well as four. The ids (`ramen`, `sensoji`...) choose the drawing, so keep those.

## Privacy

`trip.json`, `.trip-key` and the QR code are ignored by git. What gets published is `trip.sealed`, encrypted with a key that exists only in the QR code. Without it the page says to scan the code. The artwork is not encrypted: someone reading the repo or the site's files can still tell it is about Tokyo and Yokohama.

## Working on it

- `npm run dev` shows the blank template until something is sealed. Open any moment directly with `?start=5`, plus `spot=3`, `list=open`, `sheet=open`, `ink=no`. Steps are listed at the top of `src/Reveal.tsx`.
- `npm test` checks the layout on every phone shape, the map coordinates and the sealing.
- After the last page, reloading the same tab returns to the flights, so coming back from Flighty does not restart the story. Open a new tab to replay it.

Map data © OpenStreetMap contributors, Overture Maps Foundation. Imagery © ESA WorldCover 2021, contains modified Copernicus Sentinel data.
