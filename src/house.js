// Builds the McCallister-style house as a warm Christmas diorama: rooms, walls with real
// window openings, detailed furniture, lamps and the snowy outside.
// Units are metres. x runs west -> east (0..20), z runs north -> south (0..14).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { LEVEL } from './level.js?v=20261223134635';
import * as tex from './textures.js?v=20261223134635';

export const WALL_H = 3.2;
// Level 4 is played in the hotel; level 5 starts at its front door and runs through the city.
const HOTEL = LEVEL === 4 || LEVEL === 5;
// The whole house is built at this scale: rooms, doors and furniture are 15%
// bigger than the floor plan numbers below, while Kevin and the burglars keep
// their size, so there is more room to run around.
export const S = 1.15;
const T = 0.2; // wall thickness

// ---------- Floors and ramps ----------
// Floors: 0 = ground floor, 1 = first floor (and the treehouse), 2 = roof, 3 = basement.
// Ramps (stairs and ladders) join two floors; walking along one changes your height.
// Everything exported here is in world units (scaled).
const UP = 0.27 * 12; // first floor height in floor plan units
export const FLOOR_Y = UP * S;
export const floorY = f => [0, FLOOR_Y, 2 * FLOOR_Y, -FLOOR_Y][f];
// axis: the direction it climbs along; lo / hi: the coordinate of the low and the high end;
// c0..c1: its width across; from: the lower floor, to: the upper floor.
const ramp = (axis, lo, hi, c0, c1, from, to, name) => ({ axis, lo: lo * S, hi: hi * S, c0: c0 * S, c1: c1 * S, from, to, name });
export const RAMPS = [ramp('z', 12.64, 7.03, 10.6, 11.8, 0, 1, 'stairs')];
if (LEVEL === 2) RAMPS.push(
  ramp('z', 12.8, 9.8, 8.0, 9.0, 1, 2, 'attic'), // ladder from the landing up through the hatch to the roof
  ramp('x', 16.4, 13.0, 12.6, 13.75, 3, 0, 'cellar'), // cellar stairs in the dining room
  ramp('z', -5.2, -8.5, 2.6, 3.4, 0, 1, 'tree'), // ladder up the treehouse
);
const MAIN = RAMPS[0];
export const STAIRS = { x0: MAIN.c0, x1: MAIN.c1, zTop: MAIN.hi, zBot: MAIN.lo, x: (MAIN.c0 + MAIN.c1) / 2 };
const inRamp = (r, x, z) => {
  const a = r.axis === 'z' ? z : x, c = r.axis === 'z' ? x : z;
  return c > r.c0 && c < r.c1 && a > Math.min(r.lo, r.hi) && a < Math.max(r.lo, r.hi);
};
const rampHeight = (r, x, z) => {
  const a = r.axis === 'z' ? z : x;
  const t = Math.min(1, Math.max(0, (a - r.lo) / (r.hi - r.lo)));
  return floorY(r.from) + t * (floorY(r.to) - floorY(r.from));
};
// The ramp at (x, z) for someone on floor f (any floor when f is left out).
export const rampAt = (x, z, f) => RAMPS.find(r => (f === undefined || r.from === f || r.to === f) && inRamp(r, x, z)) || null;
export const onStairs = (x, z, f) => !!rampAt(x, z, f);
export const onMainStairs = (x, z) => inRamp(MAIN, x, z);
// Height and floor at (x, z) for someone who was on floor f.
export function levelAt(x, z, f) {
  const r = rampAt(x, z, f);
  if (r) {
    const y = rampHeight(r, x, z);
    return { y, floor: Math.abs(y - floorY(r.to)) < Math.abs(y - floorY(r.from)) ? r.to : r.from };
  }
  return { y: floorY(f), floor: f };
}
// Where to walk on floor f to get one floor closer to floor target (for the arrow that shows the way).
export function wayTo(f, target) {
  const end = (name, top) => {
    const r = RAMPS.find(q => q.name === name);
    const a = (top ? r.hi : r.lo) + Math.sign(top ? r.hi - r.lo : r.lo - r.hi) * 0.6, c = (r.c0 + r.c1) / 2;
    return r.axis === 'z' ? { x: c, z: a } : { x: a, z: c };
  };
  if (f === 0) return target === 3 ? end('cellar', true) : end('stairs', false);
  if (f === 1) return target === 2 ? end('attic', false) : end('stairs', true);
  if (f === 2) return end('attic', true);
  return end('cellar', false);
}
// Can a body of radius r stand at (x, z), coming from height y on floor f?
// Returns the new { y, floor }, or null when a wall, furniture or a drop is in the way.
export function stepTo(colliders, x, z, y, f, r) {
  const l = levelAt(x, z, f);
  if (Math.abs(l.y - y) > 0.45) return null;
  // upstairs, the treehouse and the roof only have floor where a room (or a ramp) is: no walking on air
  if ((l.floor === 1 || l.floor === 2 || LEVEL === 3 || LEVEL === 5) && !rampAt(x, z, f) && !roomAt(x, z, l.floor)) return null;
  for (const c of colliders) {
    if (c.floor === l.floor && !c.burglarOnly && x + r > c.minX && x - r < c.maxX && z + r > c.minZ && z - r < c.maxZ) return null;
  }
  return l;
}
const SILL = 0.95, LINTEL = 2.35, WIN_W = 1.3;

export const ROOMS = [
  { id: 'hall', name: 'Hal', x0: 7, x1: 12, z0: 5, z1: 14, floor: 'planks' },
  { id: 'living', name: 'Woonkamer', x0: 0, x1: 7, z0: 5, z1: 14, floor: 'planks' },
  { id: 'den', name: 'Studeerkamer', x0: 0, x1: 7, z0: 0, z1: 5, floor: 'planks' },
  { id: 'kitchen', name: 'Keuken', x0: 7, x1: 20, z0: 0, z1: 5, floor: 'tiles' },
  { id: 'dining', name: 'Eetkamer', x0: 12, x1: 20, z0: 5, z1: 14, floor: 'planks' },
];

// Walls: from a to b, axis aligned. gaps are [from, to, kind] along the wall:
// no kind = open doorway, 'door'/'front' = closed door, 'window' = window opening.
const win = c => [c - WIN_W / 2, c + WIN_W / 2, 'window'];
export const UP_ROOMS = [
  { id: 'landing', name: 'Overloop', x0: 7, x1: 12, z0: 0, z1: 14, floor: 'planks' },
  { id: 'kevinroom', name: 'Kevins kamer', x0: 0, x1: 7, z0: 0, z1: 6, floor: 'planks' },
  { id: 'parents', name: 'Slaapkamer ouders', x0: 0, x1: 7, z0: 6, z1: 14, floor: 'planks' },
  { id: 'buzz', name: 'Kamer van Buzz', x0: 12, x1: 20, z0: 0, z1: 5.5, floor: 'planks' },
  { id: 'bath', name: 'Badkamer', x0: 12, x1: 20, z0: 5.5, z1: 14, floor: 'tiles' },
];
const UP_WALLS = [
  { a: [-T / 2, 0], b: [20 + T / 2, 0], ext: '+z', gaps: [win(3.5), win(9.5), win(16)] },
  { a: [-T / 2, 14], b: [20 + T / 2, 14], ext: '-z', gaps: [win(3.5), win(9), win(16)] },
  { a: [0, 0], b: [0, 14], ext: '+x', gaps: [win(3), win(10)] },
  { a: [20, 0], b: [20, 14], ext: '-x', gaps: [win(2.7), win(10)] },
  { a: [7, 0], b: [7, 14], gaps: [[3.2, 4.4], [8.6, 9.8]] },
  { a: [0, 6], b: [7, 6] },
  { a: [12, 0], b: [12, 14], gaps: [[2, 3.2], [5.7, 6.95]] },
  { a: [12, 5.5], b: [20, 5.5] },
];
const WALLS = [
  { a: [-T / 2, 0], b: [20 + T / 2, 0], ext: '+z', gaps: [win(3.5), win(10), win(13), [16, 17.2, 'door']] },
  { a: [-T / 2, 14], b: [20 + T / 2, 14], ext: '-z', gaps: [[8.6, 10.0, 'front']] },
  { a: [0, 0], b: [0, 14], ext: '+x', gaps: [win(4.1), win(7), win(12)] },
  { a: [20, 0], b: [20, 14], ext: '-x' },
  { a: [7, 0], b: [7, 14], gaps: [[2, 3.2], [8, 11]] },
  { a: [0, 5], b: [7, 5], gaps: [[3, 4.2]] },
  { a: [7, 5], b: [20, 5], gaps: [[8.5, 10.3], [15, 16.5]] },
  { a: [12, 5], b: [12, 14], gaps: [[5.3, 6.8]] },
];

// Level 4: Grand Hotel Poolster. The same footprint and grand staircase, but other rooms:
// a marble lobby with a revolving door, the luggage room, the bar, a service corridor,
// the kitchen (with the goods lift) and the restaurant; upstairs a corridor with guest rooms.
if (HOTEL) {
  ROOMS.splice(0, ROOMS.length,
    { id: 'lobby', name: 'Lobby', x0: 5, x1: 15, z0: 4, z1: 14, floor: 'marble' },
    { id: 'luggage', name: 'Bagageruimte', x0: 0, x1: 5, z0: 7, z1: 14, floor: 'planks' },
    { id: 'bar', name: 'Hotelbar', x0: 0, x1: 5, z0: 0, z1: 7, floor: 'carpet' },
    { id: 'service', name: 'Dienstgang', x0: 5, x1: 15, z0: 0, z1: 4, floor: 'tiles' },
    { id: 'kitchen', name: 'Hotelkeuken', x0: 15, x1: 20, z0: 0, z1: 8, floor: 'tiles' },
    { id: 'restaurant', name: 'Restaurant', x0: 15, x1: 20, z0: 8, z1: 14, floor: 'planks' },
  );
  UP_ROOMS.splice(0, UP_ROOMS.length,
    { id: 'landing', name: 'Gang', x0: 7, x1: 13, z0: 0, z1: 14, floor: 'carpet' },
    { id: 'suite', name: 'Jouw suite', x0: 0, x1: 7, z0: 0, z1: 7, floor: 'carpet' },
    { id: 'room13', name: 'Kamer 13', x0: 0, x1: 7, z0: 7, z1: 14, floor: 'carpet' },
    { id: 'linen', name: 'Linnenkamer', x0: 13, x1: 20, z0: 0, z1: 6, floor: 'tiles' },
    { id: 'room14', name: 'Kamer 14', x0: 13, x1: 20, z0: 6, z1: 14, floor: 'carpet' },
  );
  WALLS.splice(0, WALLS.length,
    { a: [-T / 2, 0], b: [20 + T / 2, 0], ext: '+z', gaps: [win(2.5), win(10), win(13.5)] },
    { a: [-T / 2, 14], b: [20 + T / 2, 14], ext: '-z', gaps: [win(2.5), win(6.3), [8.2, 10.4, 'open'], win(12.9), win(17.5)] },
    { a: [0, 0], b: [0, 14], ext: '+x', gaps: [win(3.5), win(10.5)] },
    { a: [20, 0], b: [20, 14], ext: '-x', gaps: [win(11)] },
    { a: [5, 0], b: [5, 14], gaps: [[1.4, 2.8], [5, 6.2], [9.4, 11.6]] },
    { a: [0, 7], b: [5, 7], gaps: [[2, 3.2]] },
    { a: [5, 4], b: [15, 4], gaps: [[12.3, 13.7]] },
    { a: [15, 0], b: [15, 14], gaps: [[1.5, 3], [5.4, 6.8], [9.8, 12]] },
    { a: [15, 8], b: [20, 8], gaps: [[16.8, 18.2]] },
  );
  UP_WALLS.splice(0, UP_WALLS.length,
    { a: [-T / 2, 0], b: [20 + T / 2, 0], ext: '+z', gaps: [win(3.5), win(10), win(16)] },
    { a: [-T / 2, 14], b: [20 + T / 2, 14], ext: '-z', gaps: [win(3.5), win(10), win(16.5)] },
    { a: [0, 0], b: [0, 14], ext: '+x', gaps: [win(3), win(10.5)] },
    { a: [20, 0], b: [20, 14], ext: '-x', gaps: [win(9), win(12)] },
    { a: [7, 0], b: [7, 14], gaps: [[3, 4.2], [9.4, 10.6]] },
    { a: [0, 7], b: [7, 7] },
    { a: [13, 0], b: [13, 14], gaps: [[2.6, 3.8], [8.8, 10]] },
    { a: [13, 6], b: [20, 6] },
  );
}

const std = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.7, ...extra });
// Colours above 1 so only these glow with bloom.
const glow = (hex, k = 3) => new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k) });

const floorTex = (kind, w, d) => kind === 'tiles' ? tex.tiles(w, d) : kind === 'marble' ? tex.marble(w, d) : kind === 'carpet' ? tex.carpet(w, d) : tex.woodFloor(w, d);

