# From a picture to coordinates

The accuracy of the model is decided here. A wall that is 20 cm off later becomes "the sofa does not fit", so the comparison with the plan is not optional.

## The floor plan

**1. Find the scale.** From the most to the least reliable:
1. the dimension lines on the plan (official floor plans, the annex to the contract, working drawings);
2. room areas: take a rectangular room, measure its sides in pixels, `px_per_m = sqrt(w_px * h_px / area)`. Do it for two or three rooms: a spread of more than 3% means that the plan is not to scale or that you measure along wall axes instead of faces;
3. a door leaf of 0.8 m, an entrance door of 0.9–1.0 m: only as a cross-check.

Horizontal and vertical scale can differ when the picture was stretched. Check on rooms of different shapes.

**2. Take the faces.** By pixels, not by eye:
```bash
python3 scripts/edges.py plan.jpg --row 250 --row 540 --col 200 --col 500        # where the tone changes along rows and columns
python3 scripts/edges.py plan.jpg --row 440 --scale 68.6 --at 97.5,141.5          # the same, in metres
python3 scripts/edges.py plan.jpg --crop 380,400,560,600 --zoom 4 --out part.png   # a piece, enlarged
```
Draw lines through every room and along every wall: along a wall you see the openings, across it the thickness. Labels and furniture on the plan give jumps too, so choose rows that miss them. Straighten a hand-drawn, pale or skewed plan and raise its contrast first, then measure the rest on enlarged pieces.

**3. Write `flat.json`.** Rooms by their inner faces, walls between them. Outer walls are usually thicker (0.3–0.5 m), walls between apartments about 0.2, partitions 0.08–0.12. Take an unknown thickness from the gap between rooms on the plan.

**4. Compare.**
```bash
python3 scripts/check_data.py <project> --over plan.png --scale 84.5 --at 132,96
```
`--scale` is pixels per metre, `--at` is the pixel of the point (0, 0). Open `shots/plan.png`: the red wall outlines must lie on the walls of the plan over the whole apartment, not just in one corner. The script compares areas with the documents and looks for gaps, rooms without a way in, and openings that miss their wall.

**5. Read the symbols.** The arc at a door shows the hinges and the side it opens to. A dashed line: a mezzanine, a beam, the edge of a zone. Squares with diagonals: ventilation shafts and risers, they cannot be moved. A "balcony" on a small plan is sometimes a basket for the outdoor unit of an air conditioner: check the area (less than 1.5 m²) and the contract before you put chairs there.

What a plan almost never tells: the height of the window sill (usually 0.8–0.9, in new buildings 0.6 or down to the floor), the height of the window, the finished ceiling height, the compass directions. Ask, or assume and write it in `notes`.

**A layout in words or sizes, with no picture** works as well: lay the rooms out on a grid, draw it with `check_data.py` and show the person `shots/plan.png` before the furniture.

## The site plan

**There is a picture of it.** Scale: the scale bar; the length of a building if its metres are known; a driveway 6 m wide; a parking space of 2.5 × 5.3 m; football pitches and courts. Use two independent signs. Take two opposite corners of each building and restore the others with right angles. Compare:
```bash
python3 scripts/check_data.py <project> --over-site site.png --site-scale 2.4 --site-at 40,60
```

**The site plan is drawn in perspective.** It cannot be measured directly. Find 4 or more points whose position on the ground is known, compute a homography (`cv2.findHomography`) and convert the corners. The accuracy is 3–5 m; say so honestly.

**Number of floors.** From the description or the labels on the site plan. On a rendering, count rows of windows on a sharp frame, better on two different ones; the accuracy is ±1 floor. Split a building with sections of different height into parts.

**There are only words.** "Five concrete buildings of 9–16 floors, our own kindergarten, five minutes to the park": put together a plausible scheme with these facts and add nothing on top, because people take an invented pool for a real one. Write in `notes`: "The positions of the buildings are indicative, restored from a description".

**An address or the name of the complex.** Look for the developer's site, the official register of new developments, a map. WebFetch does not return pictures, a browser is needed for them. Other people's renderings are a reference for the eyes; do not put them into the model or on the page.

## Where the apartment is in the building
Three things are needed: the section, the floor, and how the apartment is turned. A plan of the floor with the apartment highlighted, a north arrow and the view from the window in the listing help. Set `flat.at` and `flat.turn` so that the outer wall lies on the outline of the building and the windows look outside. Use common sense: the floor is not above the number of floors of **this very section**; if the section is lower than its neighbour, the neighbour is visible or blocks the view.
