# Kevin's huis

A browser game inspired by Home Alone, built with Three.js. Kevin has to protect the house from two burglars.

Play it by opening `index.html` through any static web server, for example:

```
python3 -m http.server 8000
```

## Controls

- W/S or up/down: walk forward and backward
- A/D or left/right: turn
- Shift: run
- Mouse wheel: zoom

## Plan

1. The house and Kevin (done): isometric 3D house, walk around, explore all rooms.
2. Preparation: a countdown until the burglars arrive, place traps from the film.
3. The burglars arrive: two burglars search for Kevin, fall into traps, noise meter.
4. Atmosphere and polish: sound, start and end screens.

## Structure

- `index.html`, `style.css`: page and HUD
- `src/main.js`: renderer, camera, input, HUD, game loop
- `src/house.js`: rooms, walls, furniture, outside
- `src/kevin.js`: Kevin's model, walking and collisions
- `src/textures.js`: procedural textures (no image files needed)
- `vendor/three.module.min.js`: Three.js r170 (MIT, see `vendor/THREE-LICENSE`)

Deployed as a static site on DigitalOcean App Platform.
