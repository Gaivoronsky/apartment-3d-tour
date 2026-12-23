# data/flat.json: the apartment

A ready example: `assets/demo/data/flat.json`. All sizes are in metres, angles in degrees.

Coordinates: x to the right on the plan, y down the plan, height from the finished floor. It is convenient to put (0, 0) into an inner corner: the top left corner of the leftmost upper room. Then room sizes from the plan read directly as coordinates.

## Contents
1. General fields
2. Walls
3. Openings
4. Rooms
5. Furniture and layouts
6. Cutaways, labels, pictures, designs

## 1. General fields

| Field | What it is | When it is missing |
|---|---|---|
| `lang` | language of the page: `en`, `ru`, or the name of a dictionary `data/<lang>.json` | `en` (`ru` when room names are in Cyrillic) |
| `title`, `short`, `tag` | page title, short name on the loading screen, the note on the tag of the apartment ("Floor 7") | general words |
| `facts` | `[["Area", "61.2 m²"], ...]` for the Help pane | empty |
| `notes` | honest reservations: what is assumed and not taken from documents | empty |
| `lightNote` | your own phrase added to the note about the sun, for example what blocks the view | empty |
| `description` | description of the page for links | put together automatically |
| `area` | area without balconies from the documents, for comparison | not compared |
| `height` | ceiling height | 2.7 |
| `line` | top of ordinary cabinets; above it is the second tier | 2.5 when the ceiling is above 2.95, otherwise 2.3 |
| `cut` | height of the cut walls in the view from above | 1.4 |
| `door` | door height | 2.1 |
| `floor` | floor | 5 |
| `north` | where north is on the plan: 0 up, 90 right, 180 down, 270 left | 0 |
| `place` | where the building stands: `{"lat": 55.68, "lon": 12.57, "tz": "Europe/Copenhagen"}`, or `"utc": 3` instead of `tz` when there is no summer time. `"snow": ["11-26", "03-25"]` is when snow lies, `false` means no snow | Moscow, and the page says so; snow by latitude |
| `start` | initial state: `{"look": "mix", "plan": "couple", "hour": 19.5, "day": 173}`; `day` is the number of the day in the year | the first design, 22 June, the hour when the sun is in most rooms |

### The sun and the compass
The sun on the page is real: its position comes from `place`, the date and the local time, and `north` turns the sky relative to the plan. A 90° mistake in `north` sends the evening sun into a morning bedroom, so:
- when there is a `complex.json`, north is taken from it (`north` of the site plan minus `turn` of the apartment), and the field in `flat.json` is not read;
- compare the direction of a noticeable street or river on the site plan with an ordinary map: the angles must agree within a couple of degrees;
- run `node scripts/sun.mjs <project>` and compare the directions of the windows with the documents. Coordinates accurate to the city are enough.

This is an everyday picture, not a certified insolation study: clouds, trees and buildings outside the data do not hide the sun, and the heights of the neighbours are approximate.

## 2. Walls

`"walls": [[x0, y0, x1, y1, "out"], [..., "in"]]` are solid rectangles **without cut-outs for windows and doors**: the engine cuts the openings. `out` is for outer walls and walls between apartments, `in` for inner ones. Build a slanted wall from steps or replace it with the nearest straight one and say so in `notes`. Columns, shafts and pylons are walls too.

Walls must not enter rooms: `check_data.py` shows the overlap in m².

## 3. Openings

`"at": [x0, y0, x1, y1]` is a hole in the wall **through its whole thickness**.

| `type` | What it is | Its own fields |
|---|---|---|
| `window` | window | `sill` (0.85), `head` (sill + 1.5), `mullions` |
| `balcony` | balcony door with glazing | `head`, `mullions`; the outermost leaf opens |
| `door` | inner door | `swing`, `hinge`, `open`, `leaf` |
| `arch` | opening without a door | `head` (up to the ceiling when missing) |
| `entry` | entrance door, exactly one | `hinge` |

