# Light, checks, publishing

## Building
`python3 scripts/build.py <project>` writes `pub/` (this gets published) and `test.html` (for the checks). After any change of the data or the engine, build first, then check the syntax: `node --check <project>/.page.js`. A syntax error gives an empty page with no explanation.

The first run of the checks downloads three.js through npm into `<project>/vendor`. You need Node, Playwright with Chromium, Python with Pillow and numpy, and gcc.

## Light
The soft light of the sky and the lamps is computed in advance: `bake.c` traces it for every pair of design and layout and writes maps to `<project>/light/`. The page works without the maps, but the light is flat and toy-like: the maps are what turns a model into a room.

There is no direct sun in the maps. The page computes its patches, the shadows of frames and furniture and the glow deep in the room by itself, for the hour and date on the clock, so the time of day, the season and `north` do not affect the maps.

```bash
python3 scripts/bake/bake.py <project> --list              # what is out of date
python3 scripts/bake/bake.py <project> mix-family --rays 48   # a draft
python3 scripts/bake/bake.py <project> --limit 500         # everything missing, final quality
```
- A pair with 256 rays takes 3–10 minutes on two cores and weighs about 1 MB. 4 designs × 2 layouts are 8 pairs. First the main design, publish, then the others.
- A map is tied to the geometry: move a wardrobe and the map of that layout is out of date, and the page quietly returns to live light. So bake the final quality **after** the layout has passed the checks. Changes outside the building do not affect the maps.
- One command-line call lives up to 10 minutes, and background processes die between answers. Use `--limit 500` and call again: finished pairs are kept.

## Checks
| Tool | What it catches |
|---|---|
| `check_data.py` | gaps, overlaps, areas, buildings on a road, an apartment outside its building |
| `routes.mjs` | narrow passages, furniture in walls, pieces out of reach, the route of the day |
| `rooms.mjs <project> mix family day name` | a sheet with every room at eye level |
| `shot.mjs` | any view through the inner functions of the page |
| `walk.mjs <project>` | passages into courtyards on foot both ways, walking through walls, invisible walls; pictures of every archway |
| `sun.mjs <project> [22-6 ...]` | the compass: which way every window faces, sun hours by room |
| `page.mjs` | the real page: clicks, a phone, errors, anything wider than the screen |
| `sheet.py out.jpg 3 640 a.jpg b.jpg` | several pictures on one sheet |

**Look at the pictures yourself, enlarged.** Almost all real mistakes are visible only to the eye: a door opens into the machine, a mirror hangs on a door, a chair has grown into the table, a tree stands in the entrance.

The required set before publishing:
```bash
node scripts/rooms.mjs P mix family evening evening ; node scripts/rooms.mjs P mix family day day
node scripts/shot.mjs P 1200x760 out "const r=[]; T.setLight('day'); for (const v of ['facFlat','facHouse','facBlock','facAll','facTop']) { T.goTo(v, true); r.push(T.snap()); } return r"
node scripts/shot.mjs P 1200x760 street "T.setLight('day'); T.stroll(true); return T.snap()"
node scripts/walk.mjs P
node scripts/sun.mjs P
node scripts/shot.mjs P 900x640 hours "const r=[]; T.setWalk(true); T.standAt(T.VIEWS['r:living'].spot); for (const h of [8,12,16,19,21,23]) { T.setTime(h); T.settleClock(); r.push(T.snap()); } return r"
node scripts/page.mjs P 390x780x2m phone "p; c [data-open=rooms]; p; c [data-open=outside]; p"
node scripts/page.mjs P 1360x800x1 desk "p; c [data-open=outside]; c [data-season=winter]; c [data-view=facAll]; w 2500; p"
```
Time in the pictures: `T.setLight('day')` sets the hour when the sun is in most rooms, `'evening'` is twilight with the lamps on, and there are `'sunrise'`, `'noon'`, `'golden'`, `'night'`; an exact hour is `T.setTime(16.5)`, or with the day of the year `T.setTime(12, 356)`, followed by `T.settleClock()`. Lamps: `T.setLamps('on' | 'off' | 'auto')`. Names of the views: `return Object.keys(T.VIEWS)`. Light maps and your own pictures load with a delay: if a picture lacks them, put `await new Promise((r) => setTimeout(r, 2500))` before it. Look for button selectors in `assets/engine/page.html`.

What to look at:
- **Apartment**: every room by day and in the evening, in all designs and layouts; the cutaways; the walls at three heights.
- **Sun**: patches of light start at a window and lie where the compass says; long in the morning and in the evening, short at noon; at night without lamps the rooms are still visible. The compass button puts the person at a window where the sun can be seen.
- **Outside**: the apartment windows are on their floor and their wall; the view from the window; buildings do not overlap; the view from above repeats the site plan; winter.
- **Walk**: `walk.mjs` prints no exclamation marks, the pictures `shots/arch-*.jpg` have been looked at; it is possible to return to the apartment. Everything that looks like a passage must be one: the first thing people do is walk into an archway.
- **Phone**: 390 × 780, the menu opens and closes, nothing is wider than the screen.
- **Words**: the page is in the language of `lang` throughout, and the build reported no missing phrases.

The checks run without a graphics card, so they do not show the frame rate. Only the person can tell how smooth it is on their phone: ask them.

## Publishing
Publish the folder `pub/` as an artifact with the tool for files (`publish_files`): `index.html`, `light/<pair>/*.webp`, `frames-*.webp`. Keep the paths. The page takes three.js from cdnjs.

- The first publication is always private. It must not show the apartment number, the contract, the price or names: links get forwarded. The address and the floor only if the person does not mind.
- On an update take the current version of the artifact, pass `base_version` and only the changed files. New light maps are easy to forget: compare the list with `pub/`.
- After publishing, open the list of files of the artifact and make sure that all the maps are there.

If there is no tool for artifacts, hand over `pub` as an archive and say that the page needs a web server: light maps do not load from disk with a double click.
