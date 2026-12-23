---
name: isometric-drawing
description: Draws technical subjects (servers, hardware, devices, PCBs, enclosures, pipes, machines, infrastructure, component stacks) as isometric line drawings in SVG, every point computed from world coordinates by a bundled projection kernel, with colours from the project's tokens in light or dark, and a flat export that imports cleanly into Figma. Use it whenever someone asks for an isometric drawing, illustration, hero visual, icon or diagram of a technical object or system, a cutaway or exploded view, an isometric graphic that reacts to product data, or an isometric SVG to put in Figma, even if they only say "3D-looking line art" or "a drawing like Linear or Vercel use".
---

# Isometric drawing

This skill draws a technical subject as isometric line art in SVG, with every point computed from world coordinates. It brings no palette, framework or subject of its own: the project and the request supply those.


## Hard rules

1. **Compute every point.** Every point comes from `iso(x, y, z)`. A screen coordinate typed by hand drifts from the projection, and the next change to the geometry breaks it.
2. **Keep one stroke width.** Bake the scale into the projection with `fit()` and `createIso()`, so no group scales its strokes. If a group must scale, give every stroke in it `vector-effect: non-scaling-stroke`.
3. **Draw only what faces the viewer, back to front.** A solid paints its left face, right face, edges, and then its top. Order solids with `depthSort()`, and the walls of an extruded outline with its `sides`.
4. **Shade by role, never by hue.** Faces take their tones from the roles in [Shade by role](#shade-by-role). A hue appears only as the accent, and only on parts the data controls.
5. **Bring no palette.** Take the surface, ink and accent from the project's tokens or from the request. With neither, stay greyscale and let the accent default to the ink.
6. **Write colours as hex attributes.** Give every painted element through `painter().attrs()`, which writes plain `fill` and `stroke`. CSS custom properties and `color-mix()` alone paint everything black in Figma, Inkscape, librsvg and most converters.
7. **Scope the drawing.** Every id and every CSS selector carries the drawing's own scope, so two drawings on one page never share a clip path or restyle each other.
8. **Frame from the geometry.** The viewBox comes from `fit()` over every part at every place it can reach, with `margin` for labels. Never guess it.
9. **Look at the render.** Build a contact sheet of the states with `scripts/sheet.mjs`, run `scripts/lint.mjs`, and look at the PNG before you report.

## Set up world coordinates

x runs to the lower right on screen, y to the lower left, and z straight up. The viewer looks down from the corner with the largest x and y. A box shows three faces: its top, its left face at its largest y (facing +y), and its right face at its largest x (facing +x).

Keep the subject's real proportions, and choose the unit so its longest side is about 100 to 200 units. Size every other part in the same units. Units are not pixels. `fit()` maps them to pixels.

Turn the subject so its long side runs along x. Put the face with the most to read, such as ports, a panel or a display, on the left face.

## Draw in this order

1. **List the parts and what drives them.** Name the subject and its parts. If data changes the drawing, write the mapping as one sentence a viewer could check, such as "one raised drive is one drive in use". A count maps to a count of parts, filled in the order a viewer reads them. A state maps to a position or a line style.
2. **Pick the output.** Ask, or infer from where it goes: `mode: 'web'` for a page that may restyle it, `mode: 'flat'` for Figma, a deck, an image, or any importer. See [Output](#output-web-or-flat).
3. **Block out in boxes.** Give each part a box `{ x, y, z, w, d, h }` before any detail, and render it. Proportions are cheap to change at this stage.
4. **Frame and project.** Pass every box, at every position it can reach, to `fit()`, with `margin` for the label row and `maxHeight` when the slot is fixed. Create the projection from its scale and origin, and use its width and height for the viewBox.
5. **Paint the solids** with the kernel, back to front.
6. **Add detail on faces.** See [Put detail on faces](#put-detail-on-faces).
7. **Apply the shading roles** through the painter.
8. **Label, if the context needs it.** See [Label outside the object](#label-outside-the-object).
9. **Render and check.** See [Check before you report](#check-before-you-report).
10. **Animate, if asked.** Read [references/motion.md](references/motion.md) first.

## Use the kernel

[scripts/isometric.js](scripts/isometric.js), [scripts/paint.js](scripts/paint.js) and [scripts/compose.js](scripts/compose.js) are ES modules with no dependencies. Copy them into the project, or port them to the project's language, and keep their function names. Their JSDoc gives each signature.

| Function | Use it for |
| --- | --- |
| `fit(boxes, { width, pad, margin, maxHeight })` | The scale and origin that fit the boxes into `width` px, with room for labels |
| `cylinderBox(c)`, `tubeBox(t)` | The box around a cylinder or a tube, for `fit()` and `depthSort()` |
| `createIso({ scale, origin })` | The projection, with every helper below bound to it |
| `iso(x, y, z)` | One world point on screen |
| `slab(box)` | A solid box, square or rounded by `r` |
| `frustum({ ...box, inset })` | A box with a smaller top: keycaps, chamfered lids, bevelled bosses, tapered feet |
| `cylinder({ x, y, z, radius, h })` | Upright disks, platters, databases and posts |
| `tube({ x, y, z, radius, length, axis })` | Cylinders lying along x or y: pipes, conduits, lens barrels, motors, rollers |
| `openBox({ ...box, wall, floor })` | Enclosures, trays, and anything with its lid off |
| `rising(box)` | A part that rises out of the surface under it |
| `extrude(points, z, h)` | A raised outline, such as a key, a bracket, or an L-, U- or C-shaped part |
| `face(corners)` | Any flat polygon, given in world points, on a side face or a top |
| `quad(x, y, w, d, z)` | A flat rectangle on a top |
| `seg(iso(...), iso(...))` | A line between two screen points. Project both ends first |
| `ring(plane, centre, r)` | A circle on a face, such as a port, a dial or a screw head |
| `panel(plane, at, w, h, r)` | A rounded rectangle on a face: ports, buttons, doors, vent slots, label plates |
| `fan(plane, centre, r, { blades })` | A fan opening with rim, solid curved blades, hub and cap |
| `repeat(count, start, step, draw)` | Fins, slots, ribs, rows of chips: one detail copied along a face |
| `onFace(plane, at, u, v)` | The world point at (u, v) on a face, for building your own face detail |
| `onPlane(plane, point)` | Text or any 2D group laid flat on a face |
| `faceText(plane, corner, text, { w, h })` | The transform and font size that fit text inside a panel on a face |
| `shift(dx, dy, dz)` | The screen translate that moves a part along world axes |
| `depthSort(items, boxOf, { onCycle })` | Paint order |
| `roles({ surface, ink, accent, scheme })` | The colour of every role, in light or dark |
| `painter({ roles, mode, scope })` | `attrs(kind, state)`, `id()`, `url()`, `root()` and `style()` for one drawing |
| `composer({ k, paint })` | `solid()`, `extruded()`, `tubed()`, `item()` + `parts()` (sorted scene), `extrudedItems()`, `label()`, `labels()`, `faceLabel()` and `svg()` |

[assets/example.mjs](assets/example.mjs) is a complete drawing built with both modules: an open enclosure whose bays fill from data, a conduit, a stacked database and two labels. Run `node assets/example.mjs --in-use 5 --reserved 2 --mode flat > example.svg` to see it; `--surface`, `--ink`, `--accent` and `--scope` restyle it. Start from it when the subject has an enclosure.

[assets/examples/](assets/examples/) holds four more drawings built with `composer()`, each in a 720 px square frame and carried through all four detail passes. Start from the closest one, and match its density:

| File | Shows |
| --- | --- |
| `miner.mjs` | A cutaway through a chassis wall (`holed()`), three hashboards in tiers driven by data, a fan with its guard, a power supply with louvres and inlet |
| `rack.mjs` | A 10-inch rack of stacked units: patch panel and cables, a switch with live ports, mini PCs on a shelf, a NAS with drive bays, a UPS with a display |
| `sbc.mjs` | A dense single-board computer: ports on two edges, a SoC under a fan heatsink, memory, NVMe, connectors, a 40-pin header |
| `keyboard.mjs` | A 75% keyboard with a knurled knob, `frustum()` keycaps, three caps pulled off over their switch stems, a tray case repainted with `openBox().near` |

Run them with `node assets/examples/keyboard.mjs scheme=dark scope=iso-kb > keyboard.svg`. Each takes `scheme=dark` and its own data arguments, listed at its top.

### Lofted shapes

A shape that curves in two directions (a mouse shell, a helmet, a knob with a domed top) is a stack of slices. Write each slice's outline as a function of its height, paint the slices bottom to top as fills (`top-fill`, or `left` and `right` for the low bands so the walls read darker), keep an outline on only a few of them as contour lines, and draw the silhouette last. Find the shell's height over any point by searching for the highest slice that contains it, and lay seams, buttons and lights on the shell at that height.

### Curves and corners

Arcs, rings and tubes are polygons sampled from the projection's scale, about 2 px per segment on screen, so they stay smooth at any display width. Pass `n` only to force a coarser or finer sampling. A rounded slab (`r > 0`) gets no upright line at its front corner: the change of tone between its left and right faces is enough, and a hard line there reads as a crease.

### Paint order, in detail

- **Scenes.** Wrap every part in `composer().item(box, draw)` and write the list with `parts()`, which sorts it and warns about cycles. Put each part's face detail inside its own `draw`.
- **Boxes.** `depthSort()` only orders boxes whose outlines overlap on screen, which makes the order exact for boxes that do not intersect, and treats touching faces as apart. Outlines that only touch on screen are ordered too, where that contradicts no real overlap, so a shared edge keeps its full stroke. When two boxes each touch the other on a different axis (a wall and the top resting on it), a real gap beats a contact, and between two contacts the lower one paints first. Boxes that intersect each other have no right order: model them as separate parts that touch. Three boxes can overlap in a cycle (rare, with long thin parts): `onCycle` reports it, and the fix is to split one of them in two along an axis.
- **Extruded outlines among other parts.** A part that wraps another (an L heatsink around a socket) has no single right place in the order. Pass `composer().extrudedItems(extrude(...))` to the scene: each wall and the top sort on their own.
- **Extruded outlines alone.** For any outline with a notch, paint `extrude().sides` in order, each with the role it names and its own `edges`, then the `top`. The merged `left`, `right` and `edges` paint every left wall before every right wall, so a far wall shows through a near arm. Use them only for convex outlines.
- **Tubes.** Paint `body` with `roles.body`, then `edges`, then `cap` as `face-left` or `face-right` from `roles.cap`. A tube that enters a part starts at that part's face and is painted after it; a tube that ends inside a part is painted before it, which hides its cap.
- **Open boxes.** Paint `outer`, then everything inside clipped to `rim`, then `rim` as a stroke on top. See [Clip interiors and rising parts](#clip-interiors-and-rising-parts).

## Shade by role

Light comes from one direction for the whole drawing. Tops are lightest, left faces are next, and right faces are darkest. Keep the steps small, so the drawing reads as line art with tone and not as rendered 3D. `roles()` computes every role in oklab from the three tokens, and picks the dark recipe when the surface is dark.

| Role | Paints | Light surface | Dark surface |
| --- | --- | --- | --- |
| top | top faces | the surface | surface with 12% ink |
| left | left faces, floors, inner walls facing +y | surface with 3% ink | surface with 8% ink |
| right | right faces, inner walls facing +x | surface with 7% ink | surface with 5% ink |
| edge | outlines and edges | surface with 32% ink | surface with 42% ink |
| etch | detail on faces | surface with 16% ink | surface with 24% ink |
| accent | parts that show data or state | the accent | the accent |

On a dark surface the faces mix toward a light ink, so the order of the mixes flips to keep the top lightest; faces mixed the light way look lit from below. Keep the darkest face at least 5% off the surface, or it melts into the background and only its edges show.

A part in the `on` state swaps its face roles for mixes of the accent: on light, 8% top, 16% left, 26% right; on dark, 32% top, 22% left, 13% right. Its edges take the accent itself, and its detail mixes 50% (55% on dark) of the accent, so etching stays visible on the tinted faces. `partial` is `on` with a dashed top. Flat detail in the on state, such as a lit port, takes the accent fill (`light` kind); off, it stays in the etch role. Only a small light is solid accent, because a large solid patch of accent or ink outweighs everything else.

Keep the accent on what the data controls, so the eye goes there first. Give a second state a line style or a position before you give it a second hue.

When a part in front hides what the drawing is about (a rack row in front of the aisle, a lid over a board), draw it in the `ghost` state: no fill, dashed edges, detail kept in the etch role, `ghost-on` when it still carries data. A part h tall hides the ground behind it up to about 2h units along y or x, so check what the front parts cover before adding detail behind them.

Leave the SVG without a background, so it sits on the host's surface. `painter().root()` records that surface in `data-surface` for the contact sheet.

## Output: web or flat

Both modes write the same geometry with hex `fill` and `stroke` attributes on every element.

- **`web`** adds a `<style>` scoped under `.<scope>` that rebuilds the roles with CSS custom properties and `color-mix()`. A browser page restyles the drawing by setting `--iso-surface`, `--iso-ink` and `--iso-accent` on the root, in a `style` attribute or a selector at least as specific as `.page .<scope>`. Renderers that do not understand that CSS drop it and keep the hex attributes.
- **`flat`** writes no `<style>`, no `class` and no `var()`. Use it for Figma, Sketch, Illustrator, decks, PNG export and anything that imports SVG. Text keeps `font-family` and `font-size` attributes; pass the project's font to `painter({ font })`.

To bring a flat file into Figma, drag the `.svg` onto the canvas, or with the Figma plugin API call `figma.createNodeFromSvg(svgString)`. Clip paths usually come in as masks. Rename the top-level layers after the parts if the file will be edited by hand.

## Build detail in passes

A block-out of boxes reads as a diagram. Detail is what makes it read as a machine, and it is the step most often stopped too early. Work in four passes, and render after each:

1. **Block-out.** One box per part, real proportions. Fix the composition here.
2. **Silhouette.** Change the outline of each part, not only its faces: round corners (`r`), taper or chamfer tops (`frustum`), step a part into a base and a body, cut notches (`extrude`), add the lip of a lid, a bezel around a screen, feet under a case, a bracket at the end of a card.
3. **Faces.** Give every visible face what the real part has there: ports and buttons (`panel`), vents and fins (`repeat`), fans (`fan`), seams and split lines, doors with handles, rails, screws at the corners (`ring`), label plates. Count them on a real reference: a graphics card bracket has its outputs and a vent grid, a rack door its perforation and a handle, a board its headers and a battery.
4. **Micro.** The marks that sell scale: a dish on each keycap, gold fingers on a card edge, pin rows on a connector, dot grids on perforated tiles, a status light, a little text.

Budget detail by size on screen. A part under 30 px wide gets its silhouette and at most one mark. A part of 30 to 150 px gets two or three kinds of face detail. The hero part, the one the drawing is about, gets every pass and at least five kinds of detail. Parts that are only context can stay in the block-out, or go `ghost`.

Keep detail inside the line-art register: detail is etch lines and small faces in the same roles, never a new colour, a gradient or a texture. Before you report, compare the render with a photo of the real object in your head and list three things it has that the drawing does not; add the ones that read at display size.

## Put detail on faces

Detail is what makes a box read as a machine. Draw it with `face()` and `seg()` in the etch role. Give every corner a fixed y to place it on a left face, or a fixed x to place it on a right face.

Draw a part's detail together with the part, inside the same sorted item, so the parts painted after it cover its detail too. Detail written after the sort floats over everything in front. For an extruded part, pass `detail` to `extrudedItems()` to attach fins or panels to one of its walls.

- Vents are rows of short upright lines.
- Panels, doors and bays are rectangles inset 3 to 6 units from the face's edges.
- A status light is a small square. It is the one detail that may take the accent.
- Handles, rails, seams and screws are short lines and small quads.
- Chips, cells and keys are grids of small quads on a top.
- A fan or a port is a `ring()`, with a smaller ring for the hub.
- A hole through a top is its outline appended to the top's path with `fill-rule: evenodd`. Draw the hole's two far walls, the ones that face +x and +y, inside it.

Check the smallest repeated part at the display width. At about 4 px on its short side, it stops reading as a part. Use fewer, larger parts instead.

## Clip interiors and rising parts

An open box paints `outer`, then everything inside it clipped to `rim`, and then `rim` as a stroke on top. Keep its contents inside the opening and below the height of its walls. Contents that stick out show through when a lid closes over them.

When the contents stand taller than the walls, as keys in a keyboard case or cards in a chassis, do not clip them: paint the inside, then the contents back to front, then `near` (the two walls nearest the viewer, with the top of those walls) so the walls cover the contents' lower parts.

A rising part draws at its raised position, inside a group translated down by `drop` times how far it has sunk. Its clip stops exactly at the surface it rises from, so a half-sunk part shows nothing below its base line. That factor runs from 0, raised, to 1, flush. Clip the group to `silhouette`, and draw `base` outside the clip. When fully sunk, the part hides its side faces and keeps its top as a slot outline.

Name every clip path with `paint.id()` and point to it with `paint.url()`.

## Label outside the object

Put labels in a row above or beside the object, each joined to its part by a straight leader. Text on the object shrinks with the drawing and is hard to read at an angle. Label only what the surrounding interface does not already say.

- Reserve the row with `fit({ margin: { top: rowHeight } })`, or `left` / `right` for a column. `fit()` does not measure text, so size the margin for the longest label (about 0.6 × font size per character).
- Run each leader straight up from an anchor on the part to the label row. Mark the anchor with a small ring.
- Where a leader crosses other parts, draw a `halo` line under it first, stopping about 4 px short of the anchor. The halo paints the surface colour 2.5 px wide, so the leader reads as one line passing over the drawing instead of tangling with its edges. It is the only stroke wider than 1, and it never shows as a line.
- Set a name over a value, in the host interface's font at its small text size.
- Set the text on the side of its leader that faces into the frame: `text-anchor="end"` for a leader in the right third of the frame, `start` elsewhere. With more than one label, write them with `composer().labels()`, which picks each side so no two texts collide and reports any that cannot fit. Then move that anchor along its part, rather than kinking the leader. `lint.mjs` flags labels that run past the frame or overlap.

If text must sit on a face, such as a reading on a display, use `faceText()` with the panel's top-left corner and size: it returns the transform and the font size, in world units, that fit the line inside the panel and centre it vertically. Check it on the render, since glyph widths are estimated.

## Route connectors and explode along axes

Connectors between parts run along world axes with square turns, on the ground or on a face, as flat paths or as `tube()` when they have thickness. Paint them before the solids they join, so the solids cover their ends.

An exploded view stacks layers along z with gaps. The ground layer stays where it is, and every other layer hangs above the place where it lands. A layer that hangs g units above a layer with the same footprint hides all of the lower layer except a strip g units deep along its two front edges. Put the lower layer's detail in that strip, or let the detail stand up into the gap. Keep each gap no deeper than that detail needs, so the assembled object sits near the centre of the frame.

A leader that runs straight up in an exploded view crosses the layers above it. Set the labels in a column beside the stack instead, each level with its layer, and run each leader out sideways.

## Check before you report

Write one SVG per state, each with its own `scope`: the empty state, the full state, one in between, and the dark surface if the project has one. Use `flat` for the check files, so every renderer shows what the browser will. Then:

```sh
node scripts/lint.mjs empty.svg half.svg full.svg --flat
node scripts/sheet.mjs sheet.svg "empty=empty.svg" "half=half.svg" "full=full.svg" --png sheet.png --zoom 2
```

`lint.mjs` fails on missing viewBox, duplicate or unscoped ids, broken `url(#…)`, more than one stroke width, CSS that leaks out of the scope, and elements with no fill attribute. `sheet.mjs` lays the states side by side on their own surfaces and renders the PNG with `rsvg-convert` or a headless Chrome. Open the PNG and check each of these points:

- Every stroke has the same width on screen.
- Nothing shows through a face that should hide it. If something does, the paint order (`depthSort`, `sides`) or a clip is wrong.
- The viewBox clips nothing, including labels and parts at the far end of their travel.
- The smallest repeated part still reads as a part.
- The accent marks only what the data controls, and the top is the lightest face in every scheme.
- The mapping from data to parts holds in every state you rendered.

The kernel's own tests run with `node --test test/isometric.test.mjs`.