export function buildHouse(scene, quality = 'high') {
  const colliders = [];
  const walls = [];
  const lights = [];
  const twinkles = [];
  const flames = [];
  const root = new THREE.Group();
  root.scale.setScalar(S);
  scene.add(root);

  // Shared materials, so that meshes can be merged per material.
  const M = {
    mahogany: std(0x5a2414, { roughness: 0.45 }),
    darkWood: std(0x3a1a0e, { roughness: 0.5 }),
    cream: std(0xefe6d2, { roughness: 0.6 }),
    brass: std(0xd9a750, { metalness: 0.9, roughness: 0.3 }),
    black: std(0x1a1a1c, { roughness: 0.5 }),
    white: std(0xf2efe8, { roughness: 0.35 }),
    steel: std(0xc9ccd2, { metalness: 0.7, roughness: 0.3 }),
    cabinet: std(0xe9e2d2, { roughness: 0.5 }),
    cabinetDoor: std(0xdcd4c2, { roughness: 0.5 }),
    counter: std(0xd9d2c3, { roughness: 0.25 }),
    trunk: std(0x4a3222),
    needle: std(0x1d4a32, { roughness: 0.85 }),
    snow: std(0xf1f5fb, { roughness: 0.9 }),
    lampShade: new THREE.MeshStandardMaterial({ color: 0xffe2b0, emissive: 0xffc27a, emissiveIntensity: 1.2, side: THREE.DoubleSide }),
    greenShade: new THREE.MeshStandardMaterial({ color: 0x1f4a35, side: THREE.DoubleSide, roughness: 0.4 }),
    green: tex.fabric(0x2c5a3c),
    red: tex.fabric(0x8e1f26),
    curtain: tex.fabric(0x9e1f26, 0.6),
    navy: tex.fabric(0x3a4a6a),
    brickIn: tex.brick(),
    frame: std(0xb8893a, { metalness: 0.6, roughness: 0.35 }),
    glass: new THREE.MeshStandardMaterial({ color: 0x9fb8d8, transparent: true, opacity: 0.12, roughness: 0.05, metalness: 0.2 }),
  };

  let floor = 0; // which floor the colliders and walls being built belong to
  let base = root; // default parent for new meshes
  let shadows = true; // the first floor neither casts nor receives shadows (cheaper, and it would darken downstairs)
  const addCollider = (cx, cz, w, d, extra = {}) => colliders.push({ minX: cx - w / 2, maxX: cx + w / 2, minZ: cz - d / 2, maxZ: cz + d / 2, floor, ...extra });

  // Mesh helpers: base sits on y.
  function mesh(geo, mat, x, y, z, parent = base, shadow = true) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = shadow && shadows;
    parent.add(m);
    return m;
  }
  const box = (w, h, d, mat, x, y, z, parent) => mesh(new THREE.BoxGeometry(w, h, d), mat, x, y + h / 2, z, parent);
  const rbox = (w, h, d, r, mat, x, y, z, parent) => mesh(new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2, h / 2, d / 2)), mat, x, y + h / 2, z, parent);
  const cyl = (rt, rb, h, mat, x, y, z, parent, seg = 14) => mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat, x, y + h / 2, z, parent);
  const group = (x, z, rot = 0) => { const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rot; base.add(g); return g; };
  // tapered square leg
  const leg = (h, mat, x, z, parent, top = 0.045, bottom = 0.028) => {
    const m = cyl(top, bottom, h, mat, x, 0, z, parent, 4);
    m.rotation.y = Math.PI / 4;
    return m;
  };
  function pointLight(color, intensity, x, y, z, { shadow = false, distance = 12, flicker = false, outside = false /* minor: switched off on slow machines */ } = {}) {
    const l = new THREE.PointLight(color, intensity, distance, 2);
    l.position.set(x, y, z);
    l.userData.minor = outside;
    if (shadow && quality === 'high') {
      l.userData.shadow = true;
      l.castShadow = true;
      l.shadow.mapSize.set(512, 512);
      l.shadow.bias = -0.004;
      l.shadow.radius = 4;
    }
    root.add(l);
    lights.push({ light: l, base: intensity, flicker });
    return l;
  }

  // ---------- Outside ----------
  // (level 2: with a hole where the cellar stairs go down)
  const groundGeo = (() => {
    if (LEVEL !== 2) return new THREE.PlaneGeometry(140, 140);
    const sh = new THREE.Shape([new THREE.Vector2(-70, -70), new THREE.Vector2(70, -70), new THREE.Vector2(70, 70), new THREE.Vector2(-70, 70)]);
    sh.holes.push(new THREE.Path([new THREE.Vector2(3, -6.75), new THREE.Vector2(3, -5.6), new THREE.Vector2(6.4, -5.6), new THREE.Vector2(6.4, -6.75)]));
    return new THREE.ShapeGeometry(sh);
  })();
  const snowGround = mesh(groundGeo, std(0xcfd9ea, { roughness: 0.95 }), 10, -0.02, 7, root, false);
  snowGround.rotation.x = -Math.PI / 2;
  snowGround.receiveShadow = true;
  if (!HOTEL) {
    const path = mesh(new THREE.PlaneGeometry(1.6, 10), std(0x6f7480, { roughness: 0.9 }), 9.3, -0.01, 19, root, false);
    path.rotation.x = -Math.PI / 2;
    path.receiveShadow = true;
  }
  const street = mesh(new THREE.PlaneGeometry(140, 7), std(0x2e333c, { roughness: 0.8 }), 10, -0.005, 27.5, root, false);
  street.rotation.x = -Math.PI / 2;
  street.receiveShadow = true;
  rbox(2.4, 0.2, 1.2, 0.04, std(0x8f8a84), 9.3, 0, 14.7); // porch step
  const stone = std(0x6d6862);
  box(20.4, 0.12, 0.3, stone, 10, 0, -0.25); // foundation
  box(0.3, 0.12, 14.4, stone, -0.25, 0, 7);

  const pine = (x, z, s) => {
    const g = group(x, z);
    cyl(0.12 * s, 0.16 * s, 0.8 * s, M.trunk, 0, 0, 0, g);
    [[1.6, 1.6, 0.6], [1.25, 1.35, 1.5], [0.85, 1.1, 2.3], [0.5, 0.8, 2.95]].forEach(([r, h, y]) => {
      mesh(new THREE.ConeGeometry(r * s, h * s, 12), M.needle, 0, (y + h / 2 - 0.4) * s, 0, g);
      mesh(new THREE.ConeGeometry(r * s * 0.72, h * s * 0.36, 12), M.snow, 0, (y + h - 0.55) * s, 0, g, false);
    });
  };
  [[-4, 3, 1.4], [-5, 11, 1.1], [24, 2, 1.3], [25, 12, 1.5], [3, 19, 1.2], [16, 20, 1], [-3, -5, 1.6], [12, -5, 1.3], [22, -4, 1], [-8, 6, 1.2], [6, -7, 1.1]].forEach(p => !HOTEL && pine(...p));
  [[-0.9, 2, 1.6], [-0.9, 9, 2.2], [6, -0.9, 1.8], [18, -1, 2]].forEach(([x, z, s]) => {
    const pile = mesh(new THREE.SphereGeometry(s * 0.5, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), M.snow, x, 0, z, root, false);
    pile.scale.y = 0.4;
    pile.receiveShadow = true;
  });

  const lampPost = std(0x1c1c1c, { metalness: 0.6 });
  const streetLamp = (x, z) => {
    cyl(0.06, 0.08, 3, lampPost, x, 0, z);
    mesh(new THREE.SphereGeometry(0.2, 16, 10), glow(0xffd58a, 4), x, 3.1, z, root, false);
    // no real light: the glowing bulb and the moon are enough out here, and
    // every point light costs time on every pixel
  };
  streetLamp(7.6, 23.6);
  streetLamp(19, 23.6);

  // ---------- Floors ----------
  const CELLAR_HOLE = { x0: 13.0, x1: 16.4, z0: 12.6, z1: 13.75 };
  for (const r of ROOMS) {
    if (LEVEL === 2 && r.id === 'dining') {
      const H = CELLAR_HOLE;
      for (const [x0, x1, z0, z1] of [[r.x0, r.x1, r.z0, H.z0], [r.x0, r.x1, H.z1, r.z1], [r.x0, H.x0, H.z0, H.z1], [H.x1, r.x1, H.z0, H.z1]]) {
        const f = mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), tex.woodFloor(x1 - x0, z1 - z0), (x0 + x1) / 2, 0.005, (z0 + z1) / 2, root, false);
        f.rotation.x = -Math.PI / 2;
        f.receiveShadow = true;
      }
      continue;
    }
    const w = r.x1 - r.x0, d = r.z1 - r.z0;
    const f = mesh(new THREE.PlaneGeometry(w, d), floorTex(r.floor, w, d), (r.x0 + r.x1) / 2, 0.005, (r.z0 + r.z1) / 2, root, false);
    f.rotation.x = -Math.PI / 2;
    f.receiveShadow = true;
  }

  // ---------- Walls ----------
  const paperMat = tex.wallInside(HOTEL ? 38 : 95);
  const brickMat = tex.brick();
  for (const k of ['map', 'bumpMap', 'roughnessMap']) brickMat[k].repeat.set(0.625, 1);
  const FACE = { '+x': 0, '-x': 1, '+z': 4, '-z': 5 };

  // A wall block whose texture is laid out in wall coordinates: u = metres along / 2, v = height / WALL_H.
  function wallBlock(alongX, fixed, s, e, y0, y1, mats, parent) {
    const len = e - s, h = y1 - y0;
    const geo = alongX ? new THREE.BoxGeometry(len, h, T) : new THREE.BoxGeometry(T, h, len);
    const pos = geo.attributes.position, uv = geo.attributes.uv;
    const mid = (s + e) / 2;
    for (let i = 0; i < pos.count; i++) {
      const along = (alongX ? pos.getX(i) : pos.getZ(i)) + mid;
      uv.setXY(i, along / tex.WALL_TILE, (pos.getY(i) + y0 + h / 2) / WALL_H);
    }
    return mesh(geo, mats, alongX ? mid : fixed, y0 + h / 2, alongX ? fixed : mid, parent);
  }

  function windowFrame(alongX, fixed, c, ext, parent) {
    const g = new THREE.Group();
    const depth = T + 0.1;
    const w = WIN_W, h = LINTEL - SILL, my = (SILL + LINTEL) / 2;
    const part = (pw, ph, pd, x, y, z, mat = M.cream, shadow = true) => mesh(new THREE.BoxGeometry(pw, ph, pd), mat, x, y, z, g, shadow);
    part(w + 0.16, 0.09, depth, 0, LINTEL + 0.02, 0);
    part(0.08, h, depth, -w / 2, my, 0);
    part(0.08, h, depth, w / 2, my, 0);
    part(w, 0.04, 0.05, 0, my, 0); // muntins cast real shadows on the floor
    part(0.04, h, 0.05, 0, my, 0);
    part(0.04, h, 0.05, -w / 4, my, 0);
    part(0.04, h, 0.05, w / 4, my, 0);
    part(w + 0.3, 0.06, 0.32, 0, SILL - 0.01, 0.12); // sill sticking into the room
    part(w, h, 0.01, 0, my, 0, M.glass, false).castShadow = false;
    part(w + 0.9, 0.04, 0.04, 0, LINTEL + 0.22, 0.2, M.brass, false);
    [-1, 1].forEach(sd => mesh(new RoundedBoxGeometry(0.32, 2.15, 0.1, 2, 0.04), M.curtain, sd * (w / 2 + 0.25), LINTEL + 0.15 - 1.07, 0.22, g));
    // local +z points into the room
    const inward = { '+z': 0, '-z': Math.PI, '+x': Math.PI / 2, '-x': -Math.PI / 2 }[ext];
    g.rotation.y = inward;
    if (alongX) g.position.set(c, 0, fixed); else g.position.set(fixed, 0, c);
    parent.add(g);
  }

  let frontDoor = null;
  const doors = {};
  function buildWalls(list) {
  for (const w of list) {
    const alongX = w.a[1] === w.b[1];
    const start = alongX ? w.a[0] : w.a[1];
    const end = alongX ? w.b[0] : w.b[1];
    const fixed = alongX ? w.a[1] : w.a[0];

    const parts = [];
    let cur = start;
    for (const [g0, g1, kind] of (w.gaps || []).slice().sort((p, q) => p[0] - q[0])) {
      parts.push({ s: cur, e: g0, kind: 'wall' });
      if (kind) parts.push({ s: g0, e: g1, kind });
      cur = g1;
    }
    parts.push({ s: cur, e: end, kind: 'wall' });

    const wallMats = Array(6).fill(w.ext || w.bare ? brickMat : paperMat);
    if (w.ext && !w.bare) wallMats[FACE[w.ext]] = paperMat;
    wallMats[2] = M.darkWood;

    for (const p of parts) {
      const len = p.e - p.s;
      if (len <= 0.01) continue;
      const mid = (p.s + p.e) / 2;
      const x = alongX ? mid : fixed, z = alongX ? fixed : mid;
      const g = new THREE.Group(); // the cutaway scales this group in y as a whole
      g.userData.dynamic = true;
      base.add(g);
      if (p.kind === 'open') { // an open doorway (the back door in level 2): only the lintel
        wallBlock(alongX, fixed, p.s, p.e, 2.3, WALL_H, wallMats, g);
        walls.push({ mesh: g, alongX, fixed, min: p.s, max: p.e, fullH: WALL_H, h: WALL_H, door: false, floor });
        continue;
      }
      if (p.kind === 'wall') {
        wallBlock(alongX, fixed, p.s, p.e, 0, WALL_H, wallMats, g);
      } else if (p.kind === 'window') {
        wallBlock(alongX, fixed, p.s, p.e, 0, SILL, wallMats, g);
        wallBlock(alongX, fixed, p.s, p.e, LINTEL, WALL_H, wallMats, g);
        windowFrame(alongX, fixed, mid, w.ext, g);
      } else {
        // a panelled door with brass knobs
        const dm = p.kind === 'front' ? std(0x8c1c22, { roughness: 0.4 }) : M.mahogany;
        const panelMat = std(new THREE.Color(dm.color).multiplyScalar(0.75), { roughness: 0.45 });
        const dims = (a, h, b) => alongX ? new THREE.BoxGeometry(a, h, b) : new THREE.BoxGeometry(b, h, a);
        mesh(dims(len, 2.3, T * 0.7), dm, x, 1.15, z, g);
        for (const py of [0.6, 1.6]) mesh(dims(len * 0.7, 0.7, T * 0.8), panelMat, x, py, z, g);
        for (const side of [-1, 1]) {
          mesh(new THREE.SphereGeometry(0.045, 10, 8), M.brass, alongX ? x + len * 0.35 : x + side * T * 0.5, 1.05, alongX ? z + side * T * 0.5 : z + len * 0.35, g, false);
        }
        wallBlock(alongX, fixed, p.s, p.e, 2.3, WALL_H, wallMats, g); // lintel above the door
      }
      addCollider(x, z, alongX ? len : T, alongX ? T : len, p.kind === 'wall' || p.kind === 'window' ? { wall: true } : { door: p.kind });
      const isDoor = p.kind === 'door' || p.kind === 'front' || p.kind === 'cellar';
      const entry = { mesh: g, alongX, fixed, min: p.s, max: p.e, fullH: WALL_H, h: WALL_H, door: isDoor, floor };
      if (p.kind === 'front') frontDoor = entry;
      if (isDoor) doors[p.kind === 'door' ? 'back' : p.kind] = entry;
      walls.push(entry);
    }
  }
  }
  // in level 2 the back door stands open: Kevin can run out into the garden
  buildWalls(LEVEL === 2 ? WALLS.map(w => ({ ...w, gaps: w.gaps?.map(g => (g[2] === 'door' ? [g[0], g[1], 'open'] : g)) })) : WALLS);
  const wallAt = (alongX, fixed, along) => walls.find(w => w.alongX === alongX && w.fixed === fixed && along >= w.min && along <= w.max)?.mesh || root;

  if (!HOTEL) {
  // Wreath on the front door (outside).
  const wreath = new THREE.Group();
  wreath.userData.dynamic = true;
  root.add(wreath);
  mesh(new THREE.TorusGeometry(0.3, 0.1, 10, 24), M.needle, 9.3, 1.6, 14.16, wreath);
  [0, 1, 2, 3, 4, 5].forEach(i => mesh(new THREE.SphereGeometry(0.035, 8, 6), std(0xc0262d, { roughness: 0.3 }), 9.3 + Math.cos(i) * 0.3, 1.6 + Math.sin(i) * 0.3, 14.24, wreath, false));
  frontDoor.deco = wreath;
  }

  // Paintings in gilded frames.
  function painting(kind, w, h, x, y, z, rotY, parent) {
    const g = new THREE.Group();
    mesh(new RoundedBoxGeometry(w + 0.14, h + 0.14, 0.05, 2, 0.02), M.frame, 0, 0, 0, g);
    mesh(new THREE.PlaneGeometry(w, h), tex.painting(kind), 0, 0, 0.03, g, false);
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    parent.add(g);
  }
  if (!HOTEL) {
  painting(0, 1.0, 0.7, 1.4, 1.8, T / 2 + 0.03, 0, wallAt(true, 0, 1.4));
  painting(2, 0.8, 0.6, 6.0, 1.8, T / 2 + 0.03, 0, wallAt(true, 0, 6.0));
  painting(1, 0.6, 0.8, 7 + T / 2 + 0.03, 1.8, 12.6, Math.PI / 2, wallAt(false, 7, 12.6));
  painting(0, 1.2, 0.8, 20 - T / 2 - 0.03, 1.9, 10, -Math.PI / 2, wallAt(false, 20, 10));
  painting(2, 0.9, 0.6, 18.3, 1.7, T / 2 + 0.03, 0, wallAt(true, 0, 18.3));
  }

  const candleGlow = glow(0xffd58a, 5);
  if (!HOTEL) {
  // ---------- Living room ----------
  const rugMat = tex.rug();
  const rugMesh = mesh(new THREE.PlaneGeometry(4.2, 3.1), rugMat, 4.2, 0.014, 8.8, root, false);
  rugMesh.rotation.x = -Math.PI / 2;
  rugMesh.receiveShadow = true;

  // Fireplace on the west wall with a crackling fire.
  box(0.75, 1.3, 2.3, M.brickIn, 0.47, 0, 9.5);
  addCollider(0.47, 9.5, 0.75, 2.3);
  box(0.9, 0.1, 2.5, M.mahogany, 0.52, 1.3, 9.5);
  box(0.8, 0.06, 2.4, M.darkWood, 0.5, 1.22, 9.5);
  box(0.5, 1.8, 1.7, M.brickIn, 0.35, 1.4, 9.5);
  box(0.3, 0.75, 1.2, M.black, 0.72, 0.12, 9.5);
  const logMat = std(0x4a2c18);
  [[-0.2, 0.2], [0.2, -0.2]].forEach(([dz, rot]) => { const l = cyl(0.07, 0.07, 0.8, logMat, 0.75, 0.15, 9.5 + dz); l.rotation.set(Math.PI / 2, 0, rot); });
  const fireGroup = new THREE.Group();
  fireGroup.userData.dynamic = true;
  root.add(fireGroup);
  [[-0.25, 0.42], [0, 0.55], [0.22, 0.4], [0.1, 0.3]].forEach(([dz, h], i) => {
    const f = mesh(new THREE.ConeGeometry(0.12, h, 8), glow(i % 2 ? 0xffb347 : 0xff6a1a, 4), 0.76, 0.2 + h / 2, 9.5 + dz, fireGroup, false);
    flames.push({ m: f, h, phase: i * 1.7 });
  });
  pointLight(0xff8a3a, 9, 1.3, 0.7, 9.5, { shadow: true, flicker: true, distance: 10 });
  [-0.7, 0, 0.7].forEach((dz, i) => {
    rbox(0.06, 0.4, 0.16, 0.03, [M.red, M.green, M.red][i], 0.93, 0.92, 9.5 + dz);
    rbox(0.06, 0.12, 0.26, 0.04, M.cream, 0.93, 1.22, 9.5 + dz);
  });
  [8.9, 10.1].forEach(z => { cyl(0.04, 0.05, 0.25, M.cream, 0.6, 1.4, z); mesh(new THREE.SphereGeometry(0.03, 8, 6), candleGlow, 0.6, 1.7, z, root, false); });
  painting(0, 1.0, 0.7, 0.62, 2.45, 9.5, Math.PI / 2, root);

  // Christmas tree in the corner.
  const tree = group(1.3, 12.7);
  cyl(0.08, 0.1, 0.4, M.trunk, 0, 0, 0, tree);
  rbox(0.5, 0.3, 0.5, 0.05, M.red, 0, 0, 0, tree);
  const treeMat = std(0x1d5a3a, { roughness: 0.8 });
  [[1.0, 0.9, 0.55], [0.85, 0.8, 1.0], [0.7, 0.7, 1.45], [0.52, 0.6, 1.85], [0.32, 0.5, 2.2]].forEach(([r, h, y]) => mesh(new THREE.ConeGeometry(r, h, 14), treeMat, 0, y, 0, tree));
  mesh(new THREE.OctahedronGeometry(0.15), glow(0xffd34d, 5), 0, 2.6, 0, tree, false);
  const bulbColors = [0xff4040, 0xffd34d, 0x4da6ff, 0x5cff8a, 0xff7ae0];
  const bulbs = new THREE.Group();
  bulbs.userData.dynamic = true;
  tree.add(bulbs);
  const bulbGeo = new THREE.SphereGeometry(0.045, 8, 6);
  for (let i = 0; i < 46; i++) {
    const y = 0.35 + (i / 46) * 2.05;
    const r = 0.98 * (1 - (y - 0.2) / 2.5) + 0.04;
    const a = i * 2.4;
    const m = glow(bulbColors[i % 5], 4);
    mesh(bulbGeo, m, Math.cos(a) * r, y, Math.sin(a) * r, bulbs, false);
    twinkles.push({ m, color: m.color.clone(), phase: i * 1.7 });
  }
  const baubleMats = [0xc0262d, 0xd9a750, 0xe8e8f0].map(c => std(c, { metalness: 0.8, roughness: 0.2 }));
  for (let i = 0; i < 14; i++) {
    const y = 0.5 + (i / 14) * 1.6, r = 0.9 * (1 - (y - 0.2) / 2.5);
    const a = i * 1.3 + 0.6;
    mesh(new THREE.SphereGeometry(0.07, 12, 8), baubleMats[i % 3], Math.cos(a) * r, y, Math.sin(a) * r, tree, false);
  }
  addCollider(1.3, 12.7, 1.6, 1.6);
  const gift = (x, z, s, c, rib) => {
    const g = group(x, z, s * 3);
    rbox(0.4 * s, 0.3 * s, 0.4 * s, 0.02, std(c, { roughness: 0.5 }), 0, 0, 0, g);
    const rm = std(rib, { roughness: 0.4 });
    box(0.41 * s, 0.31 * s, 0.07, rm, 0, 0, 0, g);
    box(0.07, 0.31 * s, 0.41 * s, rm, 0, 0, 0, g);
  };
  gift(0.55, 13.45, 1, 0xb3262c, 0xd9a750);
  gift(2.1, 13.25, 0.9, 0x2f6fb3, 0xf2efe8);
  gift(2.05, 12.0, 1.1, 0xd9a750, 0xb3262c);
  pointLight(0xffc27a, 4, 1.6, 1.6, 12.0, { distance: 6, outside: true });

  // Green chesterfield sofa facing south.
  const sofa = group(4.2, 7.0); // well clear of the den door, so you can walk behind it
  rbox(3.0, 0.42, 0.95, 0.08, M.green, 0, 0.1, 0, sofa);
  rbox(3.0, 0.62, 0.28, 0.1, M.green, 0, 0.42, -0.34, sofa);
  [-1, 0, 1].forEach(i => rbox(0.92, 0.16, 0.72, 0.07, M.green, i * 0.95, 0.5, 0.08, sofa));
  [-1, 1].forEach(sd => {
    rbox(0.24, 0.46, 0.95, 0.08, M.green, sd * 1.42, 0.1, 0, sofa);
    const armRoll = mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.95, 16), M.green, sd * 1.42, 0.62, 0, sofa);
    armRoll.rotation.x = Math.PI / 2;
  });
  [[-1.4, -0.4], [1.4, -0.4], [-1.4, 0.4], [1.4, 0.4]].forEach(([x, z]) => cyl(0.04, 0.03, 0.1, M.darkWood, x, 0, z, sofa));
  [[-0.9, 0.2, M.red], [0.9, 0.3, M.cream]].forEach(([x, rot, mat]) => { const c = rbox(0.42, 0.42, 0.14, 0.06, mat, x, 0.62, -0.12, sofa); c.rotation.set(-0.2, rot, 0); });
  addCollider(4.2, 7.0, 3.2, 1.0);

  // Coffee table with tapered legs.
  const ct = group(4.2, 8.7);
  rbox(1.6, 0.07, 0.8, 0.03, M.mahogany, 0, 0.4, 0, ct);
  box(1.5, 0.06, 0.7, M.darkWood, 0, 0.34, 0, ct);
  [[-0.7, -0.32], [0.7, -0.32], [-0.7, 0.32], [0.7, 0.32]].forEach(([x, z]) => leg(0.4, M.darkWood, x, z, ct));
  rbox(0.25, 0.05, 0.18, 0.01, M.red, -0.3, 0.47, 0.05, ct);
  cyl(0.07, 0.05, 0.12, M.cream, 0.4, 0.47, -0.1, ct);
  addCollider(4.2, 8.7, 1.6, 0.8);

  // Red wingback armchairs.
  const armchair = (x, z, rot) => {
    const g = group(x, z, rot);
    rbox(0.86, 0.36, 0.8, 0.08, M.red, 0, 0.1, 0.02, g);
    rbox(0.66, 0.14, 0.62, 0.06, M.red, 0, 0.44, 0.08, g);
    rbox(0.86, 0.85, 0.2, 0.08, M.red, 0, 0.34, -0.32, g);
    [-1, 1].forEach(sd => {
      rbox(0.16, 0.3, 0.72, 0.07, M.red, sd * 0.37, 0.42, 0.02, g);
      rbox(0.12, 0.45, 0.3, 0.06, M.red, sd * 0.38, 0.7, -0.22, g);
    });
    [[-0.36, -0.32], [0.36, -0.32], [-0.36, 0.36], [0.36, 0.36]].forEach(([lx, lz]) => leg(0.12, M.darkWood, lx, lz, g, 0.03, 0.02));
    addCollider(x, z, 0.95, 0.95);
  };
  armchair(2.1, 7.9, Math.PI / 2);
  armchair(5.9, 12.7, Math.PI);

  // Floor lamp with a warm shade.
  cyl(0.18, 0.2, 0.04, M.brass, 6.5, 0, 5.6);
  cyl(0.025, 0.025, 1.45, M.brass, 6.5, 0.04, 5.6);
  mesh(new THREE.CylinderGeometry(0.18, 0.3, 0.35, 16, 1, true), M.lampShade, 6.5, 1.6, 5.6, root, false);
  addCollider(6.5, 5.6, 0.4, 0.4);
  pointLight(0xffc27a, 6, 6.5, 1.55, 5.6, { distance: 8, outside: true });

  // ---------- Den ----------
  // Bookshelf on the west wall with books of different sizes and muted colours.
  const shelf = group(0.33, 2.1);
  box(0.42, 2.3, 2.6, M.mahogany, 0, 0, 0, shelf);
  box(0.5, 0.1, 2.75, M.darkWood, 0.03, 2.3, 0, shelf);
  box(0.5, 0.12, 2.7, M.darkWood, 0.03, 0, 0, shelf);
  let seed = 5;
  const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const bookMats = [0x7a2a2a, 0x2f4a3a, 0x3a4a6a, 0x8a6a3a, 0x5a3a5a, 0x4a3a2a, 0xa08a6a].map(c => std(c, { roughness: 0.75 }));
  for (let row = 0; row < 5; row++) {
    const y = 0.14 + row * 0.44;
    box(0.4, 0.035, 2.5, M.darkWood, 0.03, y - 0.035, 0, shelf);
    let zz = -1.2;
    while (zz < 1.15) {
      const tw = 0.04 + r() * 0.06, th = 0.24 + r() * 0.14;
      if (r() < 0.08) { zz += 0.12; continue; }
      const b = box(0.24 + r() * 0.06, th, tw, bookMats[Math.floor(r() * bookMats.length)], 0.06, y, zz + tw / 2, shelf);
      if (r() < 0.1) b.rotation.x = 0.15;
      zz += tw + 0.005;
    }
  }
  addCollider(0.33, 2.1, 0.5, 2.7);

  // Desk under the north window: tapered legs, drawers with brass knobs, a lamp and props.
  const desk = group(3.5, 0.75);
  rbox(2.0, 0.07, 0.85, 0.02, M.mahogany, 0, 0.74, 0, desk);
  box(1.9, 0.12, 0.75, M.darkWood, 0, 0.62, 0, desk);
  [[-0.92, -0.35], [-0.92, 0.35]].forEach(([x, z]) => leg(0.62, M.darkWood, x, z, desk));
  box(0.55, 0.62, 0.75, M.mahogany, 0.7, 0, 0, desk);
  [0.1, 0.3, 0.5].forEach(y => {
    box(0.48, 0.17, 0.02, M.darkWood, 0.7, y - 0.05, 0.38, desk);
    mesh(new THREE.SphereGeometry(0.022, 8, 6), M.brass, 0.7, y + 0.035, 0.4, desk, false);
  });
  cyl(0.09, 0.1, 0.03, M.brass, -0.6, 0.81, -0.15, desk);
  const lampArm = cyl(0.015, 0.015, 0.4, M.brass, -0.6, 0.83, -0.15, desk);
  lampArm.rotation.z = 0.25;
  const shadeDesk = mesh(new THREE.ConeGeometry(0.13, 0.16, 16, 1, true), M.greenShade, -0.5, 1.22, -0.12, desk, false);
  shadeDesk.rotation.z = -0.3;
  mesh(new THREE.SphereGeometry(0.04, 10, 8), glow(0xfff0c8, 5), -0.5, 1.16, -0.12, desk, false);
  pointLight(0xffd9a0, 5, 3.0, 1.05, 0.65, { shadow: true, distance: 6 });
  [[0, 0], [1, 0.2], [2, -0.15]].forEach(([i, rot]) => { const b = rbox(0.28, 0.05, 0.2, 0.01, bookMats[i], 0.25, 0.81 + i * 0.05, 0.1, desk); b.rotation.y = rot; });
  [0.1, -0.3].forEach((rot, i) => { const pp = box(0.21, 0.004, 0.29, M.white, -0.15 + i * 0.12, 0.81, 0.12, desk); pp.rotation.y = rot; });
  addCollider(3.5, 0.75, 2.0, 0.85);
  const chair = group(3.3, 1.6, Math.PI);
  rbox(0.48, 0.08, 0.46, 0.03, M.red, 0, 0.45, 0, chair);
  rbox(0.46, 0.5, 0.06, 0.03, M.mahogany, 0, 0.5, 0.21, chair);
  [[-0.2, -0.18], [0.2, -0.18], [-0.2, 0.18], [0.2, 0.18]].forEach(([x, z]) => leg(0.45, M.darkWood, x, z, chair, 0.025, 0.02));
  addCollider(3.3, 1.6, 0.5, 0.5);
  armchair(5.6, 3.6, -Math.PI / 2);
  const denRug = mesh(new THREE.PlaneGeometry(2.6, 1.8), rugMat, 4.2, 0.014, 2.9, root, false);
  denRug.rotation.x = -Math.PI / 2;
  denRug.receiveShadow = true;

  }
  // ---------- Hall ----------
  // The famous staircase going up towards the north.
  const stairs = group(11.2, 12.4);
  const steps = 12;
  for (let i = 0; i < steps; i++) {
    const depth = 0.47;
    box(1.2, 0.27 * (i + 1), depth, M.mahogany, 0, 0, -i * depth, stairs);
    box(1.24, 0.03, depth + 0.03, M.darkWood, 0, 0.27 * (i + 1), -i * depth + 0.015, stairs);
    box(0.72, 0.012, depth, M.red, 0, 0.27 * (i + 1) + 0.03, -i * depth, stairs);
    [0, 0.5].forEach(o => cyl(0.018, 0.018, 0.9, M.cream, -0.58, 0.27 * (i + 1) + 0.03, -i * depth - o * depth, stairs, 6));
  }
  const ban = mesh(new THREE.BoxGeometry(0.07, 0.08, steps * 0.47 + 0.4), M.darkWood, -0.58, 0.27 * steps / 2 + 1.02, -(steps - 1) * 0.47 / 2, stairs);
  ban.rotation.x = Math.atan2(0.27, 0.47);
  box(0.14, 1.25, 0.14, M.darkWood, -0.58, 0, 0.18, stairs);
  mesh(new THREE.SphereGeometry(0.09, 12, 10), M.darkWood, -0.58, 1.32, 0.18, stairs);
  // the stairs themselves are walkable (see stepTo); only the banister blocks
  addCollider(10.55, 9.7, 0.12, 5.2);

  if (!HOTEL) {
  // console table with the phone and a lamp
  const con = group(7.42, 13.0);
  rbox(0.4, 0.05, 0.9, 0.02, M.mahogany, 0, 0.8, 0, con);
  [[-0.15, -0.38], [0.15, -0.38], [-0.15, 0.38], [0.15, 0.38]].forEach(([x, z]) => leg(0.8, M.darkWood, x, z, con, 0.03, 0.02));
  rbox(0.2, 0.08, 0.15, 0.03, std(0xb3262c, { roughness: 0.3 }), 0, 0.85, -0.2, con);
  cyl(0.06, 0.08, 0.3, M.brass, 0, 0.85, 0.22, con);
  mesh(new THREE.CylinderGeometry(0.1, 0.16, 0.2, 14, 1, true), M.lampShade, 0, 1.25, 0.22, con, false);
  addCollider(7.42, 13.0, 0.45, 0.95);
  pointLight(0xffc98a, 5, 7.6, 1.3, 13.2, { distance: 7, outside: true });
  cyl(0.15, 0.18, 0.04, M.darkWood, 7.4, 0, 6.0);
  cyl(0.03, 0.03, 1.8, M.darkWood, 7.4, 0.04, 6.0);
  rbox(0.4, 0.75, 0.22, 0.08, M.navy, 7.45, 0.95, 6.0);
  addCollider(7.4, 6.0, 0.35, 0.35);
  pointLight(0xffd9a0, 5, 9.5, 2.6, 9.5, { distance: 9 });

  // ---------- Dining room ----------
  const dt = group(16, 10);
  rbox(3.6, 0.08, 1.6, 0.03, M.mahogany, 0, 0.72, 0, dt);
  box(3.4, 0.1, 1.4, M.darkWood, 0, 0.62, 0, dt);
  [[-1.6, -0.6], [1.6, -0.6], [-1.6, 0.6], [1.6, 0.6]].forEach(([x, z]) => leg(0.72, M.darkWood, x, z, dt, 0.05, 0.03));
  [-1, 0, 1].forEach(i => [-0.45, 0.45].forEach(z => cyl(0.14, 0.14, 0.015, M.white, i * 1.2, 0.8, z, dt, 20)));
  rbox(0.9, 0.06, 0.3, 0.03, M.green, 0, 0.8, 0, dt);
  [-0.25, 0, 0.25].forEach(x => {
    cyl(0.03, 0.03, 0.25, M.cream, x, 0.86, 0, dt, 8);
    mesh(new THREE.SphereGeometry(0.025, 8, 6), candleGlow, x, 1.14, 0, dt, false);
  });
  addCollider(16, 10, 3.6, 1.6);
  const diningChair = (x, z, rot) => {
    const g = group(x, z, rot);
    rbox(0.46, 0.08, 0.44, 0.03, M.red, 0, 0.44, 0, g);
    [-0.15, 0, 0.15].forEach(sx => box(0.05, 0.5, 0.03, M.mahogany, sx, 0.52, -0.2, g));
    rbox(0.46, 0.08, 0.05, 0.02, M.mahogany, 0, 1.0, -0.2, g);
    [[-0.19, -0.18], [0.19, -0.18], [-0.19, 0.18], [0.19, 0.18]].forEach(([lx, lz]) => leg(0.44, M.darkWood, lx, lz, g, 0.025, 0.02));
    addCollider(x, z, 0.45, 0.45);
  };
  [14.8, 16, 17.2].forEach(x => { diningChair(x, 8.8, 0); diningChair(x, 11.2, Math.PI); });
  const cab = group(14, 5.42);
  box(1.8, 0.9, 0.48, M.mahogany, 0, 0, 0, cab);
  box(1.7, 1.15, 0.4, M.darkWood, 0, 0.9, -0.03, cab);
  box(1.85, 0.1, 0.5, M.mahogany, 0, 2.05, 0, cab);
  [1.15, 1.55].forEach(y => [-0.5, -0.1, 0.3, 0.6].forEach(x => { const pl = cyl(0.13, 0.13, 0.015, M.white, x, y, 0.02, cab, 18); pl.rotation.x = Math.PI / 2 - 0.25; }));
  const cabGlass = box(1.6, 1.05, 0.02, M.glass, 0, 0.95, 0.18, cab);
  cabGlass.castShadow = false;
  addCollider(14, 5.42, 1.8, 0.5);
  const buf = group(19.6, 10);
  box(0.5, 0.9, 2.4, M.mahogany, 0, 0, 0, buf);
  [-0.6, 0.6].forEach(z => { box(0.02, 0.6, 1.0, M.darkWood, -0.26, 0.12, z, buf); mesh(new THREE.SphereGeometry(0.025, 8, 6), M.brass, -0.28, 0.5, z * 0.15, buf, false); });
  rbox(0.55, 0.05, 2.5, 0.02, M.darkWood, 0, 0.9, 0, buf);
  addCollider(19.6, 10, 0.55, 2.5);
  const ch = group(16, 10);
  cyl(0.015, 0.015, 0.7, M.brass, 0, 2.5, 0, ch, 6);
  cyl(0.06, 0.12, 0.1, M.brass, 0, 2.45, 0, ch);
  const chGlow = glow(0xffe0a0, 5);
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * Math.PI * 2;
    const armC = cyl(0.012, 0.012, 0.45, M.brass, Math.cos(a) * 0.22, 2.48, Math.sin(a) * 0.22, ch, 6);
    armC.rotation.set(0, -a, Math.PI / 2);
    mesh(new THREE.SphereGeometry(0.04, 8, 6), chGlow, Math.cos(a) * 0.44, 2.58, Math.sin(a) * 0.44, ch, false);
  }
  pointLight(0xffd29a, 9, 16, 2.3, 10, { distance: 10 });

  // ---------- Kitchen ----------
  for (let x = 7.4; x < 15.4; x += 0.6) {
    box(0.58, 0.82, 0.6, M.cabinet, x + 0.3, 0.06, 0.45);
    box(0.5, 0.65, 0.02, M.cabinetDoor, x + 0.3, 0.14, 0.76);
    cyl(0.012, 0.012, 0.12, M.brass, x + 0.5, 0.6, 0.79, root, 6).rotation.z = Math.PI / 2;
  }
  box(8.3, 0.06, 0.7, M.darkWood, 11.35, 0, 0.48);
  rbox(8.4, 0.06, 0.72, 0.02, M.counter, 11.35, 0.88, 0.45);
  addCollider(11.35, 0.45, 8.3, 0.65);
  box(0.7, 0.04, 0.45, M.steel, 10, 0.93, 0.45);
  cyl(0.02, 0.02, 0.35, M.steel, 10, 0.94, 0.2).rotation.x = 0.4;
  box(0.75, 0.05, 0.6, M.black, 12.6, 0.94, 0.45);
  [[-0.17, -0.13], [0.17, -0.13], [-0.17, 0.13], [0.17, 0.13]].forEach(([dx, dz]) => { mesh(new THREE.TorusGeometry(0.08, 0.012, 6, 16), M.steel, 12.6 + dx, 1.0, 0.45 + dz, root, false).rotation.x = Math.PI / 2; });
  cyl(0.14, 0.13, 0.18, std(0xb3262c, { roughness: 0.3 }), 12.43, 0.99, 0.32);
  rbox(0.95, 2.0, 0.8, 0.06, std(0xe8e6e0, { roughness: 0.3 }), 18.8, 0, 0.55);
  box(0.03, 0.5, 0.04, M.steel, 18.5, 1.2, 0.97);
  box(0.03, 0.35, 0.04, M.steel, 18.5, 0.6, 0.97);
  addCollider(18.8, 0.55, 0.95, 0.8);
  box(2.6, 0.86, 1.1, M.cabinet, 11.5, 0.02, 2.8);
  rbox(2.75, 0.06, 1.2, 0.02, M.counter, 11.5, 0.88, 2.8);
  addCollider(11.5, 2.8, 2.75, 1.2);
  [10.8, 12.2].forEach(x => {
    cyl(0.18, 0.18, 0.06, M.red, x, 0.68, 3.65);
    cyl(0.03, 0.03, 0.68, M.steel, x, 0, 3.65, root, 8);
    addCollider(x, 3.65, 0.36, 0.36);
  });
  rbox(0.32, 0.2, 0.32, 0.08, std(0xd9a750, { roughness: 0.4 }), 11.1, 0.94, 2.7);
  [[11.9, 0xc0262d], [12.05, 0x3aa15a], [11.98, 0xd9a750]].forEach(([x, c], i) => mesh(new THREE.SphereGeometry(0.05, 10, 8), std(c, { roughness: 0.4 }), x, 0.99, 2.9 + i * 0.05));
  const pendantGlow = glow(0xfff0c8, 5);
  [10.8, 12.2].forEach(x => {
    cyl(0.008, 0.008, 0.8, M.black, x, 2.4, 2.8, root, 4);
    mesh(new THREE.ConeGeometry(0.16, 0.18, 16, 1, true), M.greenShade, x, 2.3, 2.8, root, false);
    mesh(new THREE.SphereGeometry(0.05, 10, 8), pendantGlow, x, 2.24, 2.8, root, false);
  });
  pointLight(0xffe0b0, 9, 11.5, 2.1, 2.8, { distance: 10 });
  pointLight(0xffe0b0, 4, 16.5, 2.4, 2.5, { distance: 8, outside: true });


  } // end of the house furniture downstairs
  // ---------- First floor ----------
  // Built in its own group, so it can be hidden while Kevin is downstairs.
  const up = new THREE.Group();
  up.position.y = UP;
  up.userData.dynamic = true; // merged on its own below
  root.add(up);
  floor = 1; base = up; shadows = false;
  const upY = y => y + UP; // lights live in root, so give them the full height

  // floors, leaving a hole above the staircase
  const HOLE = { x0: 10.6, x1: 12, z0: 7.03, z1: 13 };
  const floorPiece = (x0, x1, z0, z1, kind) => {
    const w = x1 - x0, d = z1 - z0;
    const f = mesh(new THREE.PlaneGeometry(w, d), floorTex(kind, w, d), (x0 + x1) / 2, 0.005, (z0 + z1) / 2, up, false);
    f.rotation.x = -Math.PI / 2;
  };
  for (const r of UP_ROOMS) {
    if (r.id !== 'landing') { floorPiece(r.x0, r.x1, r.z0, r.z1, r.floor); continue; }
    floorPiece(r.x0, HOLE.x0, r.z0, r.z1, r.floor);
    floorPiece(HOLE.x0, r.x1, r.z0, HOLE.z0, r.floor);
    floorPiece(HOLE.x0, r.x1, HOLE.z1, r.z1, r.floor);
  }
  // the edge of the floor around the stairwell
  box(0.12, 0.3, HOLE.z1 - HOLE.z0, M.mahogany, HOLE.x0 - 0.06, -0.3, (HOLE.z0 + HOLE.z1) / 2);
  box(HOLE.x1 - HOLE.x0, 0.3, 0.12, M.mahogany, (HOLE.x0 + HOLE.x1) / 2, -0.3, HOLE.z1 + 0.06);
  buildWalls(UP_WALLS);

  // railing around the stairwell
  const rail = (x0, z0, x1, z1) => {
    const len = Math.hypot(x1 - x0, z1 - z0), alongX = z0 === z1;
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    box(alongX ? len : 0.08, 0.07, alongX ? 0.08 : len, M.darkWood, cx, 0.95, cz);
    for (let t = 0; t <= len; t += 0.24) cyl(0.018, 0.018, 0.95, M.cream, alongX ? x0 + t : cx, 0, alongX ? cz : z0 + t, up, 6);
    addCollider(cx, cz, alongX ? len : 0.14, alongX ? 0.14 : len);
  };
  rail(10.55, 7.4, 10.55, 13.0);
  rail(10.55, 13.05, 12, 13.05);
  box(0.14, 1.1, 0.14, M.darkWood, 10.55, 0, 7.35);
  mesh(new THREE.SphereGeometry(0.08, 12, 10), M.darkWood, 10.55, 1.17, 7.35);
  // a runner on the landing
  const runner = mesh(new THREE.PlaneGeometry(1.6, 11), tex.rug(), 8.9, 0.012, 7, up, false);
  runner.rotation.x = -Math.PI / 2;
  pointLight(0xffd9a0, 6, 9, upY(2.6), 6, { distance: 10 });

  if (!HOTEL) { // level 4 furnishes the hotel further down
  // Kevin's room: bed with a red blanket, toy chest, desk with a lamp, posters
  const bed = (x, z, rot, w, l, blanket) => {
    const g = group(x, z, rot);
    rbox(w, 0.35, l, 0.05, M.mahogany, 0, 0.12, 0, g);
    rbox(w - 0.08, 0.2, l - 0.1, 0.08, M.white, 0, 0.45, 0.02, g);
    rbox(w - 0.04, 0.08, l * 0.65, 0.04, blanket, 0, 0.62, l * 0.16, g);
    rbox(w * 0.38, 0.12, 0.32, 0.06, M.white, -w * 0.22, 0.66, -l / 2 + 0.25, g);
    if (w > 1.3) rbox(w * 0.38, 0.12, 0.32, 0.06, M.white, w * 0.22, 0.66, -l / 2 + 0.25, g);
    rbox(w + 0.1, 1.1, 0.1, 0.04, M.mahogany, 0, 0, -l / 2 - 0.03, g); // headboard
    [[-1, 1], [1, 1]].forEach(([sx]) => leg(0.12, M.darkWood, sx * (w / 2 - 0.08), l / 2 - 0.08, g, 0.04, 0.03));
    return g;
  };
  bed(1.2, 1.4, 0, 1.0, 2.0, M.red);
  addCollider(1.2, 1.4, 1.1, 2.1);
  rbox(0.9, 0.5, 0.5, 0.05, M.navy, 3.2, 0, 0.45); // toy chest
  addCollider(3.2, 0.45, 0.95, 0.55);
  [[3.0, 0xc0262d], [3.25, 0x2f8fd8], [3.45, 0xf2a93b]].forEach(([x, c]) => rbox(0.14, 0.14, 0.14, 0.03, std(c, { roughness: 0.5 }), x, 0.5, 0.45));
  const kdesk = group(6.3, 2.0, -Math.PI / 2);
  rbox(1.2, 0.05, 0.6, 0.02, M.mahogany, 0, 0.72, 0, kdesk);
  [[-0.55, -0.25], [0.55, -0.25], [-0.55, 0.25], [0.55, 0.25]].forEach(([x, z]) => leg(0.72, M.darkWood, x, z, kdesk, 0.03, 0.02));
  cyl(0.08, 0.1, 0.3, M.brass, 0.4, 0.77, 0, kdesk);
  mesh(new THREE.CylinderGeometry(0.1, 0.16, 0.18, 14, 1, true), M.lampShade, 0.4, 1.12, 0, kdesk, false);
  addCollider(6.3, 2.0, 0.65, 1.25);
  const krug = mesh(new THREE.PlaneGeometry(2.4, 1.8), tex.rug(), 3.4, 0.012, 3.4, up, false);
  krug.rotation.x = -Math.PI / 2;
  painting(1, 0.6, 0.8, 4.8, 1.7, T / 2 + 0.03, 0, up);
  pointLight(0xffd29a, 4, 6.2, upY(1.2), 2.4, { distance: 7, outside: true });

  // Parents' bedroom: big bed, nightstands, wardrobe and a dresser
  bed(1.25, 10, Math.PI / 2, 2.0, 2.2, M.navy);
  addCollider(1.25, 10, 2.3, 2.1);
  [8.6, 11.4].forEach(z => {
    rbox(0.45, 0.55, 0.45, 0.04, M.mahogany, 0.35, 0, z);
    cyl(0.06, 0.08, 0.25, M.brass, 0.35, 0.55, z);
    mesh(new THREE.CylinderGeometry(0.1, 0.15, 0.18, 14, 1, true), M.lampShade, 0.35, 0.88, z, up, false);
    addCollider(0.35, z, 0.5, 0.5);
  });
  rbox(1.6, 2.1, 0.6, 0.04, M.mahogany, 4.0, 0, 13.6); // wardrobe
  [-0.38, 0.38].forEach(dx => mesh(new THREE.SphereGeometry(0.03, 8, 6), M.brass, 4.0 + dx * 0.2, 1.1, 13.28));
  addCollider(4.0, 13.6, 1.65, 0.65, { cover: true });
  rbox(1.4, 0.85, 0.5, 0.04, M.mahogany, 4.2, 0, 6.4); // dresser
  for (const y of [0.25, 0.55]) for (const dx of [-0.35, 0.35]) mesh(new THREE.SphereGeometry(0.025, 8, 6), M.brass, 4.2 + dx, y, 6.67);
  addCollider(4.2, 6.4, 1.45, 0.55);
  const prug = mesh(new THREE.PlaneGeometry(2.6, 3.4), tex.rug(), 3.6, 0.012, 10, up, false);
  prug.rotation.x = -Math.PI / 2;
  painting(0, 1.0, 0.7, T / 2 + 0.03, 1.9, 10, Math.PI / 2, up);
  pointLight(0xffc98a, 4, 0.5, upY(1.0), 10, { distance: 8 });

  // Buzz's room: bunk bed, shelf, and the tarantula tank
  bed(19.0, 1.4, 0, 1.0, 2.0, M.green);
  const top = bed(19.0, 1.4, 0, 1.0, 2.0, M.green);
  top.position.y = 1.2;
  [[-0.5, -1], [0.5, -1], [-0.5, 1], [0.5, 1]].forEach(([x, z]) => cyl(0.04, 0.04, 2.0, M.darkWood, 19.0 + x, 0, 1.4 + z * 0.95));
  addCollider(19.0, 1.4, 1.15, 2.1, { cover: true });
  rbox(1.2, 0.7, 0.5, 0.03, M.darkWood, 15, 0, 0.4);
  rbox(0.7, 0.4, 0.35, 0.02, M.glass, 15, 0.7, 0.4);
  mesh(new THREE.SphereGeometry(0.05, 8, 6), M.black, 15.05, 0.76, 0.4); // the tarantula!
  addCollider(15, 0.4, 1.25, 0.55);
  const brug = mesh(new THREE.PlaneGeometry(2.2, 1.6), tex.rug(), 16.4, 0.012, 3.0, up, false);
  brug.rotation.x = -Math.PI / 2;
  pointLight(0xffd9a0, 5, 16, upY(2.4), 2.6, { distance: 8, outside: true });

  // Bathroom: built further down, with the hiding places
  pointLight(0xfff0d8, 5, 16, upY(2.6), 9.5, { distance: 9, outside: true });

  // ---- Hiding places upstairs: tall things that block the burglars' view ----
  // (cover colliders cut the view cone, see nav.js)
  const closet = (x, z, rot, w, h, d, mat) => {
    const g = group(x, z, rot);
    rbox(w, h, d, 0.04, mat, 0, 0, 0, g);
    box(0.02, h - 0.3, 0.01, M.darkWood, 0, 0.15, d / 2 + 0.005, g); // the seam between the doors
    [-0.06, 0.06].forEach(dx => mesh(new THREE.SphereGeometry(0.03, 8, 6), M.brass, dx, h * 0.52, d / 2 + 0.02, g));
    rbox(w + 0.06, 0.06, d + 0.06, 0.02, M.darkWood, 0, h, 0, g); // crown
    return g;
  };
  const along = (rot, w, d) => (Math.abs(Math.sin(rot)) > 0.5 ? [d, w] : [w, d]); // collider size after turning
  const cover = (x, z, rot, w, d) => { const [cw, cd] = along(rot, w + 0.05, d + 0.05); addCollider(x, z, cw, cd, { cover: true }); };

  // Kevin's room: a big closet, and a blanket fort made from chairs
  closet(0.38, 4.5, Math.PI / 2, 1.4, 2.0, 0.6, M.mahogany);
  cover(0.38, 4.5, Math.PI / 2, 1.4, 0.6);
  {
    const g = group(5.2, 5.15, 0);
    const tent = mesh(new THREE.ConeGeometry(0.85, 1.5, 4, 1, true), std(0xc0262d, { roughness: 0.95, side: THREE.DoubleSide }), 0, 0.75, 0, g);
    tent.rotation.y = Math.PI / 4;
    tent.scale.set(1, 1, 0.8);
    mesh(new THREE.SphereGeometry(0.05, 8, 6), M.brass, 0, 1.52, 0, g);
    const flag = mesh(new THREE.PlaneGeometry(0.3, 0.18), std(0xf2a93b, { side: THREE.DoubleSide }), 0.15, 1.62, 0, g);
    flag.castShadow = false;
    cover(5.2, 5.15, 0, 1.2, 0.95);
  }

  // Parents' room: a folding dressing screen in the corner
  {
    const g = group(5.7, 12.0, Math.PI / 2);
    [-0.52, 0, 0.52].forEach((dx, i) => {
      const p = rbox(0.5, 1.75, 0.05, 0.02, i === 1 ? M.cream : M.red, dx, 0.05, (i === 1 ? 0.08 : 0), g);
      p.rotation.y = i === 1 ? 0 : (i === 0 ? 0.35 : -0.35);
      leg(0.05, M.darkWood, dx, 0, g, 0.03, 0.03);
    });
    cover(5.7, 12.0, Math.PI / 2, 1.6, 0.3);
  }

  // Buzz's room: a closet and a stack of moving boxes
  closet(19.6, 4.4, -Math.PI / 2, 1.3, 2.0, 0.6, M.darkWood);
  cover(19.6, 4.4, -Math.PI / 2, 1.3, 0.6);
  {
    const card = std(0xa9804f, { roughness: 0.95 });
    rbox(0.9, 0.6, 0.7, 0.03, card, 13.2, 0, 4.7);
    rbox(0.8, 0.5, 0.65, 0.03, card, 13.25, 0.6, 4.72);
    rbox(0.6, 0.4, 0.5, 0.03, card, 13.15, 1.1, 4.68).rotation.y = 0.2;
    cover(13.2, 4.7, 0, 0.9, 0.7);
  }

  // Bathroom: walk-in shower (a hiding place), clawfoot tub, washing machine and dryer,
  // vanity with a mirror, toilet, towel rail and a linen cabinet
  {
    const frosted = new THREE.MeshStandardMaterial({ color: 0xdcecf2, transparent: true, opacity: 0.6, roughness: 0.15, metalness: 0.1, side: THREE.DoubleSide });
    const stone = std(0x6f7b80, { roughness: 0.55 });
    const water = new THREE.MeshStandardMaterial({ color: 0x8fc8e0, transparent: true, opacity: 0.75, roughness: 0.05 });
    const darkGlass = std(0x22303a, { roughness: 0.1, metalness: 0.3 });

    // walk-in shower in the corner: frosted glass on two sides, open on the east
    const SX0 = 12.1, SX1 = 14.5, SZ0 = 11.0, SZ1 = 13.9, OPEN = 12.5;
    box(SX1 - SX0, 0.04, SZ1 - SZ0, stone, (SX0 + SX1) / 2, 0, (SZ0 + SZ1) / 2);
    box(SX1 - SX0, 2.1, 0.05, frosted, (SX0 + SX1) / 2, 0.04, SZ0); // panel along the room
    box(0.05, 2.1, OPEN - SZ0, frosted, SX1, 0.04, (SZ0 + OPEN) / 2); // panel by the entrance
    box(SX1 - SX0 + 0.06, 0.05, 0.07, M.brass, (SX0 + SX1) / 2, 2.14, SZ0); // brass frame on top
    box(0.07, 0.05, OPEN - SZ0, M.brass, SX1, 2.14, (SZ0 + OPEN) / 2);
    box(0.06, 2.15, 0.06, M.brass, SX1, 0, SZ0);
    box(0.06, 2.15, 0.06, M.brass, SX1, 0, OPEN);
    addCollider((SX0 + SX1) / 2, SZ0, SX1 - SX0, 0.1, { cover: true });
    addCollider(SX1, (SZ0 + OPEN) / 2, 0.1, OPEN - SZ0, { cover: true });
    // rain shower head, pipe, and a shelf with bottles
    cyl(0.015, 0.015, 2.3, M.steel, SX0 + 0.06, 0, 12.6, up, 6);
    box(0.7, 0.03, 0.03, M.steel, SX0 + 0.4, 2.28, 12.6);
    cyl(0.2, 0.2, 0.03, M.steel, SX0 + 0.75, 2.22, 12.6, up, 20);
    box(0.14, 0.03, 0.6, M.white, SX0 + 0.08, 1.1, 13.2);
    [[13.0, 0xe85d75], [13.2, 0x3aa0c8], [13.38, 0xf2c14e]].forEach(([z, c]) => cyl(0.035, 0.035, 0.18, std(c, { roughness: 0.3 }), SX0 + 0.08, 1.13, z, up, 10));
    const mat1 = mesh(new THREE.PlaneGeometry(0.9, 0.6), M.green, SX1 + 0.55, 0.012, 13.2, up, false);
    mat1.rotation.x = -Math.PI / 2;

    // clawfoot tub against the east wall, full of water and foam
    const tub = group(19.35, 9.5, 0);
    rbox(0.85, 0.55, 1.75, 0.2, M.white, 0, 0.12, 0, tub);
    rbox(0.92, 0.07, 1.82, 0.03, M.white, 0, 0.64, 0, tub);
    box(0.68, 0.02, 1.55, water, 0, 0.6, 0, tub);
    [[0.12, 0.3], [-0.15, 0.45], [0.05, 0.6], [-0.1, -0.2]].forEach(([x, z]) => mesh(new THREE.SphereGeometry(0.1, 10, 8), M.white, x, 0.63, z, tub).scale.set(1, 0.45, 1)); // foam
    [[-0.32, -0.7], [0.32, -0.7], [-0.32, 0.7], [0.32, 0.7]].forEach(([x, z]) => mesh(new THREE.SphereGeometry(0.07, 10, 8), M.brass, x, 0.07, z, tub));
    cyl(0.02, 0.02, 0.3, M.brass, 0, 0.68, -0.85, tub, 8);
    const spout = cyl(0.02, 0.02, 0.18, M.brass, 0, 0.95, -0.78, tub, 8);
    spout.rotation.x = Math.PI / 2;
    mesh(new THREE.SphereGeometry(0.06, 10, 8), std(0xf2c14e, { roughness: 0.4 }), -0.18, 0.68, -0.3, tub); // a rubber duck
    addCollider(19.35, 9.5, 0.95, 1.85);
    const mat2 = mesh(new THREE.PlaneGeometry(0.6, 1.0), M.red, 18.5, 0.012, 9.5, up, false);
    mat2.rotation.x = -Math.PI / 2;

    // washing machine with the dryer stacked on top (tall: a hiding place)
    const wm = group(19.62, 12.75, -Math.PI / 2);
    for (const [y, kind] of [[0, 'wash'], [0.86, 'dry']]) {
      rbox(0.6, 0.84, 0.6, 0.04, M.white, 0, y, 0, wm);
      const door = mesh(new THREE.TorusGeometry(0.17, 0.035, 8, 24), M.steel, 0, y + 0.4, 0.31, wm);
      mesh(new THREE.CircleGeometry(0.17, 24), darkGlass, 0, y + 0.4, 0.305, wm, false);
      door.castShadow = false;
      box(0.5, 0.08, 0.01, M.steel, 0, y + 0.72, 0.305, wm);
      mesh(new THREE.SphereGeometry(0.025, 8, 6), kind === 'wash' ? glow(0x60ff90, 2) : glow(0xff9040, 2), 0.2, y + 0.76, 0.31, wm, false);
    }
    cover(19.62, 12.75, -Math.PI / 2, 0.6, 0.6);
    // laundry basket with clothes
    cyl(0.22, 0.18, 0.45, std(0xc9a46a, { roughness: 0.95 }), 19.6, 0, 11.85, up, 14);
    mesh(new THREE.SphereGeometry(0.17, 10, 8), M.red, 19.6, 0.45, 11.85).scale.set(1, 0.5, 1);
    addCollider(19.6, 11.85, 0.48, 0.48);

    // vanity with a basin, taps and a framed mirror
    rbox(0.9, 0.8, 0.5, 0.03, M.mahogany, 16.4, 0, 13.68);
    box(0.96, 0.05, 0.56, M.counter, 16.4, 0.8, 13.68);
    rbox(0.5, 0.12, 0.36, 0.08, M.white, 16.4, 0.82, 13.66);
    cyl(0.015, 0.015, 0.2, M.brass, 16.4, 0.85, 13.86, up, 8);
    box(0.7, 0.85, 0.03, M.glass, 16.4, 1.15, 13.89);
    box(0.8, 0.95, 0.02, M.frame, 16.4, 1.1, 13.9);
    addCollider(16.4, 13.68, 0.95, 0.55);
    // toilet
    rbox(0.4, 0.42, 0.55, 0.12, M.white, 18.2, 0, 13.6);
    rbox(0.42, 0.5, 0.18, 0.05, M.white, 18.2, 0.35, 13.85);
    rbox(0.42, 0.04, 0.5, 0.06, M.mahogany, 18.2, 0.43, 13.55);
    addCollider(18.2, 13.6, 0.45, 0.6);
    // towel rail on the north wall with colourful towels
    box(1.6, 0.03, 0.03, M.brass, 15.0, 1.25, 5.62);
    [[14.5, 0x2f8fd8], [15.05, 0xf2efe8], [15.55, 0xc0262d]].forEach(([x, c]) => rbox(0.45, 0.7, 0.04, 0.02, tex.fabric(c), x, 0.58, 5.66));
    // a plant in a pot
    cyl(0.16, 0.12, 0.35, M.white, 17.6, 0, 5.85, up, 12);
    [[0, 0.6, 0], [0.1, 0.5, 0.06], [-0.1, 0.52, -0.04]].forEach(([x, y, z]) => mesh(new THREE.SphereGeometry(0.16, 10, 8), M.needle, 17.6 + x, y, 5.85 + z));
    addCollider(17.6, 5.85, 0.36, 0.36);
    // tall linen cabinet
    closet(19.65, 6.5, -Math.PI / 2, 0.9, 1.9, 0.5, M.cabinet);
    cover(19.65, 6.5, -Math.PI / 2, 0.9, 0.5);
  }

  // Landing: a grandfather clock and a linen cupboard
  {
    const g = group(7.35, 6.6, Math.PI / 2);
    rbox(0.5, 2.1, 0.35, 0.03, M.mahogany, 0, 0, 0, g);
    mesh(new THREE.CircleGeometry(0.16, 20), M.cream, 0, 1.75, 0.18, g, false);
    box(0.02, 0.5, 0.01, M.brass, 0, 0.7, 0.18, g);
    mesh(new THREE.SphereGeometry(0.07, 12, 8), M.brass, 0, 0.5, 0.19, g);
    cover(7.35, 6.6, Math.PI / 2, 0.5, 0.35);
  }
  closet(11.5, 0.38, 0, 1.0, 2.0, 0.55, M.mahogany);
  cover(11.5, 0.38, 0, 1.0, 0.55);

  } // end of the house furniture upstairs
  floor = 0; base = root; shadows = true;

  // ================= Level 2: the back garden, the roof and the basement =================
  let roof = null, cellar = null, pit = null, zip = null;
  if (LEVEL === 2) {
    const wood = std(0x6b4a2e, { roughness: 0.85 }), plank = std(0x8a6440, { roughness: 0.8 });
    const iron = std(0x2a2b2e, { roughness: 0.55, metalness: 0.5 });
    const concrete = std(0x6a6660, { roughness: 0.95 });
    // a ladder between two heights, climbing along z
    const ladder = (cx, zLo, zHi, yLo, yHi, w, parent) => {
      const dz = zHi - zLo, dy = yHi - yLo, L = Math.hypot(dz, dy), dir = Math.sign(dz);
      for (const sx of [-w / 2, w / 2]) {
        const r = mesh(new THREE.BoxGeometry(0.07, 0.07, L + 0.3), wood, cx + sx, (yLo + yHi) / 2, (zLo + zHi) / 2, parent);
        r.rotation.x = -dir * Math.atan2(dy, Math.abs(dz));
      }
      const n = Math.round(L / 0.32);
      for (let k = 1; k < n; k++) mesh(new THREE.BoxGeometry(w, 0.05, 0.06), plank, cx, yLo + dy * k / n, zLo + dz * k / n, parent);
    };

    // ---------- the garden ----------
    floor = 0; base = root; shadows = true;
    const fence = (x0, z0, x1, z1) => {
      const alongX = z0 === z1, len = alongX ? x1 - x0 : z1 - z0;
      for (let t = 0; t <= len + 0.01; t += 0.6) box(0.1, 1.25, 0.1, wood, alongX ? x0 + t : x0, 0, alongX ? z0 : z0 + t);
      [0.45, 1.0].forEach(y => box(alongX ? len : 0.06, 0.1, alongX ? 0.06 : len, plank, (x0 + x1) / 2, y, (z0 + z1) / 2));
      addCollider((x0 + x1) / 2, (z0 + z1) / 2, alongX ? len : 0.2, alongX ? 0.2 : len, { wall: true });
    };
    fence(-1, -15, 21, -15); fence(-1, -15, -1, 0); fence(21, -15, 21, 0); fence(-1, 0, -0.1, 0); fence(20.1, 0, 21, 0);
    // stepping stones from the back door
    for (let i = 0; i < 7; i++) {
      const st = mesh(new THREE.CircleGeometry(0.32, 12), concrete, 16.6 - i * 1.0, 0.01, -1.0 - i * 0.9, root, false);
      st.rotation.x = -Math.PI / 2;
    }
    // the big pines in the garden get a trunk you can hide behind
    for (const [x, z] of [[12, -5], [6, -7]]) addCollider(x, z, 1.1, 1.1, { cover: true });

    // treehouse: posts, a platform at first floor height, a little hut and a ladder
    cyl(0.45, 0.65, UP + 4, M.trunk, 3, 0, -12.5);
    addCollider(3, -12.5, 1.2, 1.2, { cover: true });
    [[0.0, 1.0, -0.4, 0.7], [1.2, 0.9, 0.5, -0.6], [-1.3, 1.1, 0.6, 0.5]].forEach(([x, y, z, r]) => {
      const b = cyl(0.12, 0.18, 2.2, M.trunk, 3 + x * 0.4, UP + 2.6 + y, -12.5 + z * 0.4);
      b.rotation.z = r; b.rotation.x = z * 0.4;
    });
    [[3, UP + 5.2, -12.3, 1.6], [1.9, UP + 4.6, -12.0, 1.1], [4.2, UP + 4.7, -12.8, 1.2]].forEach(([x, y, z, r]) => {
      mesh(new THREE.SphereGeometry(r, 14, 10), M.needle, x, y, z);
      mesh(new THREE.SphereGeometry(r * 0.8, 14, 8, 0, Math.PI * 2, 0, Math.PI / 3), M.snow, x, y + r * 0.25, z, root, false);
    });
    [[1.6, -11.4], [4.4, -11.4], [1.6, -8.6], [4.4, -8.6]].forEach(([x, z]) => { cyl(0.09, 0.09, UP, wood, x, 0, z); addCollider(x, z, 0.25, 0.25); });
    box(3.2, 0.18, 3.2, plank, 3, UP - 0.18, -10);
    ladder(3, -5.2, -8.5, 0, UP, 0.8, root);
    floor = 1;
    const railX = (x0, x1, z) => { box(x1 - x0, 0.08, 0.08, plank, (x0 + x1) / 2, UP + 0.9, z); for (let x = x0; x <= x1 + 0.01; x += 0.5) box(0.06, 0.9, 0.06, wood, x, UP, z); addCollider((x0 + x1) / 2, z, x1 - x0, 0.15, { kevinOnly: true }); };
    const railZ = (z0, z1, x) => { box(0.08, 0.08, z1 - z0, plank, x, UP + 0.9, (z0 + z1) / 2); for (let z = z0; z <= z1 + 0.01; z += 0.5) box(0.06, 0.9, 0.06, wood, x, UP, z); addCollider(x, (z0 + z1) / 2, 0.15, z1 - z0, { kevinOnly: true }); };
    railX(1.5, 2.6, -8.5); railX(3.4, 4.5, -8.5);
    railZ(-10.1, -8.5, 1.5); railZ(-10.1, -8.5, 4.5);
    // the hut on the back half: you can hide in it
    const hutWall = std(0x7a5232, { roughness: 0.85 });
    box(3.0, 2.0, 0.12, hutWall, 3, UP, -11.45); addCollider(3, -11.45, 3.0, 0.2, { cover: true });
    box(0.12, 2.0, 1.5, hutWall, 1.56, UP, -10.8); addCollider(1.56, -10.8, 0.2, 1.5, { cover: true });
    box(0.12, 2.0, 1.5, hutWall, 4.44, UP, -10.8); addCollider(4.44, -10.8, 0.2, 1.5, { cover: true });
    [-1, 1].forEach(sd => { const r = box(1.75, 0.1, 1.9, std(0x8e1f26, { roughness: 0.8 }), 3 + sd * 0.78, UP + 2.15, -10.75); r.rotation.z = -sd * 0.5; });
    box(0.6, 0.4, 0.04, glow(0xffc27a, 1.6), 3, UP + 1.1, -11.38); // a lit window at the back
    rbox(0.7, 0.35, 0.5, 0.05, M.navy, 2.2, UP, -11.0); // a chest with comics
    pointLight(0xffc27a, 4, 3, UP + 1.7, -10.6, { distance: 9 });
    floor = 0;

    // the snow pit, covered with branches: lure them in here!
    const PIT = { x: 9.2, z: -10.2, r: 1.35 };
    const hole = mesh(new THREE.CircleGeometry(PIT.r, 24), std(0x2a3442, { roughness: 1 }), PIT.x, 0.012, PIT.z, root, false);
    hole.rotation.x = -Math.PI / 2;
    const rim = mesh(new THREE.TorusGeometry(PIT.r, 0.14, 8, 28), M.snow, PIT.x, 0.02, PIT.z, root, false);
    rim.rotation.x = Math.PI / 2; rim.scale.z = 0.5;
    for (let i = 0; i < 7; i++) {
      const st = cyl(0.03, 0.04, PIT.r * 2.1, M.trunk, PIT.x, 0.05, PIT.z, root, 5);
      st.rotation.set(Math.PI / 2, 0, i * 0.45 + 0.2);
      st.position.y = 0.06;
    }
    addCollider(PIT.x, PIT.z, PIT.r * 2, PIT.r * 2, { kevinOnly: true }); // Kevin knows where it is
    pit = { x: PIT.x * S, z: PIT.z * S, r: PIT.r * S };

    // more garden: a snowman, a shed, a woodpile, a sled and the porch lamp
    [[0.55, 0.5], [0.4, 1.25], [0.28, 1.8]].forEach(([r, y]) => mesh(new THREE.SphereGeometry(r, 16, 12), M.snow, 15.5, y, -6));
    mesh(new THREE.ConeGeometry(0.05, 0.25, 8), std(0xf28c28), 15.5, 1.82, -5.75).rotation.x = Math.PI / 2;
    cyl(0.2, 0.2, 0.3, M.black, 15.5, 2.0, -6);
    addCollider(15.5, -6, 1.0, 1.0, { cover: true });
    box(3.4, 2.3, 2.6, std(0x5b6b4a, { roughness: 0.85 }), 18.6, 0, -12.6);
    box(3.7, 0.15, 2.9, std(0x8e1f26, { roughness: 0.8 }), 18.6, 2.3, -12.6);
    box(1.0, 1.9, 0.05, plank, 18.6, 0, -11.28);
    addCollider(18.6, -12.6, 3.4, 2.6, { cover: true });
    for (let i = 0; i < 3; i++) for (let k = 0; k < 6 - i; k++) cyl(0.13, 0.13, 0.7, M.trunk, 6.2 + k * 0.28 + i * 0.14, 0.13 + i * 0.24, -14.4, root, 8).rotation.x = Math.PI / 2;
    addCollider(6.9, -14.4, 2.0, 0.8);
    box(0.5, 0.06, 1.2, M.red, 13.4, 0.12, -2.2);
    pointLight(0xffd9a0, 4, 16.6, 2.6, -0.7, { distance: 10, outside: true });

    // ---------- the roof (only drawn while Kevin is up there) ----------
    roof = new THREE.Group();
    roof.position.y = 2 * UP;
    roof.userData.dynamic = true;
    root.add(roof);
    floor = 2; base = roof; shadows = false;
    const roofMat = std(0xdfe6f0, { roughness: 0.9 });
    const HATCH = { x0: 8.0, x1: 9.0, z0: 9.8, z1: 12.8 };
    for (const [x0, x1, z0, z1] of [[-0.1, 20.1, -0.1, HATCH.z0], [-0.1, 20.1, HATCH.z1, 14.1], [-0.1, HATCH.x0, HATCH.z0, HATCH.z1], [HATCH.x1, 20.1, HATCH.z0, HATCH.z1]]) {
      const pl = mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), roofMat, (x0 + x1) / 2, 0, (z0 + z1) / 2, roof, false);
      pl.rotation.x = -Math.PI / 2;
    }
    box(20.2, 0.25, 14.2, std(0x3a2a22), 10, -0.26, 7, roof); // the edge of the roof
    const parapet = (cx, cz, w, d) => { box(w, 0.55, d, brickMat, cx, 0, cz, roof); addCollider(cx, cz, w, d, { wall: true }); };
    parapet(10, -0.05, 20.2, 0.3); parapet(10, 14.05, 20.2, 0.3); parapet(-0.05, 7, 0.3, 14.2); parapet(20.05, 7, 0.3, 14.2);
    box(1.0, 1.7, 1.0, brickMat, 3.5, 0, 9.5, roof); addCollider(3.5, 9.5, 1.0, 1.0, { cover: true }); // chimney
    box(1.1, 0.12, 1.1, M.darkWood, 3.5, 1.7, 9.5, roof);
    box(0.9, 1.4, 0.9, brickMat, 15, 0, 11, roof); addCollider(15, 11, 0.9, 0.9, { cover: true });
    cyl(0.03, 0.03, 2.2, M.steel, 16.5, 0, 3, roof, 6); // tv antenna
    [0.6, 0.9, 1.2].forEach((y, i) => box(1.2 - i * 0.3, 0.03, 0.03, M.steel, 16.5, 1.2 + y, 3, roof));
    // railing around the hatch, open on the north side where the ladder arrives
    for (const [cx, cz, w, d] of [[HATCH.x0 - 0.05, 11.3, 0.1, 3.0], [HATCH.x1 + 0.05, 11.3, 0.1, 3.0], [8.5, HATCH.z1 + 0.05, 1.2, 0.1]]) {
      box(w, 0.08, d, M.steel, cx, 0.9, cz, roof);
      addCollider(cx, cz, w + 0.05, d + 0.05, { kevinOnly: true }); // (the burglars' routes keep to the middle anyway)
    }
    // the zipline: a pole on the north edge, the cable down to the treehouse
    const ZA = { x: 4.0, z: 0.9 }, ZB = { x: 3.0, z: -9.8 };
    cyl(0.07, 0.09, 2.6, iron, ZA.x, 0, ZA.z, roof, 10);
    addCollider(ZA.x, ZA.z, 0.3, 0.3);
    floor = 0; base = root;
    const top = new THREE.Vector3(ZA.x, 2 * UP + 2.45, ZA.z), end = new THREE.Vector3(ZB.x, UP + 2.2, ZB.z);
    const cable = mesh(new THREE.CylinderGeometry(0.015, 0.015, top.distanceTo(end), 6), M.black, 0, 0, 0, root, false);
    cable.position.copy(top).add(end).multiplyScalar(0.5);
    cable.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), end.clone().sub(top).normalize());
    cyl(0.05, 0.05, 2.4, iron, ZB.x, UP, ZB.z, root, 8);
    zip = { start: { x: ZA.x * S, z: (ZA.z + 0.7) * S }, top: top.clone().multiplyScalar(S), end: end.clone().multiplyScalar(S), land: { x: 3.0 * S, z: -9.3 * S } };

    // the ladder up from the landing through the hatch
    floor = 1; base = up;
    ladder(8.5, 12.8, 9.8, 0, UP, 0.8, up);
    box(1.3, 0.12, 0.12, M.darkWood, 8.5, UP - 0.12, 9.75, up);

    // ---------- the cellar stairs from the dining room ----------
    floor = 0; base = root;
    const H = CELLAR_HOLE;
    const cellarSteps = (parent, y0) => {
      const n = 12, len = (H.x1 - H.x0) / n;
      for (let i = 0; i < n; i++) {
        const h = UP * (n - i) / n;
        box(len, h, H.z1 - H.z0, M.darkWood, H.x0 + (i + 0.5) * len, y0, (H.z0 + H.z1) / 2, parent);
      }
    };
    cellarSteps(root, -UP);
    // the shaft under the hole, and a railing around it upstairs
    box(H.x1 - H.x0, UP, 0.1, brickMat, (H.x0 + H.x1) / 2, -UP, H.z0 - 0.05);
    box(H.x1 - H.x0, UP, 0.1, brickMat, (H.x0 + H.x1) / 2, -UP, H.z1 + 0.05);
    box(0.1, UP, H.z1 - H.z0, brickMat, H.x1 + 0.05, -UP, (H.z0 + H.z1) / 2);
    box(H.x1 - H.x0 - 0.3, 0.07, 0.07, M.darkWood, (H.x0 + H.x1) / 2 + 0.15, 0.95, H.z0 - 0.05);
    box(0.07, 0.07, H.z1 - H.z0, M.darkWood, H.x1 + 0.05, 0.95, (H.z0 + H.z1) / 2);
    for (let x = H.x0 + 0.3; x <= H.x1 + 0.01; x += 0.3) cyl(0.018, 0.018, 0.95, M.cream, x, 0, H.z0 - 0.05, root, 6);
    addCollider((H.x0 + H.x1) / 2 + 0.15, H.z0 - 0.05, H.x1 - H.x0 - 0.3, 0.12);
    addCollider(H.x1 + 0.05, (H.z0 + H.z1) / 2, 0.12, H.z1 - H.z0 + 0.1);

    // ---------- the basement ----------
    cellar = new THREE.Group();
    cellar.scale.setScalar(S);
    cellar.position.y = -UP * S;
    cellar.visible = false;
    scene.add(cellar);
    floor = 3; base = cellar; shadows = false;
    const cfloor = mesh(new THREE.PlaneGeometry(8, 9), concrete, 16, 0.005, 9.5, cellar, false);
    cfloor.rotation.x = -Math.PI / 2;
    buildWalls([
      { a: [12 - T / 2, 5], b: [20 + T / 2, 5], bare: true },
      { a: [12 - T / 2, 14], b: [20 + T / 2, 14], bare: true },
      { a: [12, 5], b: [12, 14], bare: true },
      { a: [20, 5], b: [20, 14], bare: true, gaps: [[6.6, 7.8, 'cellar']] },
      { a: [12, 9.5], b: [20, 9.5], bare: true, gaps: [[16.6, 18.2]] },
    ]);
    cellarSteps(cellar, 0);
    addCollider(H.x0 + 1.2, H.z0 - 0.1, 2.4, 0.15); // the side of the stairs
    const clight = (x, y, z, c, i, d, flicker = false) => {
      const l = new THREE.PointLight(c, i, d, 2);
      l.position.set(x, y, z);
      cellar.add(l);
      lights.push({ light: l, base: i, flicker });
      mesh(new THREE.SphereGeometry(0.07, 10, 8), glow(0xfff0c8, 4), x, y + 0.3, z, cellar, false);
      cyl(0.006, 0.006, WALL_H - y - 0.35, M.black, x, y + 0.35, z, cellar, 4);
    };
    clight(15.5, 2.4, 7.2, 0xffe0b0, 5, 9);
    clight(15, 2.4, 11.5, 0xffd09a, 4, 8);
    // the old boiler: rumbling, with a glowing fire window (you can hide behind it)
    rbox(1.6, 2.0, 1.4, 0.15, iron, 18.6, 0, 12.4);
    box(0.5, 0.35, 0.05, glow(0xff7a1a, 3), 18.6, 0.6, 11.68);
    [[18.2, 12.2], [19.0, 12.6]].forEach(([x, z]) => cyl(0.12, 0.12, WALL_H - 2.0, M.steel, x, 2.0, z, cellar, 10));
    cyl(0.08, 0.08, 3.5, M.steel, 16.8, 2.6, 12.4, cellar, 8).rotation.z = Math.PI / 2;
    addCollider(18.6, 12.4, 1.7, 1.5, { cover: true });
    const fire = new THREE.PointLight(0xff7a2a, 4, 6, 2);
    fire.position.set(18.6, 0.7, 11.2);
    cellar.add(fire);
    lights.push({ light: fire, base: 4, flicker: true });
    cyl(0.35, 0.35, 1.7, std(0xb8bcc2, { metalness: 0.5, roughness: 0.4 }), 13.0, 0, 10.4, cellar, 16); // water heater
    addCollider(13.0, 10.4, 0.75, 0.75, { cover: true });
    // shelves with jars, crates, a workbench
    for (const y of [0.4, 1.0, 1.6]) box(3.6, 0.05, 0.45, wood, 15, y, 5.35);
    [13.4, 15, 16.6].forEach(x => box(0.06, 1.9, 0.45, wood, x, 0, 5.35));
    for (let i = 0; i < 14; i++) cyl(0.07, 0.07, 0.22, std([0xc0262d, 0xf2a93b, 0x3aa15a, 0xd9c7a0][i % 4], { roughness: 0.3 }), 13.4 + (i % 7) * 0.5, i < 7 ? 0.45 : 1.05, 5.35, cellar, 8);
    addCollider(15, 5.35, 3.7, 0.5);
    rbox(1.2, 0.9, 1.0, 0.04, plank, 15.2, 0, 7.6);
    rbox(0.9, 0.7, 0.8, 0.04, plank, 15.3, 0.9, 7.55);
    addCollider(15.2, 7.6, 1.2, 1.0, { cover: true });
    box(0.7, 0.85, 1.3, wood, 19.55, 0, 8.7);
    addCollider(19.55, 8.7, 0.7, 1.3);

    floor = 0; base = root; shadows = true;
  }

  // ================= Level 3: Christmas Eve in the street =================
  // Kevin is outside now. Across the street: the neighbours' house with a garage (the burglars want
  // to break in there), a little lit church to hide in, and the house of the neighbour with the shovel.
  let streetInfo = null;
  if (LEVEL === 3) {
    floor = 0; base = root; shadows = true;
    const brickRed = tex.brick();
    const siding = std(0xd8cdb8, { roughness: 0.85 }), roofMat = std(0x3b2a2a, { roughness: 0.9 });
    const trim = std(0xf2ece0, { roughness: 0.7 }), winGlow = glow(0xffc27a, 1.8);
    const concrete = std(0x8a8782, { roughness: 0.95 });
    // sidewalks along the street
    for (const z of [23.3, 31.7]) { const sw = mesh(new THREE.PlaneGeometry(44, 1.4), concrete, 11, 0.0, z, root, false); sw.rotation.x = -Math.PI / 2; sw.receiveShadow = true; }
    // snow banks around the edge of the play area
    const bank = (x, z, w, d) => { const b = mesh(new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), M.snow, x, 0, z, root, false); b.scale.set(w / 2, 0.55, d / 2); b.receiveShadow = true; };
    for (let z = 16; z <= 44; z += 2.6) { bank(-9.6, z, 2.2, 3); bank(31.6, z, 2.2, 3); }
    for (let x = -8; x <= 30; x += 2.8) bank(x, 44.6, 3.2, 2);
    // the trees in the front yard: you can hide behind them
    addCollider(3, 19, 1.0, 1.0, { cover: true });
    addCollider(16, 20, 0.9, 0.9, { cover: true });
    // a gable roof over a box
    const gable = (x0, x1, z0, z1, y, h, mat) => {
      const w = x1 - x0, d = z1 - z0, L = Math.hypot(d / 2, h) + 0.3;
      for (const s of [-1, 1]) {
        const r = box(w + 0.6, 0.18, L, mat, (x0 + x1) / 2, 0, (z0 + z1) / 2 + s * d / 4);
        r.position.y = y + h / 2; r.rotation.x = s * Math.atan2(h, d / 2);
      }
      const tri = new THREE.Shape([new THREE.Vector2(-d / 2, 0), new THREE.Vector2(d / 2, 0), new THREE.Vector2(0, h)]);
      for (const x of [x0, x1]) { const t = mesh(new THREE.ShapeGeometry(tri), siding, x, y, (z0 + z1) / 2); t.rotation.y = Math.PI / 2; t.material.side = THREE.DoubleSide; }
    };
    const window_ = (x, y, z, w = 1.0, h = 1.2, face = -1) => {
      box(w + 0.16, h + 0.16, 0.06, trim, x, y - 0.08, z + face * 0.02);
      box(w, h, 0.07, winGlow, x, y, z + face * 0.04);
    };
    const lightString = (x0, x1, z, y) => {
      const grp = new THREE.Group(); grp.userData.dynamic = true; root.add(grp);
      const geo = new THREE.SphereGeometry(0.06, 8, 6);
      for (let i = 0, n = Math.round((x1 - x0) / 0.45); i <= n; i++) {
        const m = glow([0xff4040, 0x40ff70, 0x4da6ff, 0xffd34d, 0xff8ad8][i % 5], 4);
        mesh(geo, m, x0 + (x1 - x0) * i / n, y - Math.sin(i / n * Math.PI * 6) ** 2 * 0.12, z, grp, false);
        twinkles.push({ m, color: m.color.clone(), phase: i * 1.3 });
      }
    };
    const wreath = (x, y, z) => { const w = mesh(new THREE.TorusGeometry(0.28, 0.09, 8, 18), M.needle, x, y, z, root, false); mesh(new THREE.SphereGeometry(0.07, 8, 6), M.red, x, y - 0.28, z + -0.05, root, false); return w; };

    // ---------- the neighbours' house (the burglars' target) ----------
    box(11, 3.4, 9, brickRed, 9.5, 0, 38.5);
    gable(4, 15, 34, 43, 3.4, 2.4, roofMat);
    addCollider(9.5, 38.5, 11, 9, { wall: true });
    window_(6.2, 1.7, 33.98); window_(13, 1.7, 33.98);
    rbox(1.3, 2.3, 0.12, 0.03, std(0x6e1a1e, { roughness: 0.5 }), 10, 0, 33.95); // front door
    cyl(0.04, 0.04, 0.04, M.brass, 10.45, 1.1, 33.86, root, 8);
    wreath(10, 2.0, 33.86);
    rbox(2.2, 0.18, 1.2, 0.04, concrete, 10, 0, 33.3); // step
    const porch = pointLight(0xffc27a, 5, 10, 2.9, 33.3, { distance: 8, outside: true });
    lightString(4, 15, 33.85, 3.35);
    // the garage on the east side; its door can be shut with the remote
    const gx0 = 15, gx1 = 20.5, gz0 = 34, gz1 = 43;
    box(0.3, 3.0, gz1 - gz0, siding, gx1 - 0.15, 0, (gz0 + gz1) / 2); addCollider(gx1 - 0.15, (gz0 + gz1) / 2, 0.3, gz1 - gz0, { wall: true });
    box(gx1 - gx0, 3.0, 0.3, siding, (gx0 + gx1) / 2, 0, gz1 - 0.15); addCollider((gx0 + gx1) / 2, gz1 - 0.15, gx1 - gx0, 0.3, { wall: true });
    box(0.6, 3.0, 0.3, siding, gx0 + 0.3, 0, gz0 + 0.15); box(0.6, 3.0, 0.3, siding, gx1 - 0.3, 0, gz0 + 0.15);
    addCollider(gx0 + 0.3, gz0 + 0.15, 0.6, 0.3, { wall: true }); addCollider(gx1 - 0.3, gz0 + 0.15, 0.6, 0.3, { wall: true });
    box(gx1 - gx0, 0.6, 0.3, siding, (gx0 + gx1) / 2, 2.4, gz0 + 0.15);
    box(gx1 - gx0 + 0.4, 0.16, gz1 - gz0 + 0.4, roofMat, (gx0 + gx1) / 2, 3.0, (gz0 + gz1) / 2);
    const gfloor = mesh(new THREE.PlaneGeometry(gx1 - gx0 - 0.3, gz1 - gz0 - 0.3), concrete, (gx0 + gx1) / 2, 0.006, (gz0 + gz1) / 2, root, false); gfloor.rotation.x = -Math.PI / 2;
    const drive = mesh(new THREE.PlaneGeometry(4.6, 2.6), concrete, (gx0 + gx1) / 2, 0.003, 32.7, root, false); drive.rotation.x = -Math.PI / 2;
    // inside: shelves, a workbench and the inner door the burglars go for
    for (const y of [0.5, 1.2, 1.9]) box(0.45, 0.05, 3, std(0x6b4a2e), gx1 - 0.55, y, 39);
    addCollider(gx1 - 0.55, 39, 0.5, 3);
    rbox(1.0, 2.1, 0.1, 0.03, std(0x8a6440), gx0 + 0.06, 0, 39.5).rotation.y = Math.PI / 2;
    pointLight(0xfff0c8, 3, (gx0 + gx1) / 2, 2.6, 38.5, { distance: 8, outside: true });
    const garageDoor = new THREE.Group();
    garageDoor.userData.dynamic = true;
    garageDoor.position.set((gx0 + gx1) / 2, 0, gz0 + 0.12);
    root.add(garageDoor);
    for (let i = 0; i < 4; i++) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(gx1 - gx0 - 1.2, 0.58, 0.08), std(0xe8e2d4, { roughness: 0.6 }));
      p.position.y = 0.3 + i * 0.6; p.castShadow = true; garageDoor.add(p);
    }
    garageDoor.position.y = 2.3; // open: rolled up under the lintel
    garageDoor.scale.y = 0.12;

    // ---------- the little church: you can hide inside ----------
    const cx0 = -8.5, cx1 = -1.5, cz0 = 33.5, cz1 = 43;
    const stoneW = std(0xcfc6b6, { roughness: 0.95 });
    const wallC = (x0, z0, x1, z1) => {
      const w = Math.max(0.3, x1 - x0), d = Math.max(0.3, z1 - z0);
      box(w, 3.6, d, stoneW, (x0 + x1) / 2, 0, (z0 + z1) / 2);
      addCollider((x0 + x1) / 2, (z0 + z1) / 2, w, d, { wall: true });
    };
    wallC(cx0, cz1 - 0.3, cx1, cz1); // back
    wallC(cx0, cz0, cx0 + 0.3, cz1); wallC(cx1 - 0.3, cz0, cx1, cz1); // sides
    wallC(cx0, cz0, -5.6, cz0 + 0.3); wallC(-3.9, cz0, cx1, cz0 + 0.3); // front, with the door opening
    box(1.7, 0.8, 0.3, stoneW, -4.75, 2.8, cz0 + 0.15);
    addCollider(-4.75, cz0 + 0.15, 1.7, 0.3, { burglarOnly: true }); // the burglars do not dare to go in
    gable(cx0, cx1, cz0, cz1, 3.6, 2.6, roofMat);
    box(0.9, 5.5, 0.9, stoneW, -4.75, 3.6, cz0 + 0.6); // bell tower
    mesh(new THREE.ConeGeometry(0.75, 2.2, 4), roofMat, -4.75, 9.1 + 1.1, cz0 + 0.6).rotation.y = Math.PI / 4;
    box(0.1, 0.7, 0.1, M.brass, -4.75, 11.3, cz0 + 0.6); box(0.45, 0.1, 0.1, M.brass, -4.75, 11.75, cz0 + 0.6);
    for (const x of [-7.2, -2.8]) { box(0.7, 1.6, 0.06, glow(0x6fa8ff, 1.4), x, 1.6, cz0 - 0.02); box(0.7, 1.6, 0.06, glow(0xffb347, 1.4), x, 1.6, cz0 + 0.33); }
    for (const z of [36, 39.5]) for (const x of [cx0 - 0.02, cx1 + 0.02]) box(0.06, 1.6, 0.7, glow(0xff6a6a, 1.4), x, 1.6, z);
    const cfloor = mesh(new THREE.PlaneGeometry(cx1 - cx0 - 0.6, cz1 - cz0 - 0.6), tex.woodFloor(6, 9), (cx0 + cx1) / 2, 0.006, (cz0 + cz1) / 2, root, false); cfloor.rotation.x = -Math.PI / 2;
    for (let z = 36; z <= 40.5; z += 1.5) for (const x of [-6.6, -3.4]) { rbox(2.0, 0.5, 0.5, 0.04, std(0x6b4a2e), x, 0, z); addCollider(x, z, 2.0, 0.5); }
    rbox(1.4, 1.0, 0.7, 0.05, M.cream, -5, 0, 42.1); addCollider(-5, 42.1, 1.4, 0.7);
    for (const x of [-5.4, -4.6]) { cyl(0.05, 0.05, 0.35, M.cream, x, 1.0, 42.1, root, 8); mesh(new THREE.SphereGeometry(0.05, 8, 6), glow(0xffd58a, 5), x, 1.42, 42.1, root, false); }
    pointLight(0xffc98a, 6, -5, 2.8, 39, { distance: 11, outside: true });
    pointLight(0xffc27a, 3, -4.75, 2.6, 32.6, { distance: 6, outside: true });

    // ---------- the house of the neighbour with the shovel ----------
    box(7, 3.2, 8, siding, 26.5, 0, 39.5);
    gable(23, 30, 35.5, 43.5, 3.2, 2.0, roofMat);
    addCollider(26.5, 39.5, 7, 8, { wall: true });
    window_(24.6, 1.7, 35.48); window_(28.4, 1.7, 35.48);
    rbox(1.1, 2.2, 0.1, 0.03, std(0x1f4a35), 26.5, 0, 35.45);
    wreath(26.5, 1.9, 35.36);
    lightString(23, 30, 35.35, 3.15);

    // ---------- parked cars: cover for Kevin (and for them) ----------
    const car = (x, z, color) => {
      const g = group(x, z);
      const paint = std(color, { roughness: 0.35, metalness: 0.4 });
      rbox(4.2, 0.75, 1.75, 0.15, paint, 0, 0.3, 0, g);
      rbox(2.3, 0.6, 1.55, 0.12, paint, -0.2, 1.02, 0, g);
      box(2.1, 0.45, 1.58, std(0x223040, { roughness: 0.1, metalness: 0.5 }), -0.2, 1.08, 0, g);
      for (const [wx, wz] of [[1.35, 0.8], [-1.35, 0.8], [1.35, -0.8], [-1.35, -0.8]]) { const w = cyl(0.36, 0.36, 0.25, M.black, wx, 0.36, wz, g, 14); w.rotation.x = Math.PI / 2; w.position.y = 0.36; }
      box(3.8, 0.12, 1.5, M.snow, -0.1, 1.62, 0, g);
      addCollider(x, z, 4.3, 1.85, { cover: true });
    };
    car(2.5, 25.3, 0x8e1f26); car(14.5, 25.3, 0x2c5a3c); car(22, 29.8, 0x2f4f8a);
    // more street lamps and a mailbox
    const lampPost3 = std(0x1c1c1c, { metalness: 0.6 });
    for (const [x, z] of [[-3, 32.4], [12, 32.4], [27, 32.4], [29, 23.6]]) { cyl(0.06, 0.08, 3, lampPost3, x, 0, z); mesh(new THREE.SphereGeometry(0.2, 16, 10), glow(0xffd58a, 4), x, 3.1, z, root, false); }
    rbox(0.5, 0.45, 0.7, 0.15, std(0x2f4f8a), 12.6, 1.0, 32.8); cyl(0.05, 0.05, 1.0, lampPost3, 12.6, 0, 32.8);

    streetInfo = { garageDoor, garage: { x0: gx0 + 0.6, x1: gx1 - 0.6, z0: gz0 - 1.0, z1: gz0 + 1.2 } };
    floor = 0; base = root; shadows = true;
  }


  // ================= Level 4: Grand Hotel Poolster =================
  // A marble lobby with a revolving door and a big tree, the luggage room, the bar, a service
  // corridor, the kitchen with the goods lift, the restaurant; upstairs the guest rooms.
  let hotelInfo = null;
  if (HOTEL) {
    const H = {
      green: std(0x1f4a3a, { roughness: 0.5 }), gold: M.brass, cloth: std(0xf4f1ea, { roughness: 0.8 }),
      velvet: tex.fabric(0x6e1a22), teal: tex.fabric(0x2a5a5a), steel: M.steel, wood: M.mahogany,
      stone: std(0x8d8a86, { roughness: 0.9 }), dark: std(0x23262b, { roughness: 0.6 }),
    };
    const sofa = (x, z, rot, w, mat) => {
      const g = group(x, z, rot);
      rbox(w, 0.42, 0.8, 0.1, mat, 0, 0, 0, g);
      rbox(w, 0.5, 0.2, 0.08, mat, 0, 0.42, -0.32, g);
      [-1, 1].forEach(sd => rbox(0.2, 0.62, 0.8, 0.08, mat, sd * (w / 2 - 0.1), 0, 0, g));
      const [cw, cd] = Math.abs(Math.sin(rot)) > 0.5 ? [0.85, w] : [w, 0.85];
      addCollider(x, z, cw, cd, { cover: true });
    };
    const plant = (x, z, s = 1) => {
      cyl(0.22 * s, 0.17 * s, 0.45 * s, H.gold, x, 0, z);
      [0, 1.3, 2.6, 3.9, 5.2].forEach(a => { const l = mesh(new THREE.ConeGeometry(0.1 * s, 0.9 * s, 5), M.needle, x + Math.cos(a) * 0.18 * s, 0.75 * s, z + Math.sin(a) * 0.18 * s); l.rotation.set(Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6); });
      addCollider(x, z, 0.5 * s, 0.5 * s);
    };
    const roundTable = (x, z, chairs = 3) => {
      cyl(0.55, 0.55, 0.05, H.cloth, x, 0.72, z);
      cyl(0.57, 0.6, 0.35, H.cloth, x, 0.4, z);
      cyl(0.05, 0.08, 0.72, M.darkWood, x, 0, z, root, 8);
      mesh(new THREE.SphereGeometry(0.04, 8, 6), glow(0xffd58a, 5), x, 0.86, z, root, false);
      addCollider(x, z, 1.1, 1.1);
      for (let i = 0; i < chairs; i++) {
        const a = i * Math.PI * 2 / chairs + 0.4, cx = x + Math.cos(a) * 0.85, cz = z + Math.sin(a) * 0.85;
        const g = group(cx, cz, -a - Math.PI / 2);
        rbox(0.4, 0.06, 0.4, 0.02, H.velvet, 0, 0.42, 0, g);
        rbox(0.4, 0.45, 0.06, 0.02, M.darkWood, 0, 0.45, -0.18, g);
        [[-0.16, -0.16], [0.16, -0.16], [-0.16, 0.16], [0.16, 0.16]].forEach(([lx, lz]) => leg(0.42, M.darkWood, lx, lz, g, 0.025, 0.02));
        addCollider(cx, cz, 0.42, 0.42);
      }
    };
    const luggageCart = (x, z, rot = 0) => {
      const g = group(x, z, rot);
      box(1.1, 0.06, 0.6, H.gold, 0, 0.18, 0, g);
      [-0.5, 0.5].forEach(sx => { cyl(0.02, 0.02, 1.5, H.gold, sx, 0.2, -0.25, g, 6); cyl(0.02, 0.02, 1.5, H.gold, sx, 0.2, 0.25, g, 6); });
      const arch = mesh(new THREE.TorusGeometry(0.5, 0.025, 6, 20, Math.PI), H.gold, 0, 1.7, 0, g); arch.rotation.y = Math.PI / 2; arch.scale.set(0.5, 1, 1);
      mesh(new THREE.BoxGeometry(1.04, 0.03, 0.03), H.gold, 0, 1.7, 0, g);
      for (const [sx, sz] of [[-0.45, -0.25], [0.45, -0.25], [-0.45, 0.25], [0.45, 0.25]]) { const w = cyl(0.07, 0.07, 0.04, M.black, sx, 0.07, sz, g, 10); w.rotation.z = Math.PI / 2; }
      rbox(0.7, 0.45, 0.4, 0.05, std(0x8e1f26, { roughness: 0.4 }), -0.1, 0.24, 0, g);
      rbox(0.5, 0.35, 0.35, 0.05, std(0x2f4f8a, { roughness: 0.4 }), 0.15, 0.69, 0, g);
      rbox(0.35, 0.28, 0.3, 0.05, std(0xd9a750, { roughness: 0.5 }), -0.15, 1.04, 0, g);
      const [cw, cd] = Math.abs(Math.sin(rot)) > 0.5 ? [0.7, 1.2] : [1.2, 0.7];
      addCollider(x, z, cw, cd, { cover: true });
    };
    const suitcases = (x, z, n, seed = 1) => {
      let y = 0;
      for (let i = 0; i < n; i++) {
        const w = 0.6 - (i % 2) * 0.1, h = 0.3 + ((i * seed) % 3) * 0.05;
        rbox(w, h, 0.42, 0.05, std([0x8e1f26, 0x2f4f8a, 0x5a3a20, 0x2c5a3c][(i + seed) % 4], { roughness: 0.45 }), x + (i % 2) * 0.05, y, z, base);
        y += h;
      }
      addCollider(x, z, 0.65, 0.5);
    };
    const bed = (x, z, rot, w, l, blanket) => {
      const g = group(x, z, rot);
      rbox(w, 0.35, l, 0.05, M.mahogany, 0, 0.12, 0, g);
      rbox(w - 0.06, 0.18, l - 0.1, 0.06, H.cloth, 0, 0.45, 0, g);
      rbox(w - 0.02, 0.06, l * 0.62, 0.03, blanket, 0, 0.62, l * 0.17, g);
      rbox(w, 0.9, 0.08, 0.03, M.mahogany, 0, 0.12, -l / 2, g);
      [-1, 1].forEach(sd => rbox(w * 0.38, 0.12, 0.3, 0.06, H.cloth, sd * w * 0.22, 0.63, -l / 2 + 0.25, g));
      const [cw, cd] = Math.abs(Math.sin(rot)) > 0.5 ? [l, w] : [w, l];
      addCollider(x, z, cw, cd);
    };
    const wardrobe = (x, z, rot, w = 1.1) => {
      const g = group(x, z, rot);
      rbox(w, 2.1, 0.55, 0.03, M.mahogany, 0, 0, 0, g);
      [-1, 1].forEach(sd => mesh(new THREE.SphereGeometry(0.03, 8, 6), H.gold, sd * 0.06, 1.1, 0.29, g, false));
      const [cw, cd] = Math.abs(Math.sin(rot)) > 0.5 ? [0.6, w + 0.05] : [w + 0.05, 0.6];
      addCollider(x, z, cw, cd, { cover: true });
    };
    // the goods lift: a steel cage with a brass frame and an arrow lamp, on both floors
    const LIFT = { x: 19.15, z: 0.95 };
    const liftCage = () => {
      box(1.6, 0.02, 1.7, std(0x8a8f96, { metalness: 0.6, roughness: 0.4 }), LIFT.x - 0.05, 0, LIFT.z);
      box(0.08, 2.4, 1.8, H.steel, LIFT.x - 0.9, 0, LIFT.z);
      addCollider(LIFT.x - 0.9, LIFT.z, 0.1, 1.8);
      [-0.85, 0.75].forEach(dx => box(0.1, 2.4, 0.1, H.gold, LIFT.x + dx, 0, LIFT.z + 0.88));
      box(1.75, 0.18, 0.12, H.gold, LIFT.x - 0.05, 2.3, LIFT.z + 0.88);
      for (let i = 0; i < 7; i++) box(0.02, 2.2, 0.02, H.steel, LIFT.x - 0.75 + i * 0.25, 0, LIFT.z - 0.86);
      mesh(new THREE.ConeGeometry(0.09, 0.16, 3), glow(0xffb347, 4), LIFT.x - 0.05, 2.62, LIFT.z + 0.9, base, false);
    };

    // ---------- Lobby ----------
    // reception desk with a bell, the key rack behind it
    rbox(3.4, 1.05, 0.7, 0.04, M.mahogany, 7.9, 0, 5.25);
    box(3.5, 0.06, 0.8, std(0xefe8da, { roughness: 0.2 }), 7.9, 1.05, 5.25);
    box(3.0, 0.5, 0.04, H.gold, 7.9, 0.3, 5.62);
    cyl(0.07, 0.08, 0.06, H.gold, 6.7, 1.11, 5.3); mesh(new THREE.SphereGeometry(0.06, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2), H.gold, 6.7, 1.17, 5.3);
    addCollider(7.9, 5.25, 3.5, 0.8, { cover: true });
    box(2.6, 1.0, 0.12, M.darkWood, 7.9, 1.2, 4.17);
    for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) mesh(new THREE.BoxGeometry(0.05, 0.12, 0.02), H.gold, 6.85 + i * 0.42, 1.38 + j * 0.3, 4.25, root, false);
    // a sitting area (hiding places), the big tree, plants and a luggage cart by the door
    const lrug = mesh(new THREE.PlaneGeometry(3.2, 4.0), tex.rug(), 8.2, 0.014, 8.9, root, false); lrug.rotation.x = -Math.PI / 2;
    sofa(8.2, 7.4, 0, 2.2, H.teal);
    sofa(8.2, 10.4, Math.PI, 2.2, H.teal);
    rbox(1.2, 0.4, 0.6, 0.05, M.mahogany, 8.2, 0, 8.9); addCollider(8.2, 8.9, 1.25, 0.65);
    plant(5.6, 13.4); plant(14.4, 4.6); plant(14.4, 13.4); plant(5.6, 4.6, 0.8);
    luggageCart(6.4, 12.6, 0.2);
    {
      const g = group(13.7, 8.0);
      rbox(0.7, 0.35, 0.7, 0.05, H.velvet, 0, 0, 0, g);
      const tm = std(0x1d5a3a, { roughness: 0.8 });
      [[1.25, 1.1, 0.7], [1.05, 1.0, 1.35], [0.85, 0.9, 1.95], [0.62, 0.8, 2.5], [0.38, 0.7, 2.95]].forEach(([r, h, y]) => mesh(new THREE.ConeGeometry(r, h, 16), tm, 0, y, 0, g));
      mesh(new THREE.OctahedronGeometry(0.2), glow(0xffd34d, 5), 0, 3.45, 0, g, false);
      const bulbs = new THREE.Group(); bulbs.userData.dynamic = true; g.add(bulbs);
      const bg = new THREE.SphereGeometry(0.05, 8, 6), cols = [0xff4040, 0xffd34d, 0x4da6ff, 0xffffff, 0xff7ae0];
      for (let i = 0; i < 60; i++) {
        const y = 0.45 + (i / 60) * 2.7, r = 1.22 * (1 - (y - 0.3) / 3.3) + 0.05, a = i * 2.4;
        const m = glow(cols[i % 5], 4);
        mesh(bg, m, Math.cos(a) * r, y, Math.sin(a) * r, bulbs, false);
        twinkles.push({ m, color: m.color.clone(), phase: i * 1.3 });
      }
      for (let i = 0; i < 5; i++) rbox(0.35, 0.3, 0.35, 0.04, [M.red, M.green, H.velvet, M.navy, M.red][i], Math.cos(i * 1.3) * 0.95, 0, Math.sin(i * 1.3) * 0.95, g);
      addCollider(13.7, 8.0, 2.2, 2.2, { cover: true });
      pointLight(0xffc27a, 6, 13.7, 2.2, 8.4, { distance: 8 });
    }
    // brass floor lamps
    [[5.5, 7.2], [10.1, 7.0]].forEach(([x, z]) => {
      cyl(0.16, 0.2, 0.04, H.gold, x, 0, z); cyl(0.025, 0.025, 1.6, H.gold, x, 0.04, z, root, 6);
      mesh(new THREE.CylinderGeometry(0.14, 0.24, 0.3, 14, 1, true), M.lampShade, x, 1.75, z, root, false);
      addCollider(x, z, 0.35, 0.35);
    });
    pointLight(0xffe2b0, 9, 8.6, 2.7, 9.6, { distance: 12, shadow: true });

    // ---------- The revolving door ----------
    const rev = new THREE.Group();
    rev.userData.dynamic = true;
    rev.position.set(9.3, 0, 14);
    root.add(rev);
    const revGlass = new THREE.MeshStandardMaterial({ color: 0xb8d0e8, transparent: true, opacity: 0.22, roughness: 0.05, metalness: 0.3, side: THREE.DoubleSide, depthWrite: false });
    for (const a0 of [Math.PI / 2, Math.PI * 1.5]) {
      mesh(new THREE.CylinderGeometry(1.05, 1.05, 2.3, 20, 1, true, a0 - 0.85, 1.7), revGlass, 0, 1.15, 0, rev, false);
      mesh(new THREE.CylinderGeometry(1.07, 1.07, 0.08, 20, 1, true, a0 - 0.85, 1.7), H.gold, 0, 0.04, 0, rev, false);
    }

    const wings = new THREE.Group();
    rev.add(wings);
    cyl(0.05, 0.05, 2.3, H.gold, 0, 0, 0, wings, 8);
    for (let k = 0; k < 4; k++) {
      const w = new THREE.Group(); w.rotation.y = k * Math.PI / 2; wings.add(w);
      mesh(new THREE.BoxGeometry(0.98, 2.1, 0.03), revGlass, 0.52, 1.12, 0, w, false);
      mesh(new THREE.BoxGeometry(0.98, 0.06, 0.05), H.gold, 0.52, 0.08, 0, w, false);
      mesh(new THREE.BoxGeometry(0.98, 0.06, 0.05), H.gold, 0.52, 2.16, 0, w, false);
      mesh(new THREE.BoxGeometry(0.05, 2.1, 0.05), H.gold, 1.0, 1.12, 0, w, false);
      mesh(new THREE.BoxGeometry(0.6, 0.04, 0.06), H.gold, 0.52, 1.05, 0, w, false);
    }
    // the canopy with the hotel's name, a red carpet and brass posts
    // (in its own group: it is hidden while he is inside, so it never blocks the view)
    const canopy = new THREE.Group(); canopy.userData.dynamic = true; root.add(canopy);
    mesh(new THREE.CylinderGeometry(1.12, 1.12, 0.16, 24), H.green, 9.3, 2.38, 14, canopy, false); // the revolving door's roof
    mesh(new THREE.TorusGeometry(1.12, 0.03, 6, 32), H.gold, 9.3, 2.3, 14, canopy, false).rotation.x = Math.PI / 2;
    box(3.6, 0.22, 2.2, H.green, 9.3, 2.62, 15.25, canopy);
    box(3.64, 0.05, 2.24, H.gold, 9.3, 2.6, 15.25, canopy);
    const sc = document.createElement('canvas'); sc.width = 512; sc.height = 64;
    { const x = sc.getContext('2d'); x.fillStyle = '#123a2e'; x.fillRect(0, 0, 512, 64); x.fillStyle = '#ffd98a'; x.font = '900 34px Nunito, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('★ GRAND HOTEL POOLSTER ★', 256, 34); }
    const signTex = new THREE.CanvasTexture(sc); signTex.colorSpace = THREE.SRGBColorSpace;
    mesh(new THREE.PlaneGeometry(3.4, 0.42), new THREE.MeshStandardMaterial({ map: signTex, emissive: 0xffffff, emissiveMap: signTex, emissiveIntensity: 1.3 }), 9.3, 2.75, 16.37, canopy, false);
    [[7.65, 16.15], [10.95, 16.15]].forEach(([x, z]) => { cyl(0.05, 0.05, 2.62, H.gold, x, 0, z, canopy, 8); addCollider(x, z, 0.14, 0.14); });
    const carpet = mesh(new THREE.PlaneGeometry(2.0, 8.0), std(0x8e1f26, { roughness: 0.9 }), 9.3, 0.012, 19.2, root, false); carpet.rotation.x = -Math.PI / 2; carpet.receiveShadow = true;
    const walk = mesh(new THREE.PlaneGeometry(34, 9.6), std(0x77736e, { roughness: 0.95 }), 10, -0.004, 19.0, root, false); walk.rotation.x = -Math.PI / 2; walk.receiveShadow = true;
    box(34, 0.14, 0.3, H.stone, 10, 0, 23.85);
    [[6.2, 15.4], [12.4, 15.4]].forEach(([x, z]) => plant(x, z, 1.2));
    pointLight(0xffd9a0, 6, 9.3, 2.3, 15.4, { distance: 8, outside: true });
    // the city around it: tall buildings with lit windows (no shadows: the moon would hide the hotel)
    const wc = document.createElement('canvas'); wc.width = 128; wc.height = 128;
    { const x = wc.getContext('2d'); x.fillStyle = '#3a3a42'; x.fillRect(0, 0, 128, 128); for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { x.fillStyle = Math.random() < 0.55 ? '#ffd98a' : '#1d2230'; x.fillRect(i * 32 + 8, j * 32 + 8, 16, 18); } }
    const winTex = new THREE.CanvasTexture(wc); winTex.colorSpace = THREE.SRGBColorSpace; winTex.wrapS = winTex.wrapT = THREE.RepeatWrapping;
    for (const [x, z, w, d, h] of [[-3, -9, 9, 8, 15], [8, -11, 9, 9, 20], [19, -9, 9, 8, 13], [-10, 5, 8, 12, 17], [-9, -6, 6, 8, 11], [-11, 19, 8, 8, 12]]) {
      const t = winTex.clone(); t.needsUpdate = true; t.repeat.set(w / 3, h / 3);
      mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.55, roughness: 0.8 }), x, h / 2, z, root, false);
    }

    // ---------- Luggage room ----------
    box(0.6, 1.9, 5.4, M.darkWood, 0.42, 0, 10.6); addCollider(0.42, 10.6, 0.65, 5.4);
    for (let i = 0; i < 8; i++) for (let j = 0; j < 3; j++) rbox(0.42, 0.34, 0.6, 0.05, std([0x8e1f26, 0x2f4f8a, 0x5a3a20, 0x2c5a3c, 0xd9a750][(i + j) % 5], { roughness: 0.45 }), 0.45, 0.1 + j * 0.6, 8.2 + i * 0.65);
    luggageCart(2.0, 12.7, Math.PI / 2 + 0.2);
    luggageCart(3.9, 8.4, 0.1);
    suitcases(4.2, 13.3, 4, 2);
    pointLight(0xffd9a0, 4, 2.6, 2.4, 10.6, { distance: 7 });

    // ---------- Bar ----------
    rbox(3.6, 1.05, 0.6, 0.04, M.mahogany, 2.4, 0, 1.25);
    box(3.7, 0.06, 0.7, std(0x2a1a12, { roughness: 0.2 }), 2.4, 1.05, 1.25);
    addCollider(2.4, 1.25, 3.7, 0.7, { cover: true });
    box(3.8, 0.06, 0.3, M.darkWood, 2.4, 1.5, 0.25); box(3.8, 0.06, 0.3, M.darkWood, 2.4, 2.0, 0.25);
    for (let i = 0; i < 16; i++) mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.28, 8), glow([0x40d870, 0xffb347, 0xff6a6a, 0x9fd8ff][i % 4], 1.6), 0.8 + (i % 8) * 0.45, 1.68 + Math.floor(i / 8) * 0.5, 0.25, root, false);
    for (const x of [1.0, 2.0, 3.0, 4.0]) { cyl(0.18, 0.18, 0.06, H.velvet, x, 0.72, 2.0); cyl(0.03, 0.03, 0.72, H.gold, x, 0, 2.0, root, 6); addCollider(x, 2.0, 0.36, 0.36); }
    roundTable(1.5, 4.6, 2); roundTable(3.6, 4.0, 2);
    pointLight(0xff9a6a, 5, 2.5, 2.4, 3.2, { distance: 7 });

    // ---------- Service corridor ----------
    luggageCart(7.6, 1.0, 0);
    {
      const g = group(10.6, 3.1);
      box(1.1, 0.9, 0.6, std(0xdcd4c2), 0, 0.15, 0, g);
      rbox(1.0, 0.25, 0.5, 0.1, H.cloth, 0, 1.0, 0, g);
      addCollider(10.6, 3.1, 1.15, 0.65, { cover: true });
    }
    for (let i = 0; i < 3; i++) box(0.7, 0.55, 0.7, std(0x9a7a50), 13.9 - (i % 2) * 0.2, i * 0.55, 0.6);
    addCollider(13.8, 0.6, 0.85, 0.8, { cover: true });
    pointLight(0xdfe8ff, 3, 10, 2.4, 2, { distance: 8 });

    // ---------- Kitchen ----------
    rbox(1.2, 0.92, 2.4, 0.03, H.steel, 17.2, 0, 4.2); addCollider(17.2, 4.2, 1.25, 2.45);
    for (const [x, z, c] of [[16.95, 3.6, 0x8a8f96], [17.4, 4.7, 0xc0262d]]) { cyl(0.18, 0.16, 0.22, std(c, { metalness: 0.6, roughness: 0.35 }), x, 0.92, z); }
    rbox(0.65, 0.92, 3.0, 0.03, H.dark, 19.6, 0, 4.5); addCollider(19.6, 4.5, 0.7, 3.0);
    for (let i = 0; i < 4; i++) mesh(new THREE.TorusGeometry(0.11, 0.025, 6, 14), glow(0xff6a1a, 2), 19.55, 0.94, 3.4 + i * 0.75, root, false).rotation.x = Math.PI / 2;
    rbox(1.0, 2.0, 0.8, 0.04, std(0xe9e2d2, { roughness: 0.4 }), 15.75, 0, 0.55); addCollider(15.75, 0.55, 1.05, 0.85, { cover: true });
    box(1.4, 1.6, 0.45, H.steel, 19.15, 0, 7.6); addCollider(19.15, 7.6, 1.45, 0.5);
    liftCage();
    pointLight(0xe8f0ff, 6, 17.4, 2.6, 3.6, { distance: 9 });

    // ---------- Restaurant ----------
    roundTable(18.8, 9.4); roundTable(16.7, 11.5); roundTable(18.8, 12.8);
    plant(19.5, 13.5, 0.8);
    pointLight(0xffd090, 5, 17.6, 2.4, 11, { distance: 8 });

    // ---------- Upstairs: the guest rooms ----------
    floor = 1; base = up; shadows = false;
    const upY = y => y + UP;
    // your suite
    bed(2.0, 2.4, 0, 2.0, 2.3, H.velvet);
    wardrobe(6.35, 0.6, Math.PI, 1.1);
    rbox(1.2, 0.6, 0.45, 0.03, M.mahogany, 2.2, 0, 6.55); addCollider(2.2, 6.55, 1.25, 0.5);
    rbox(0.8, 0.5, 0.06, 0.02, M.black, 2.2, 0.62, 6.6);
    suitcases(5.6, 5.8, 2, 3);
    pointLight(0xffd9a0, 4, 3.5, upY(2.4), 3.5, { distance: 8 });
    // room 13: where the burglars stay (their plan lies on the desk at night)
    bed(1.2, 8.9, Math.PI / 2, 1.2, 2.0, std(0x5a5236));
    bed(1.2, 12.0, Math.PI / 2, 1.2, 2.0, std(0x4a3626));
    rbox(1.4, 0.78, 0.6, 0.03, M.mahogany, 5.4, 0, 13.4); addCollider(5.4, 13.4, 1.45, 0.65);
    rbox(0.7, 0.2, 0.45, 0.04, std(0x3a3226), 4.6, 0, 8.0); rbox(0.7, 0.2, 0.45, 0.04, std(0x2b2b33), 4.6, 0.2, 8.05); addCollider(4.6, 8.0, 0.75, 0.5);
    wardrobe(6.35, 13.35, Math.PI, 1.0);
    pointLight(0xffd9a0, 4, 3.6, upY(2.4), 10.6, { distance: 8 });
    // the linen room with the goods lift
    box(3.2, 2.0, 0.5, M.cabinet, 15.4, 0, 5.65); addCollider(15.4, 5.65, 3.25, 0.55, { cover: true });
    for (let i = 0; i < 10; i++) rbox(0.5, 0.25, 0.35, 0.06, std([0xf4f1ea, 0xc9e0f0, 0xf4f1ea, 0xe8c9c9][i % 4]), 14.1 + (i % 5) * 0.65, 0.3 + Math.floor(i / 5) * 0.8, 5.5);
    {
      const g = group(16.2, 2.4);
      box(1.1, 0.9, 0.6, std(0xdcd4c2), 0, 0.15, 0, g);
      rbox(1.0, 0.3, 0.5, 0.1, H.cloth, 0, 1.0, 0, g);
      addCollider(16.2, 2.4, 1.15, 0.65, { cover: true });
    }
    liftCage();
    pointLight(0xe8f0ff, 3, 16.5, upY(2.4), 3, { distance: 7 });
    // room 14
    bed(18.6, 10.2, -Math.PI / 2, 1.8, 2.2, M.navy);
    wardrobe(13.65, 13.2, Math.PI / 2, 1.1);
    // the corridor: a room-service trolley and plants
    {
      const g = group(8.0, 13.2);
      box(0.9, 0.75, 0.55, H.steel, 0, 0.1, 0, g);
      rbox(0.95, 0.05, 0.6, 0.02, H.cloth, 0, 0.85, 0, g);
      mesh(new THREE.SphereGeometry(0.18, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), H.steel, 0, 0.9, 0, g);
      addCollider(8.0, 13.2, 0.95, 0.6, { cover: true });
    }
    plant(7.5, 0.6, 0.9); plant(12.5, 0.6, 0.9);
    floor = 0; base = root; shadows = true;

    hotelInfo = { lift: { x: LIFT.x, z: LIFT.z + 0.05 }, revolve: { x: 9.3, z: 14, wings }, canopy, plan: { x: 5.4, z: 13.4, floor: 1, y: UP + 0.8 } };
  }

  // ================= Level 5: the chase through the city =================
  // From the hotel's front door: the street, the shopping lane, the park with the ice rink and the
  // taxi square. The blocks between them are solid; they fade down when they hide the boy.
  let cityInfo = null;
  if (LEVEL === 5) {
    floor = 0; base = root; shadows = true;
    const concrete = std(0x8a8782, { roughness: 0.95 }), asphalt = std(0x34383f, { roughness: 0.85 });
    const flat = (w, d, mat, x, z, y = 0.004) => { const m = mesh(new THREE.PlaneGeometry(w, d), mat, x, y, z, root, false); m.rotation.x = -Math.PI / 2; m.receiveShadow = true; return m; };
    flat(10, 14, std(0x6f6a64, { roughness: 0.95 }), 27, 37); // the shopping lane (cobbles)
    flat(16, 12, concrete, 2, 68); // the taxi square
    flat(1.6, 18, concrete, 27, 53, 0.006); flat(28, 1.6, concrete, 13, 60.2, 0.006); flat(1.6, 8, concrete, 2, 64, 0.006); // park paths
    // snow banks around the edge
    const bank = (x, z, w, d) => { const b = mesh(new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), M.snow, x, 0, z, root, false); b.scale.set(w / 2, 0.6, d / 2); b.receiveShadow = true; };
    for (let z = 25; z <= 74; z += 2.6) bank(-7.2, z, 2.4, 3);
    for (let z = 16; z <= 74; z += 2.6) bank(33.2, z, 2.4, 3);
    for (let x = -6; x <= 32; x += 2.8) bank(x, 75.2, 3.2, 2.2);
    // buildings with lit windows; each one fades down when it stands between the camera and the boy
    const wc = document.createElement('canvas'); wc.width = 128; wc.height = 128;
    { const x = wc.getContext('2d'); x.fillStyle = '#4a3a36'; x.fillRect(0, 0, 128, 128); for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { x.fillStyle = Math.random() < 0.6 ? '#ffd98a' : '#1d2230'; x.fillRect(i * 32 + 8, j * 32 + 8, 16, 18); } }
    const cityWin = new THREE.CanvasTexture(wc); cityWin.colorSpace = THREE.SRGBColorSpace; cityWin.wrapS = cityWin.wrapT = THREE.RepeatWrapping;
    const tints = [0xffffff, 0xffd8c8, 0xd8e4ff, 0xe8ffd8];
    const building = (x0, z0, x1, z1, h, i) => {
      const w = x1 - x0, d = z1 - z0;
      const t = cityWin.clone(); t.needsUpdate = true; t.repeat.set(Math.max(w, d) / 3, h / 3);
      const g = new THREE.Group(); g.userData.dynamic = true; g.position.set((x0 + x1) / 2, 0, (z0 + z1) / 2); root.add(g);
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, WALL_H, d), new THREE.MeshStandardMaterial({ map: t, color: tints[i % 4], emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.45, roughness: 0.85 }));
      m.position.y = WALL_H / 2; g.add(m);
      const roof = new THREE.Mesh(new THREE.BoxGeometry(w + 0.3, 0.25, d + 0.3), M.snow); roof.position.y = WALL_H; g.add(roof);
      g.scale.y = h / WALL_H;
      addCollider((x0 + x1) / 2, (z0 + z1) / 2, w, d, { wall: true });
      walls.push({ mesh: g, alongX: true, fixed: z0, min: x0, max: x1, fullH: h, h, door: false, floor: 0, box: { x0, x1, z0, z1 } });
    };
    [[-6, 30, 4, 44, 6], [4, 30, 13, 44, 7.5], [13, 30, 22, 44, 5.5], [10, 62, 20, 74.5, 6.5], [20, 62, 32, 74.5, 8]].forEach((b, i) => building(...b, i));
    // shop windows and awnings along the lane
    const shop = (z, name, color) => {
      box(0.08, 1.5, 2.4, glow(0xffd9a0, 1.5), 22.05, 0.5, z);
      box(0.9, 0.1, 2.8, std(color, { roughness: 0.6 }), 22.45, 2.3, z).rotation.z = -0.35;
      const c = document.createElement('canvas'); c.width = 256; c.height = 48;
      const x = c.getContext('2d'); x.fillStyle = '#1b1b22'; x.fillRect(0, 0, 256, 48); x.fillStyle = '#ffd98a'; x.font = '900 28px Nunito, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(name, 128, 26);
      const st = new THREE.CanvasTexture(c); st.colorSpace = THREE.SRGBColorSpace;
      const sg = mesh(new THREE.PlaneGeometry(2.4, 0.45), new THREE.MeshStandardMaterial({ map: st, emissive: 0xffffff, emissiveMap: st, emissiveIntensity: 1 }), 22.07, 2.75, z, root, false);
      sg.rotation.y = Math.PI / 2;
    };
    shop(32.5, 'BAKKER', 0x8e1f26); shop(36, 'SPEELGOED', 0x2c5a3c); shop(39.5, 'BLOEMEN', 0x2f4f8a); shop(42.8, 'KAAS', 0xd9a750);
    // the park: trees to hide behind, benches, lamps
    const pine = (x, z, s) => {
      cyl(0.12 * s, 0.16 * s, 0.8 * s, M.trunk, x, 0, z);
      [[1.6, 1.6, 0.6], [1.25, 1.35, 1.5], [0.85, 1.1, 2.3], [0.5, 0.8, 2.95]].forEach(([r, h, y]) => {
        mesh(new THREE.ConeGeometry(r * s, h * s, 12), M.needle, x, (y + h / 2 - 0.4) * s, z);
        mesh(new THREE.ConeGeometry(r * s * 0.72, h * s * 0.36, 12), M.snow, x, (y + h - 0.55) * s, z, root, false);
      });
      addCollider(x, z, 0.9 * s, 0.9 * s, { cover: true });
    };
    [[-3, 47, 1.0], [0, 57, 1.1], [-4, 52, 0.8], [22, 47.5, 0.9], [29.5, 57, 1.0], [24, 57.5, 0.8], [5, 59, 0.7], [18.5, 59, 0.8]].forEach(p => pine(...p));
    const bench = (x, z, rot) => { const g = group(x, z, rot); box(1.6, 0.08, 0.45, std(0x6b4a2e), 0, 0.42, 0, g); box(1.6, 0.4, 0.06, std(0x6b4a2e), 0, 0.5, -0.2, g); [-0.7, 0.7].forEach(sx => box(0.06, 0.42, 0.4, M.black, sx, 0, 0, g)); addCollider(x, z, Math.abs(Math.sin(rot)) > 0.5 ? 0.5 : 1.6, Math.abs(Math.sin(rot)) > 0.5 ? 1.6 : 0.5); };
    bench(3, 50, Math.PI / 2); bench(21, 55, -Math.PI / 2); bench(12, 45.5, Math.PI);
    const lampPost5 = std(0x1c1c1c, { metalness: 0.6 });
    for (const [x, z] of [[22.3, 33], [22.3, 41], [31.6, 37], [8, 45], [17, 60.6], [-5.4, 61], [9.3, 61.5], [-5.4, 47]]) { cyl(0.06, 0.08, 3, lampPost5, x, 0, z); mesh(new THREE.SphereGeometry(0.2, 16, 10), glow(0xffd58a, 4), x, 3.1, z, root, false); }
    pointLight(0xffd9a0, 6, 27, 3, 37, { distance: 12, outside: true });
    pointLight(0xcfe6ff, 7, 12, 4, 52.5, { distance: 14, outside: true });
    pointLight(0xffd9a0, 3, -2, 5, 66, { distance: 12, outside: true });
    // the ice rink: smooth blue ice with a low white rim and a string of lights
    const RINK = { x: 12, z: 52.5, rx: 6.5, rz: 4.3 };
    const ice = mesh(new THREE.CircleGeometry(1, 48), std(0xbfe6ff, { roughness: 0.08, metalness: 0.15 }), RINK.x, 0.01, RINK.z, root, false);
    ice.rotation.x = -Math.PI / 2; ice.scale.set(RINK.rx, RINK.rz, 1); ice.receiveShadow = true;
    const rim = mesh(new THREE.TorusGeometry(1, 0.035, 6, 64), M.snow, RINK.x, 0.05, RINK.z, root, false);
    rim.rotation.x = -Math.PI / 2; rim.scale.set(RINK.rx, RINK.rz, 3);
    {
      const grp = new THREE.Group(); grp.userData.dynamic = true; root.add(grp);
      const geo = new THREE.SphereGeometry(0.07, 8, 6);
      for (let i = 0; i < 40; i++) {
        const a = i / 40 * Math.PI * 2, m = glow([0xff4040, 0x40ff70, 0x4da6ff, 0xffd34d][i % 4], 4);
        mesh(geo, m, RINK.x + Math.cos(a) * (RINK.rx + 0.15), 0.25, RINK.z + Math.sin(a) * (RINK.rz + 0.15), grp, false);
        twinkles.push({ m, color: m.color.clone(), phase: i * 0.9 });
      }
    }
    // the taxi stand on the square, and a big Christmas tree
    cyl(0.05, 0.05, 2.6, lampPost5, 4.8, 0, 64.2, root, 8);
    {
      const c = document.createElement('canvas'); c.width = 128; c.height = 64;
      const x = c.getContext('2d'); x.fillStyle = '#f2c12e'; x.fillRect(0, 0, 128, 64); x.fillStyle = '#1b1b1b'; x.font = '900 40px Nunito, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('TAXI', 64, 34);
      const st = new THREE.CanvasTexture(c); st.colorSpace = THREE.SRGBColorSpace;
      const sgn = new THREE.MeshStandardMaterial({ map: st, emissive: 0xffffff, emissiveMap: st, emissiveIntensity: 0.9, side: THREE.DoubleSide });
      mesh(new THREE.PlaneGeometry(0.9, 0.45), sgn, 4.8, 2.6, 64.2, root, false);
    }
    for (let x = -5; x <= 9; x += 2) flat(1.2, 0.12, std(0xf2c12e), x, 66.0, 0.008); // yellow kerb paint
    {
      const tx = -3, tz = 71.5;
      cyl(0.2, 0.25, 0.6, M.trunk, tx, 0, tz);
      [[2.0, 2.0, 0.5], [1.6, 1.8, 1.7], [1.15, 1.5, 2.8], [0.7, 1.1, 3.8]].forEach(([r, h, y]) => mesh(new THREE.ConeGeometry(r, h, 14), M.needle, tx, y + h / 2 - 0.4, tz));
      mesh(new THREE.OctahedronGeometry(0.3), glow(0xffd34d, 4), tx, 5.0, tz, root, false);
      addCollider(tx, tz, 2.4, 2.4, { cover: true });
      const grp = new THREE.Group(); grp.userData.dynamic = true; root.add(grp);
      const geo = new THREE.SphereGeometry(0.08, 8, 6);
      for (let i = 0; i < 36; i++) {
        const y = 0.6 + (i / 36) * 3.6, r = 1.9 * (1 - (y - 0.3) / 4.4), a = i * 2.4, m = glow([0xff4040, 0xffd34d, 0x4da6ff, 0x40ff70][i % 4], 4);
        mesh(geo, m, tx + Math.cos(a) * r, y, tz + Math.sin(a) * r, grp, false);
        twinkles.push({ m, color: m.color.clone(), phase: i * 1.7 });
      }
    }
    cityInfo = { rink: RINK, taxi: { x: 1.5, z: 69 }, from: { x: -16, z: 69 } };
    floor = 0; base = root; shadows = true;
  }

  const drawCalls = mergeStatic(root) + mergeStatic(up) + (roof ? mergeStatic(roof) : 0) + (cellar ? mergeStatic(cellar) : 0);
  // Hand out everything game logic uses in world (scaled) coordinates.
  for (const c of colliders) { c.minX *= S; c.maxX *= S; c.minZ *= S; c.maxZ *= S; }
  for (const w of walls) { w.fixed *= S; w.min *= S; w.max *= S; if (w.box) for (const k of ['x0', 'x1', 'z0', 'z1']) w.box[k] *= S; }
  if (cityInfo) { for (const k of ['x', 'z', 'rx', 'rz']) cityInfo.rink[k] *= S; for (const o of [cityInfo.taxi, cityInfo.from]) { o.x *= S; o.z *= S; } }
  if (streetInfo) { const g = streetInfo.garage; for (const k of ['x0', 'x1', 'z0', 'z1']) g[k] *= S; }
  if (hotelInfo) for (const o of [hotelInfo.lift, hotelInfo.revolve, hotelInfo.plan]) { o.x *= S; o.z *= S; if (o.y) o.y *= S; }
  return { colliders, walls, lights, twinkles, doors, flames, drawCalls, upper: up, root, roof, cellar, pit, zip, street: streetInfo, hotel: hotelInfo, city: cityInfo };
}

