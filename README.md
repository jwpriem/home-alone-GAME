# Kevin's huis

A browser game inspired by Home Alone, built with Three.js. Kevin has to protect the house from two burglars.

Play it by opening `index.html` through any static web server, for example:

```
python3 -m http.server 8000
```

## Controls

Camera (V to switch): behind Kevin (default, like Roblox/Fortnite), first person, or the isometric overview.

- Mouse (click the game first) or left/right arrows: look around (behind Kevin / first person)
- A/D: step sideways (behind Kevin / first person) or turn (overview)

- W/S or up/down: walk forward and backward
- A/D or left/right: turn
- Shift: run
- Mouse wheel: zoom
- 1-5: choose a trap, E or space: place it, Q: pick it up again
- Esc or P: pause, M: sound on/off, H: show or hide controls

## Plan

1. The house and Kevin (done): isometric 3D house, walk around, explore all rooms.
2. Preparation (done): a 3 minute countdown, place traps from the film (toy cars, ornaments, ice, blowtorch, paint cans).
3. The burglars arrive (done): Harry and Marv break in, search the house, chase Kevin when they see or hear him, fall for traps. Survive 2 minutes until the police arrive.
4. Atmosphere and polish (done): generated music and sound effects, title screen, minimap, phase banners, comic pop-ups, danger vignette, pause menu, star rating, police at the end.

## Structure

- `index.html`, `style.css`: page and HUD
- `src/main.js`: renderer, camera, input, HUD, game loop
- `src/house.js`: rooms, walls, furniture, outside
- `src/kevin.js`: Kevin's model, walking and collisions
- `src/traps.js`: trap types, models, placement rules and pick-up
- `src/burglars.js`: Harry and Marv, their behaviour, visible view cones and trap reactions
- `src/nav.js`: grid pathfinding (A*) and line of sight for the burglars
- `src/audio.js`: music and sound effects made with Web Audio (no sound files)
- `src/textures.js`: procedural textures (no image files needed)
- `vendor/three.module.min.js`: Three.js r170 (MIT, see `vendor/THREE-LICENSE`)

Deployed as a static site on DigitalOcean App Platform.
