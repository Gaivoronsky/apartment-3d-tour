---
name: apartment-3d-tour
description: Builds an interactive 3D tour of an apartment and its residential complex from a floor plan and a description, with furniture, several designs, cutaways, a walk through the rooms and the courtyard, and the real sun outside the windows by clock and date. Use it whenever someone gives a floor plan or room sizes and asks for 3D, a visualization, an interior design, a furniture layout, "show me what it will look like", the facade or the site plan of a complex, or when the sun reaches each room. The page can be in English, Russian or any other language.
---

# 3D tour of an apartment and its complex

Input: a floor plan (a picture, a PDF, or sizes in words) and whatever is known about the complex (a site plan, a link, a description, an address). Output: one web page with the apartment in 3D on the whole screen, a menu on the left, several designs, furniture layouts, cutaways, a walk through the rooms, the facade with the windows on the right floor, the whole complex, winter, and a walk outside. At the bottom there is a clock: time and date can be turned, and the sun outside and the patches of light in the rooms stand as they do in life. Lamps have a button.

The engine is ready and lives in `assets/engine`. Your job is to turn someone's apartment into data, to furnish it so that it is comfortable to live in, and to check the result honestly. The engine itself rarely needs a change.

Run the commands below from the skill folder and keep the project elsewhere, in a working folder: the skill folder may be read-only.

```
<project>/data/flat.json       the apartment and furniture   → references/flat-data.md, furniture.md
<project>/data/complex.json    building and complex, optional → references/complex-data.md
<project>/data/pictures/       pictures for the frames, optional
<project>/src/custom.js        your own pieces, optional      → references/engine.md
<project>/light/               the baked light
<project>/pub/                 the finished page
```

## Order of work

### 1. Collect the source material
Open every file and look at it yourself. Write down what is known exactly, what is only visible by eye, and what is missing.

Ask only what you cannot start without or what is expensive to redo, in one message: who will live there and who works from home; the floor and the ceiling height if the documents do not say; which way the windows face; the city or the address, because the sun depends on it. Assume the rest and put it in `notes`. If the person asked not to be questioned or is not around, assume something sensible, name the assumptions and go on.

If there is only a floor plan and nothing about the complex, start with the apartment: an ordinary building and street are drawn round it. Say that the real courtyard needs a site plan or the name of the complex.

**Language.** Set `lang` in `flat.json` to the language the person writes in, and write room names, notes and place names in it. `en` and `ru` are ready. For another language copy `assets/engine/lang/ru.json` to `<project>/data/<lang>.json` and translate its values; the build lists the phrases that are still missing.

### 2. Turn the plan into coordinates
Read `references/tracing.md` and `references/flat-data.md`. Start from a copy of the example, `assets/demo/data/flat.json`: replacing numbers is easier than remembering fields.

```bash
python3 scripts/check_data.py <project> --over plan.png --scale 84.5 --at 132,96
```
Go on when the script has no complaints and the walls in `shots/plan.png` lie on the walls of the plan. Areas agree with the documents within 5%.

Fill in `place` (latitude, longitude, time zone) and `north` right away: the sun follows them.

### 3. Place the furniture
Read `references/layout-rules.md` and `references/furniture.md`. Start with who lives there and how their day goes, furniture comes after. Two layouts are usually enough.

```bash
python3 scripts/build.py <project> && node --check <project>/.page.js
node scripts/routes.mjs <project> --day "bed, toilet, vanity, kitchen, table, hooks, hall, desk, sofa, bed"
```
Live through a full day in this layout in your head, fix what you find, repeat. This step is what separates a layout from a picture: in the first project it was the one that found the missing dishwasher, the missing hood, the vacuum cleaner with no place to stand, and half of all the later corrections.

### 4. Look at the rooms
```bash
node scripts/rooms.mjs <project> mix <layout> day day
```
Open the sheet and go through every room. There are four designs: Mix, Walnut, Loft and Light oak. If the person gave references, make a design from them through `looks` instead of describing a ready one as if it matched.

### 5. Build the complex
Read `references/complex-data.md` and the second half of `tracing.md`. Check the site plan with the same `check_data.py`, the compass with `node scripts/sun.mjs <project>` (it says which way every window faces and when the room gets sun), then with pictures: the windows are on the right floor and the right side, the view from the window is plausible, the view from above repeats the site plan.

Do not invent amenities the description does not mention. Call anything reconstructed from a picture or from words approximate.

### 6. Bake the light and check the page
Read `references/light-and-checks.md`. First a draft of the main pair to see mistakes, then the final one. Go through the required set of checks there, including the phone.

### 7. Publish and report
Publish `pub/` as a private artifact: first with one design, so that the person can look while the rest of the light is being baked. If the session has no artifacts, hand over an archive.

Keep the answer short: what was built, the three or four main layout decisions, the assumptions worth checking with the developer (window sills, ceiling height, compass directions, risers), the hours when the rooms get sun, and what was not checked (how smooth it is on their phone). Do not present an assumption as a fact.

## When they ask for a change
- Change the data, not the engine. Leave what they liked alone: "redo the kitchen" is no reason to move the closet.
- Furniture or walls moved: `routes.mjs`, a picture, and a new bake for that layout. The courtyard changed: pictures only.
- After publishing, check that the new light maps reached the artifact.
- "Where is the sun at seven in the evening", "will the bedroom be light in winter": `sun.mjs` and the clock on the page answer that, nothing has to be rebuilt.
- An idea like "use the height" or "merge the window sill with a desk" is about every room: go through all of them, not one.

## Other people's and private material
- The developer's pictures and the references are for your eyes. Do not put them on the page. The frames hold pictures the person gave.
- The lot number, the contract, the price and names do not belong on the page, even when they are in the documents.

## Check that everything works
```bash
mkdir -p /tmp/demo && cp -r assets/demo/data /tmp/demo/ && python3 scripts/build.py /tmp/demo && node scripts/rooms.mjs /tmp/demo mix family day day && node scripts/sun.mjs /tmp/demo
```
The sheet appears in `/tmp/demo/shots/day.jpg`. The example is made up entirely: a 61 m² apartment in a complex called Pine Shore.
