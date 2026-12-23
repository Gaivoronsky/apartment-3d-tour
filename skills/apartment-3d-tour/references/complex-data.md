# data/complex.json: the building and the complex

An example: `assets/demo/data/complex.json`. The file is optional: without it the engine draws an ordinary building with a street, parking and neighbours. That is the honest option when nothing is known about the complex.

It has its own coordinates: x to the right on the site plan, y down, metres. Zero can be anywhere, usually in the corner of the picture. `flat` ties it to the plan of the apartment.

## Tying the apartment
```json
"flat": {"at": [196.4, 148.2], "turn": 20, "floor": 7}
```
`at` is where the point (0, 0) of the apartment plan lies on the site plan. `turn` is how many degrees clockwise the apartment plan is turned relative to the site plan. `floor` is the floor. The most common mistake is an apartment turned by 90 or 180 degrees: after the build, check that the living room windows show what they should according to the site plan, and that the rooms face the directions named in the documents.

The engine pulls the walls of its own building to the plane of the apartment windows, so half a metre of error does no harm.

## Fields

| Field | What it is |
|---|---|
| `name` | name of the complex |
| `north` | where north is on the site plan: 0 up, 90 right. The sun in the windows depends on it |
| `storey`, `groundFloor`, `plinth` | height of a floor, of the ground floor, of the plinth |
| `site` | outline of the plot |
| `houses` | buildings, one of them with `"own": true` |
| `yards` | `[{"name": "Cedar courtyard", "at": [x, y]}]`, points for the walk and the label |
| `buildings` | small structures |
| `ground` | roads, paths, playgrounds, water |
| `parking` | `[[x, y, length of the row, depth, angle]]`; cars and markings are drawn automatically |
| `trees` | `[[x, y, radius]]`; when empty, they are planted automatically |
| `lamps` | `{"road": [[x, y]], "path": [[x, y]]}`; when empty, they stand along the streets |
| `around` | what lies beyond: `{"n": "forest", "e": "field", "s": "blocks", "w": "houses"}` or `{"all": "mixed"}` |
| `places` | views for the menu: `{"name": "Pond", "at": [x, y], "height": 3, "view": [distance, turn°, tilt°], "winter": "Ice rink"}` |
| `winter` | `{"tree": [x, y], "ski": [[x, y], ...], "rink": false, "height": 12}`; the holiday tree and the rink on the water appear by themselves |

**A building**: `{"name", "own", "floors", "points", "style", "color", "trim", "ground": "shops", "baskets": true, "window": 1.8, "pitch": 3.3, "door": [x, y], "note"}`. `style`: `dark`, `graphite`, `grey`, `pale`, `white`, `brown` (brick), `stone`, `plaster`, `panel`. `window` and `pitch` are the width of a typical window and the step. A building with sections of different height is several buildings side by side. Your own building is drawn in detail, the others more simply, otherwise a phone cannot cope.

**Small structures**, `kind`: `cottage`, `townhouse`, `clubhouse`, `school` (kindergartens too), `hall` (sport, culture), `garage`, `shop`, `pavilion`, `gate`, `box`. Fields: `name`, `points`, `height` or `floors`, `color`.

**Ground**, `kind`: `highway`, `road`, `path`, `paving`, `parking`, `lawn`, `play`, `sport`, `deck`, `sand`, `water`, `dog`. Either `points` (a polygon) or `line` and `width`. The order in the file does not matter, the engine arranges the layers.

## To make the walk work
- A closed courtyard needs a point in `yards` (the middle of the courtyard). The engine finds the thinnest wall and cuts a 3.8 m wide archway through it, and people walk through. It tries other buildings first and cuts your own last, away from the entrance. If the courtyard is open on some side, no archway appears. Where the passage really is, is seldom known, so this is an assumption for `notes`.
- An archway does not fit when there is parking, water or another building closer than 4 m in front of the wall on either side. Then a door with the button "Enter the courtyard" remains: it is better to move what is in the way.
- A drawn passage between parts of a building must also be a gap in the outlines of `houses`: an outline is both a wall and an obstacle. One common outline over the opening gives an invisible wall.
- The entrance needs a road or a path no further than 70 m away, then the walkway to the door appears by itself.
- Buildings, water and cars cannot be walked through.
