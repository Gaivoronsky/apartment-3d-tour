# The engine: when the data are not enough

Usually `flat.json` and `complex.json` are enough. The code is for a new piece, a new design or an unusual building. For changes within one project, copy the engine: `cp -r assets/engine <project>/engine`, and the build takes it. A piece of your own goes into `<project>/src/custom.js`, without a copy of the engine.

## Files in `assets/engine/src/`
| File | What is inside |
|---|---|
| `00_head` | data, state, translation `tr()`, renderer |
| `10_core` | textures, materials (`TYPES`, `PAINT`), primitives, light maps, collisions |
| `20_data` | rooms, walls, openings, layouts from `flat.json` |
| `30_looks` | designs (`LOOKS`), pictures |
| `31_menu` | the menu, from the data |
| `40_shell` | walls, windows, doors, floors, curtains, assembly of the model |
| `50_pieces`, `51_catalog` | furniture details and the catalogue `ITEMS` |
| `60_house`, `61_site`, `62_outside` | your own building, the complex, trees, the light outside |
| `70_winter`, `71_street` | winter, the walk outside |
| `80_sun` | the clock, position of the sun, sky, patches of sun in the rooms, lamps, sun hours by room |
| `90_main` | camera, views, walking, interface |
| `../page.html` | markup, styles, button texts |
| `../lang/ru.json` | the Russian words |

The files are joined by name into one function: names are shared, and a repeated `const` breaks the whole page.

## Words of the page
The page is written in English. In the scripts a text is `tr('Rooms: {0} of {1}', n, all)`, in `page.html` it is `{{Rooms}}`. A dictionary maps the English phrase to its translation, `"."` to the decimal mark. Add a new phrase to `lang/ru.json` as well: the build lists the phrases a dictionary lacks and leaves them in English.

## A piece of your own
```js
// <project>/src/custom.js: a piano. The back edge is at y = 0, the piece itself at negative y, x from -w/2 to w/2
def('piano', [1.5, 0.6, 1.2], (w, d, h, o) => {
  rb(-w / 2, -0.35, w / 2, 0, 0, h, S('ink'), 0.01, { free: true });        // the case, rounded
  rb(-w / 2, -d, w / 2, -0.35, 0.6, 0.72, S('ink'), 0.01, { free: true });   // the keyboard
  box(-w / 2 + 0.1, -d + 0.02, w / 2 - 0.1, -0.38, 0.72, 0.73, S('white'), { free: true });
});
```
`def(name, [w, d, h] or (o) => [...], drawing, { free: 1, foot: ... })`. `free: 1` puts the point at the centre. `foot` is a list of rectangles that block walking; by default it is the whole piece, `() => []` means nothing.

Primitives: `box(x0, y0, x1, y1, z0, z1, material, options)`, `rb(…, radius, options)`, `cyl(x, y, r0, r1, z0, z1, …)`, `ball`, `tube([[x, y, z], …], r, …)`, `lathe(x, y, profiles, …)`, `pillow`, `cabinet` and `fronts` (a case with doors), `legs`, `tilt(x, y, z, {x, y, z}, () => …)` for turns, `light(x, y, z, r, strength, warmth)`. Material: `S('oak')`, the names are in `PAINT`. Always set `free: true`: otherwise the part of a face that touches a wall is cut away. Samples are in `51_catalog.js`.

In the view from above everything higher than the cut is hidden: pass `tallTo(h)` instead of `h` for a tall piece.

## Traps people have already stepped into
- A `//` comment inside a long one-line function eats the rest of it. Inside lines use only `/* */`.
- The sign of a turned door or appliance is easy to get wrong. Take a close picture after every new piece.
- `InstancedMesh`: instance colours are black by default, and normals must be divided by the scale when the scale is uneven.
- Surfaces flickering in the distance: a gap of 1 cm cannot be told apart at 200 m. Raise `camera.near` for distant views and move the planes apart.
- three.js r128: leaves with transparency cast rectangular shadows without a `customDepthMaterial`.
- The label of a point behind the camera is projected onto the screen: check the sign of the depth.
- Order matters: all obstacles first (trees, cars, benches), then the search for passages.
- The hover style must not override the style of a pressed button: on a phone hover "sticks".
- Phone: one large ground texture and merging identical buildings matter more than details. Hundreds of separate meshes lower the frame rate more than extra triangles.
- Obstacles and visible geometry are set separately. If you cut a passage in a wall, cut the obstacle too (`touches` in `71_street.js`), then run `walk.mjs`.
- The look of the page depends on the height of the sun, not on the hour: the tables `AIR`, `SKY`, `RAY`, `BACK`, `SKYK` are set by degrees. To change the sunset, change the rows for 0–6° and check noon and night.
- The sun enters a room only through windows from the data (`sunGate`) and only if the shadow map is clear (`sunSeen`). A light slit at the floor means a hole in the geometry, not an error of the sun.
- White clouds hide the white disc of the sun: they part around it on purpose.
- A strip of path laid over a neighbour in the same outline can be subtracted and turn into grass. Draw new strips with a separate `fill` call.
