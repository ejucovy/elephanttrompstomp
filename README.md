# Elephant Tromp Stomp

You are part elephant, part mammoth. Stomp everything flat, eat it with your trunk, and grow from a calf in a meadow, across one seamless world, until you swallow the Earth, the Sun and the universe.

A 3D browser game: Katamari-style growth with overhead RTS controls. Plain JavaScript modules and a vendored copy of three.js, with no build step. Every model, texture, animation and sound is generated in code.

## Play

```
npm start            # serves http://localhost:8080 (any static file server works)
```

| Input | Action |
| --- | --- |
| Click or tap | Walk there, or stomp that thing |
| Hold | Steer continuously |
| Shift-click | Queue orders |
| WASD or arrows | Walk |
| Space, Q, E | Mega stomp, charge, trumpet |
| G | Pick something up with the trunk, again to throw it |
| F | Open the evolution tree |
| Scroll or pinch, right-drag | Zoom, turn the view |
| Esc, M | Pause, mute |

**World.** One seeded planet you can walk all the way round, streamed in as you go, and then the space it hangs in. There are no levels. At about 11,000 km tall, mega stomp cracks the Earth and you carry on from there. Wild things grow back; towns do not.

**Loose things.** Bales, boulders, cars and even moons that are too big to eat roll or slide when you push them, and stay where you leave them. Thrown things damage what they hit. A stomped hydrant sprays water for good.

**Choices.** The game is meant to be played at your own pace; nothing is on a clock.

- *Diet.* Your last ten bites set how fast you grow: a mix pays up to 40% extra, one kind of food pays 40% less.
- *Alarm.* Eating in towns raises it. Each level pays 20% more evo points and makes defenders shoot more often. Lie low and it fades. Being knocked out costs half your unspent points.
- *Landmarks.* Toppling, throwing or blowing up something heavy against one weakens it, up to five times, so you can take it at two thirds of the usual size. Point at a tall thing to see where it would fall.
- *Herd.* Up to eight calves, three orders: together (more strength), forage (more food), guard (block shots).
- *Snacks.* Up to three saved for when you want them: golden peanut (rampage), ghost chilli (fire stampede), fizzy pop (fizz blast).
- *Plans.* Pick one of three goals, each with its own reward.
- *Giant mice.* They warn you first. They run in straight lines, so choose where to stand.

**Water.** The sea has a depth. You can wade as far as your legs allow; webbed feet let you swim and water-strider feet let you walk on top.

**Evolution.** Every bite earns evo points. Eight body parts each fork into two lines, and every part changes both the sculpted body and the stats. Swap between parts you own at any time.

**Saves.** Autosave every 10 seconds, three slots, and a save code you can paste on another device (Esc, then Save or load).

## Code

| File | What it does |
| --- | --- |
| `src/main.js` | Game loop, orders, growth, enemies, camera, HUD |
| `src/world.js` | The planet, towns, space and streaming. What lives where, sizes and densities |
| `src/genes.js` | The evolution tree: parts, costs, stats and body shapes |
| `src/evo.js` | The evolution screen |
| `src/fun.js` | Diet, alarm, landmarks, dominoes, explosions, the herd, snacks, plans, the mouse |
| `src/collide.js` | Footprints cut from each mesh, exact capsule contact, ray picking |
| `src/save.js` | Slots, save codes, validation |
| `src/elephant.js` | Sculpted body, skeleton, shell fur, skin shader, animation |
| `src/props.js` | Every edible model |
| `src/sdf.js` | Signed-distance sculpting and surface-net meshing |
| `src/materials.js` | Surface, ground, sky and glow shaders |
| `src/post.js` | Ambient occlusion, bloom, focus blur, film grade |
| `src/audio.js` | Synthesised sound and music |

## Check

These need Playwright with Chromium:

```
node tools/check-models.mjs            # every model builds with valid geometry
node tools/world-test.mjs              # geometry maths, and the same seed gives the same world (no browser)
node tools/collision-test.mjs 1        # random bodies charging at walls; an independent check looks for overlaps
node tools/input-test.mjs              # controls, evolution and saves on the real page
node tools/toss-test.mjs /tmp          # rolling, throwing, hydrants, water, and getting out of tight spots
node tools/fun-test.mjs /tmp           # everything in fun.js
node tools/shot.mjs /tmp run:77        # a bot plays seed 77 to the win screen, checking for overlap every frame
node tools/shot.mjs /tmp at:city:12    # screenshot a place at a size
```
