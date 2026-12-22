# Elephant Tromp Stomp

You are part elephant, part mammoth. Stomp everything flat, eat it with your trunk, and grow from a calf in a meadow until you swallow the Earth, the Sun and the universe.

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
| Scroll or pinch, right-drag | Zoom, turn the view |
| Esc, M | Pause, mute |

You can stomp anything up to 1.2 times your height. Each world has one landmark: grow big enough, eat it, and you transform into the next form. Trumpeting freezes everything nearby and hoovers up whatever is already flat.

## Code

| File | What it does |
| --- | --- |
| `src/main.js` | Game loop, orders, growth, enemies, camera, HUD |
| `src/stages.js` | The six worlds: spawn lists, sizes, light, colours. Balance lives here |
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
node tools/input-test.mjs              # mouse, keyboard and touch on the real page
node tools/shot.mjs /tmp run           # a bot plays the whole game to the win screen
node tools/shot.mjs /tmp stage:2:4     # screenshot world 2 (from 0) at size 4
```