- `mullions`: fractions of the width (0..1) or metres from the start where the posts of the frame stand. `transom`: height of the horizontal bar.
- `curtain`: `drape`, `blind`, `none`. `cloth`: material of the fabric.
- `board: false`: no window sill (for example, a desk instead of it). `heat: false`: no radiator under the window. `lock: true`: a limiter on the window, useful in a child's room.
- `basket`: `"green"` (a basket with plants) or `"ac"` (a basket with the outdoor unit of an air conditioner) under the window outside.
- `swing`: the side of the plan the door opens to (`n`, `e`, `s`, `w`). `hinge`: `a` puts the hinges at the smaller coordinate, `z` at the larger. `open`: the angle, 90 by default. `leaf`: `"slide"` for a sliding door, `"none"` for an empty opening with a frame.
- `into`: the room the opening looks into, when the engine guessed wrong. `axis: "x" | "y"` for square holes.

## 4. Rooms

```json
{"id": "kid", "name": "Children's room", "type": "kid", "rects": [[3.4, 3.2, 6.1, 6.6]], "area": 9.2}
```

- `type`: `living`, `kitchen`, `bed`, `kid`, `office`, `bath`, `wc`, `laundry`, `hall`, `ward`, `store`, `balcony`. The floor, the colour in the zone diagram, the curtains and the chair at the desk depend on it.
- `rects`: one or more rectangles by the inner faces of the walls. An L-shaped room is two rectangles side by side, without an overlap.
- `area`: area from the documents, only for comparison.
- `ceiling`: a lowered ceiling. `floor`: its own floor material. `tile: false`: no tiles on the walls of a wet room.
- `open: true` for a balcony means open, with a railing; without it the balcony counts as a glazed loggia.
- `label: [x, y]` is where the label stands, `spot: [x, y, angle]` where a person stands on entering the room, `view: [turn, tilt]` the camera angle, `menu: false` hides the room from the menu.
- `spots: false`: no downlights, `power`: strength of the light (1 is normal), `daylight: true`: treat the room as a light one although it has no window of its own.

## 5. Furniture and layouts

A row: `[name, x, y, turn, {parameters}]`. The catalogue and the rules of placing: `furniture.md`.

- `items`: what all layouts share (kitchen, bathroom, bedroom).
- `layouts`: the variants, `{"id": "couple", "name": "Couple", "rooms": {"kid": {"name": "Study", "type": "office"}}, "items": [...]}`. The field `rooms` renames a room and changes its type for this layout. With a single layout the switch in the menu is hidden.

Every layout adds one light map per design, so make two or three, no more.

## 6. Cutaways, labels, pictures, designs

- `sections`: `[{"name": "Kitchen and bedroom", "axis": "x", "at": 2.9, "look": "s"}]`. `axis: "x"` means that the plane runs along x at y = `at`; `look` is where we look; `from`, `to` are the limits; `depth` is how far it is visible (3).
- `labels`: `[["Hob", "induction", 8.9, 0.4, "living"]]` are labels over the model.
- `pictures`: names of files in `data/pictures/` (up to 16). They go into the `art` frames in order, the number is set by the parameter `i`. Without them abstract pictures are drawn. The frame is cropped to 3:4, keep faces near the centre. Several sets: `"pictures": {"Family": ["a.jpg"], "Memes": ["b.png", "c.png"]}`, and a switch appears in the Design pane.
- `looks`: new designs or changes to the ready ones (`light` Light oak, `walnut` Walnut, `loft` Loft, `mix` Mix):
  ```json
  "looks": {"sea": {"base": "light", "title": "Sea",
    "paint": {"struct": ["wall", "#dfe8ea"], "part": ["wall", "#dfe8ea"], "kitchen": ["paint", "#6f8fa3"], "sofa": ["fabric", "#e6ddcd"]},
    "kit": {"sofa": "modular", "table": "drum"},
    "legend": [["sea blue", "#6f8fa3"], ["linen", "#e6ddcd"]]}}
  ```
  `paint`: name → [type of surface, colour]. The most useful ones are `struct` and `part` (main walls and partitions), `ceiling`, `fWood` (floor; white leaves the texture as it is), `fTile`, `fEntry`, `tileW`, `tileS` (tiles), `kitchen`, `upper`, `counter`, `oak`, `walnut`, `sofa`, `head` (headboard), `blanketB`, `drLiving`, `drBed`, `drKid` (curtains), `chairDine`, and closet colours through `kit.closet`. The whole list is `PAINT` in `assets/engine/src/10_core.js`; the console in `shot.mjs` warns about a typo. `kit` is the shape of each piece, see the samples at the start of `30_looks.js`.
- `lookList`: which designs to show and in what order, `["mix", "light"]`.