// Performance: merge every static mesh that shares a material into one mesh,
// so the GPU draws a few dozen objects instead of over a thousand.
function mergeStatic(root) {
  root.updateMatrixWorld(true);
  // geometry is baked relative to root, because the merged meshes go back into root
  const toRoot = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const rel = new THREE.Matrix4();
  const buckets = new Map();
  const remove = [];
  root.traverse(o => {
    if (!o.isMesh) return;
    for (let p = o; p && p !== root; p = p.parent) if (p.userData.dynamic) return;
    if (Array.isArray(o.material)) return;
    const key = `${o.material.uuid}|${o.castShadow}|${o.receiveShadow}`;
    let geo = o.geometry.clone().applyMatrix4(rel.multiplyMatrices(toRoot, o.matrixWorld));
    if (geo.index) geo = geo.toNonIndexed();
    for (const name of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv'].includes(name)) geo.deleteAttribute(name);
    if (!geo.attributes.uv) return;
    if (!buckets.has(key)) buckets.set(key, { mat: o.material, cast: o.castShadow, recv: o.receiveShadow, geos: [] });
    buckets.get(key).geos.push(geo);
    remove.push(o);
  });
  for (const o of remove) o.parent.remove(o);
  for (const b of buckets.values()) {
    const merged = mergeGeometries(b.geos);
    if (!merged) continue;
    const m = new THREE.Mesh(merged, b.mat);
    m.castShadow = b.cast;
    m.receiveShadow = b.recv;
    m.matrixAutoUpdate = false;
    root.add(m);
  }
  let count = 0;
  root.traverse(o => { if (o.isMesh) count++; });
  return count;
}

const AREAS = [
  ROOMS,
  UP_ROOMS,
  [{ id: 'roof', name: 'Het dak', x0: 0, x1: 20, z0: 0, z1: 14 }],
  [
    { id: 'storage', name: 'Voorraadkelder', x0: 12, x1: 20, z0: 5, z1: 9.5 },
    { id: 'boiler', name: 'Ketelruimte', x0: 12, x1: 20, z0: 9.5, z1: 14 },
  ],
];
if (LEVEL === 3) {
  // the street: the church first, so inside it counts as the church; the houses are solid
  AREAS[0] = [
    { id: 'church', name: 'Het kerkje', x0: -8.2, x1: -1.8, z0: 33.8, z1: 42.7 },
    { id: 'garage', name: 'Garage van de buren', x0: 15.3, x1: 20.2, z0: 34.3, z1: 42.7, outside: true },
    { id: 'street', name: 'De straat', x0: -9, x1: 31, z0: 14.4, z1: 44, outside: true },
  ];
  AREAS[1] = [];
}
if (LEVEL === 5) {
  // the city: the zones you can run through (the blocks between them are solid)
  AREAS[0] = [
    { id: 'street', name: 'Voor het hotel', x0: -6, x1: 32, z0: 14.4, z1: 30, outside: true },
    { id: 'lane', name: 'De winkelstraat', x0: 22, x1: 32, z0: 30, z1: 44, outside: true },
    { id: 'park', name: 'Het stadspark', x0: -6, x1: 32, z0: 44, z1: 62, outside: true },
    { id: 'square', name: 'Het taxiplein', x0: -6, x1: 10, z0: 62, z1: 74.5, outside: true },
  ];
  AREAS[1] = [];
}
if (LEVEL === 2) {
  AREAS[0] = [...ROOMS, { id: 'garden', name: 'Achtertuin', x0: -1, x1: 21, z0: -15, z1: 0 }];
  AREAS[1] = [...UP_ROOMS, { id: 'treehouse', name: 'Boomhut', x0: 1.5, x1: 4.5, z0: -11.5, z1: -8.5 }];
}
export function roomAt(x, z, f = 0) {
  x /= S; z /= S;
  return (AREAS[f] || []).find(r => x >= r.x0 && x < r.x1 && z >= r.z0 && z < r.z1) || null;
}
