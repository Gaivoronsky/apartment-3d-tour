# Furniture catalogue and how to place it

A row: `[name, x, y, turn, {parameters}]`.

**Turn** is where the piece faces: 0 up the plan, 90 right, 180 down, 270 left. A sofa at the lower wall looks up: 0. A kitchen at the upper wall: 180.

**The point:**
- for pieces that stand at a wall, x, y is the middle of the **back** edge. Put it exactly on the face of the wall (the coordinate of the wall, no offset);
- for free-standing ones (marked ○) x, y is the centre.

**Left and right** in the parameters are for a person who stands facing the piece. `"flip": true` mirrors any piece.

Common parameters: `w` width, `d` depth, `h` height, `z` height above the floor for hanging pieces, `s` material, `style` a shape other than the one the design chose, `looks: ["loft"]` show only in these designs, `room` assign to a room (when the piece stands on a border), `id` a name for the checks.

To check names and sizes: `node scripts/routes.mjs <project>` complains about unknown pieces and overlaps.

## Living room
| Name | Default size | Parameters |
|---|---|---|
| `sofa` | 2.2 × 0.95 | `chaise: "left"/"right"`, `chaiseDepth` 1.6, `style: modular/classic`, `cushions: [fabrics]` |
| `armchair` ○ | 0.72 × 0.78 | `style: soft/leather/tufted` |
| `coffee` ○, `side` ○ | 0.8; 0.42 | `style: legs/drum/glass`; `side` has a lamp, `lamp: false` removes it |
| `tv` | 1.8 × 0.42 | cabinet with a screen: `screen` width of the screen, `back: slat/clay/screen/none` the wall behind it |
| `shelf` | 1.2 × 0.32, up to the cabinet line | `shut` how many lower rows are closed, `empty`, `back` |
| `gallery` | 3 × 0.3 | a row of books under the ceiling, `ladder` position of the ladder from the middle |
| `rug` ○ | 2.4 × 1.7 | `r` for a round one |
| `lamp` ○, `pendant` ○ | | `style: paper/dome/globe/tripod`, for the pendant `metal/globe/paper/dome`, `z`, `power` |
| `spots` ○ | | `n: [2, 3]` a grid of downlights in a `w` × `d` rectangle |
| `plant` ○ | | `kind: monstera/tree/bird/tall/big/small`, `s` size, `z` when it stands on something |
| `art` | 0.5 | `n` how many frames, `i` number of the first picture, `z` 1.55, `even: true` for an even row |
| `mirror` | 0.6 × 1.6 | `z` 0.3, `style: "blob"` |
| `panel` | 1 × ceiling | `style: flat/slat/brick` finish of a piece of wall |

## Kitchen and dining
| Name | Size | Parameters |
|---|---|---|
| `kitchen` | depth 0.6 | `modules: [["fridge", 0.6], ["sink", 0.6], ...]` from left to right when you face it; the widths add up |
| `island` ○ | 1.6 × 0.8 | `stools: 2` |
| `table` ○ | 1.4 × 0.85 | `round: true` (w 1.1), `chairs` 4, `ends` how many of them stand at the ends, `oneSide: true` when the other side is at a wall |
| `chair` ○, `stool` ○ | 0.46; 0.38 | `style: "office"` |
| `upper` | 1.2 × 0.35 | hanging cabinets over a passage or a door |

Kitchen modules: `sink`, `dish` (dishwasher, 0.45 or 0.6), `hob` (hob and oven, the hood appears by itself), `drawers`, `doors`, `corner`, `washer`; tall ones: `fridge`, `column` (oven with a microwave), `larder`; `gap` is an empty place. `upper: false` removes the upper cabinets, `splash` is the height of the splashback. A corner kitchen is two `kitchen` rows, one of them with `corner` at the joint.

## Bedroom, children's room, study, storage
| Name | Size | Parameters |
|---|---|---|
| `bed` | 1.6 × 2.12 | `w` width of the mattress, `l`, `tables` 0, 1 or 2 bedside tables (0.45 on each side) |
| `kidbed`, `crib` | 0.9 × 2.0; 0.68 × 1.26 | `l` |
| `loft` | 2.95 × 1.0 × 2.4 | a loft bed with a den and stairs made of drawers; needs a ceiling of 2.9 or more |
| `wardrobe` | 1.8 × 0.6 | `doors`, `slide: true` sliding, `mirror: true` a mirrored leaf |
| `ward` | 1.6 × 0.55 | open closet system |
| `dresser` | 1.0 × 0.45 | |
| `desk` | 1.4 × 0.65 | `sill` height of the window sill that the desk continues, `into` how deep it enters the opening, `setup: ["monitor", "laptop"]` workplaces, `drawers: left/right/none`, `chair: false` |
| `toys` ○ | | |

A desk that is also the window sill: `["desk", x, y of the wall, turn, {"sill": 0.8}]`, and `"board": false` on the window.

## Wet rooms
| Name | Size | Parameters |
|---|---|---|
| `bath` | 1.7 × 0.75 | `tap: left/right`, `screen: true` a glass screen |
| `shower` | 0.9 × 0.9 | `glass: ["front", "left", "right"]`, `door: left/right` |
| `vanity` | 0.8 × 0.46 | `basins: 2` |
| `toilet` | 0.38 × 0.58 | wall-hung |
| `washer` | 0.6 × 0.6 | `stack: true` a dryer on top, `cabinet: true` inside a cabinet |
| `towels`, `mat` ○, `hamper` | | |

## Hall, household, appliances
`hooks` (0.8, a bench with shoes, hooks, a shelf for keys; `bench: false`), `shoes` (0.8 × 0.22), `pantry` (1.6 × 0.42, shelves with a tall section for a vacuum cleaner and an ironing board), `ac` (indoor unit, `z`), `acout` ○ (outdoor unit), `block` (a plain box: a safe, a shaft, a cat house; `z`, `h`).

## What the catalogue does not have
Write your own piece in `<project>/src/custom.js`, see `engine.md`. First think whether a `block` with a label is enough: people look at the layout, not at a model of a piano.
