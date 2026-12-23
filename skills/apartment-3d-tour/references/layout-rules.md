# Placing furniture: how to think

A beautiful picture with a sofa across the passage is useless. The order: who lives there → their day → what is needed → the layout → a check with numbers → the day once more.

## Who lives there
How many people, children and their age, who works from home, overnight guests, animals, sport, hobbies. One working adult means one workplace: a second desk "just in case" eats a room. If you cannot ask, make two layouts (a family with a child and a couple) and say so.

If a room may change its role (children's room ↔ study), keep the shared part the same, and put sockets, light and the wardrobe where both cases need them: switching without renovation is a strong side of a layout.

## Minimum sizes, m

| What | Comfortable | Tight |
|---|---|---|
| A passage everyone uses | 0.9 | 0.7 |
| A passage to the bed or the window | 0.7 | 0.55 |
| In front of the kitchen row (an open dishwasher and a person) | 1.2 | 1.0 |
| Between two kitchen rows | 1.2–1.4 | 1.1 |
| In front of a wardrobe with hinged doors | 0.9 | 0.7 |
| Behind a chair, when people walk there | 0.9 | 0.6 |
| Sofa to coffee table | 0.4 | 0.3 |
| In front of a washing machine, a toilet, a basin | 0.7 | 0.6 |
| A place at the table, per person | 0.6 | 0.55 |
| Screen to eyes | 1.5 diagonals | 1.2 |

## What life is awkward without
Go through every line before you call a layout finished:
- **Kitchen**: fridge, sink, dishwasher, hob, hood, 0.8 m of worktop between the sink and the hob, oven, a place for the microwave and the kettle, bins and sorting.
- **Laundry**: machine, dryer or a place to dry clothes, a hamper next to the bathroom.
- **Hall**: hooks for today, a wardrobe for the season, a bench, shoes, a shelf for keys, a full-length mirror.
- **Household**: vacuum cleaner, ironing board, stepladder, suitcases, the holiday tree, water and paper in packs.
- **Bedroom**: bedside tables on both sides, a lamp at each, curtains, 2 m of wardrobe in total for two.
- **Children's room**: a desk by the light, room to play on the floor, storage at the child's height, locks on the windows, nothing to climb on under a window.
- **Climate**: indoor units do not blow at the bed or the desk, outdoor ones have a place.
- **Guests**: where six people sit, where a grandmother sleeps.

Do not break what is done and works. If the person said that the closet suits them, the closet stays as it is, even when you see a "better" way.

## A high ceiling
From 2.9 m up the top usually stands empty. The line of ordinary cabinets is 2.5 m (`line`), and above it is a second tier for things used rarely: `wardrobe`, `pantry` and tall kitchen modules get it by themselves. Over doors and passages: `gallery`, `upper`. In a children's room: `loft`, if 0.9 m or more remains above the mattress.

## Windows
Tall furniture in front of a window is a mistake (`routes.mjs` sees it). Good moves: a desk that continues the window sill (`desk` with `sill`), a sofa with its back to the window and a gap for the curtains, a low dresser under the window. The sash must open: nothing taller than the sill within its arc.

## Checking with numbers
```bash
node scripts/routes.mjs <project> [layout] --day "bed, toilet, vanity, wardrobe, kitchen, table, hooks, hall, desk, sofa, bed"
```
It shows furniture inside walls and inside other furniture, cabinets in front of windows, pieces nobody can reach, the narrowest place on the way to every room, and the route of the day in metres. A stop is the name of a piece (`table`, the second one is `table#2`), its `id`, or the `id` of a room.

Before you call a place narrow, look at what narrows it: the printed coordinates may be a doorway, not furniture.

## The day
Go through the day of everyone who lives there by the hour: two people getting up with one bathroom, breakfast, getting ready at the door, work with calls, laundry, cooking, the child asleep while the adults watch a film, guests, a trip to the toilet at night. At every step: where is it kept, where do I put it down, who is in the way, where is it dark. Write three lists: **what is missing, what is awkward, what is superfluous**. Fix what can be fixed and repeat the check. Show the person a short result: what you changed and why.
