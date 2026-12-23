# apartment-3d-tour

A skill for Claude, ChatGPT and Codex that turns a floor plan and a description of the residential complex into an interactive 3D tour: a single web page you can open on a phone or a computer.

![A day in the apartment: the sun crosses the rooms, the lamps come on in the evening](docs/day.gif)

## What you get

- **The apartment** on the whole screen: furniture, four designs, several layouts, cutaways, adjustable wall height.
- **A clock and the real sun.** Turn the time and the date, and the sun stands where it does in life, worked out from the location of the building and the compass. You see which rooms it reaches and when.
- **Lamps** with a switch, or on by themselves when it gets dark. Curtains too.
- **A walk** through the rooms and around the grounds, including the archways into the courtyards.
- **The building and the complex**: the facade with your windows on the right floor, the site plan, summer and winter.
- **Pictures** in the frames: your own, in several sets if you like.

| | |
|---|---|
| ![Living room by day](docs/room-day.jpg) | ![Living room in the evening](docs/room-evening.jpg) |
| ![Autumn sun in the children's room](docs/sun-patch.jpg) | ![The building from the street](docs/house.jpg) |
| ![The complex in summer](docs/complex-summer.jpg) | ![The complex in winter](docs/complex-winter.jpg) |

Everything in the pictures is the made-up example that comes with the skill: a 61 m² apartment in a complex called Pine Shore.

## Install

The skill was built and tested in Claude. ChatGPT and Codex read the same `SKILL.md` format, but it has not been tried there yet. Building the page takes only Python. The checks and the soft light also need Node, Chromium and gcc; without them the page still works, with flatter light.

### Claude

**App.** Download [apartment-3d-tour.skill](https://github.com/Gaivoronsky/apartment-3d-tour/raw/main/apartment-3d-tour.skill) and upload it in the settings, in the section for skills.

**Claude Code.** Run:

```bash
claude plugin marketplace add Gaivoronsky/apartment-3d-tour
claude plugin install apartment-3d-tour@gaivoronsky
```

Or copy the folder `skills/apartment-3d-tour` to `~/.claude/skills/`.

### ChatGPT

1. Download [apartment-3d-tour.skill](https://github.com/Gaivoronsky/apartment-3d-tour/raw/main/apartment-3d-tour.skill).
2. In ChatGPT open **Plugins**, then the **Skills** tab.
3. Choose **Add**, then **Upload from your computer**, and pick the file. It is an ordinary ZIP archive: if the window accepts only `.zip`, rename it.
4. In a new chat type `@`, select the skill and attach your floor plan.

OpenAI offers skills on the Business, Enterprise, Healthcare and Edu plans, and a workspace admin can switch uploads off. See [Skills in ChatGPT](https://help.openai.com/en/articles/20001066-skills-in-chatgpt).

### Codex

```bash
git clone --depth 1 https://github.com/Gaivoronsky/apartment-3d-tour
mkdir -p ~/.agents/skills
cp -r apartment-3d-tour/skills/apartment-3d-tour ~/.agents/skills/
```

Then mention it as `$apartment-3d-tour`.

## Use

Attach a floor plan and write in plain words, for example:

> Here is my floor plan. 7th floor, windows to the south, Copenhagen. There are two of us, one works from home. Make a 3D tour.

> Here are the floor plan and the site plan. Show the apartment, the building from outside and the courtyard.

> When does the bedroom get sun in winter?

The more is known, the closer the model: wall sizes, ceiling height, floor, compass directions, city. The assistant assumes what is missing and lists the assumptions.

The page can speak English, Russian or another language. It follows the one you write in, and a new language is one JSON file with translations.

## Try it without an assistant

You need Node and Python with Pillow and numpy, Playwright with Chromium for the pictures and checks, and gcc for baking the light.

```bash
cd skills/apartment-3d-tour
mkdir -p /tmp/demo && cp -r assets/demo/data /tmp/demo/
python3 scripts/build.py /tmp/demo                 # the page: /tmp/demo/pub/index.html
node scripts/sun.mjs /tmp/demo                     # sun hours by room
python3 scripts/bake/bake.py /tmp/demo mix-family  # soft light, 3-10 minutes
python3 scripts/build.py /tmp/demo                 # build again, now with the light
```

Open the page through any local server, for example `python3 -m http.server -d /tmp/demo/pub`.

## How it is made

| Path | What is there |
|---|---|
| `SKILL.md` | the order of work for the assistant |
| `references/` | from a plan to coordinates, layout rules, data format, light and checks |
| `assets/engine/` | the engine of the page, on three.js r128 |
| `assets/demo/` | the made-up example |
| `scripts/` | build, data checks, passages, walking, sun, pictures, light baking |

An apartment and its complex are described by two files, `flat.json` and `complex.json`. The engine stays the same for every apartment.

## Limits

- This is a model for choosing and discussing. Construction and remodelling need measurements and a proper project.
- Sun hours take the buildings around into account, but not trees or clouds, and do not replace a certified insolation study.
- Grounds restored from a picture or a description are approximate.

## License

[MIT](LICENSE)
