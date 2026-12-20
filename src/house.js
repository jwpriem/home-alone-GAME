// Builds the McCallister-style house: rooms, walls, furniture, the outside.
// Units are metres. x runs west -> east (0..20), z runs north -> south (0..14).
import * as THREE from 'three';
import * as tex from './textures.js';

export const WALL_H = 3.2;
const T = 0.2; // wall thickness

export const ROOMS = [
  { id: 'hall', name: 'Hal', x0: 7, x1: 12, z0: 5, z1: 14, floor: 'planks', paper: 40 },
  { id: 'living', name: 'Woonkamer', x0: 0, x1: 7, z0: 5, z1: 14, floor: 'planks', paper: 8 },
  { id: 'den', name: 'Studeerkamer', x0: 0, x1: 7, z0: 0, z1: 5, floor: 'planks', paper: 140 },
  { id: 'kitchen', name: 'Keuken', x0: 7, x1: 20, z0: 0, z1: 5, floor: 'tiles', paper: 45 },
  { id: 'dining', name: 'Eetkamer', x0: 12, x1: 20, z0: 5, z1: 14, floor: 'planks', paper: 100 },
];

// Walls: from (x1,z1) to (x2,z2), axis aligned. gaps are [from, to] along the wall.
// A gap with door:true is filled with a closed door. inside: which face looks into the house.
const WALLS = [
  { a: [-T / 2, 0], b: [20 + T / 2, 0], ext: '+z', gaps: [[16, 17.2, 'door']], windows: [3.5, 10, 13] },
  { a: [-T / 2, 14], b: [20 + T / 2, 14], ext: '-z', gaps: [[8.6, 10.0, 'front']] },
  { a: [0, 0], b: [0, 14], ext: '+x', windows: [2.5, 7, 11.5] },
  { a: [20, 0], b: [20, 14], ext: '-x' },
  { a: [7, 0], b: [7, 14], gaps: [[2, 3.2], [8, 11]] },
  { a: [0, 5], b: [7, 5], gaps: [[3, 4.2]] },
  { a: [7, 5], b: [20, 5], gaps: [[8.5, 10.3], [15, 16.5]] },
  { a: [12, 5], b: [12, 14], gaps: [[5.3, 6.8]] },
];

const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...extra });

export function buildHouse(scene) {
  const colliders = [];
  const walls = [];
  const lights = [];
  const twinkles = [];
  const root = new THREE.Group();
  scene.add(root);

  const addCollider = (cx, cz, w, d, extra = {}) => colliders.push({ minX: cx - w / 2, maxX: cx + w / 2, minZ: cz - d / 2, maxZ: cz + d / 2, ...extra });

  // Place a box with its base on y. Returns the mesh.
  function block(w, h, d, color, x, y, z, { collide = false, parent = root, m } = {}) {
    const mesh = new THREE.Mesh(box(w, h, d), m || mat(color));
    mesh.position.set(x, y + h / 2, z);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    if (collide) addCollider(x, z, w, d);
    return mesh;
  }

  // ---------- Outside ----------
  const snow = new THREE.Mesh(new THREE.PlaneGeometry(140, 140), mat(0xdfe8f3, { roughness: 1 }));
  snow.rotation.x = -Math.PI / 2;
  snow.position.set(10, -0.02, 7);
  snow.receiveShadow = true;
  root.add(snow);
  const path = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 10), mat(0x8a8f99));
  path.rotation.x = -Math.PI / 2;
  path.position.set(9.3, -0.01, 19);
  root.add(path);
  const street = new THREE.Mesh(new THREE.PlaneGeometry(140, 7), mat(0x3b4049));
  street.rotation.x = -Math.PI / 2;
  street.position.set(10, -0.005, 27.5);
  root.add(street);
  block(2.4, 0.2, 1.2, 0x9a9590, 9.3, 0, 14.7); // porch step

  const pine = (x, z, s) => {
    const g = new THREE.Group();
    block(0.3 * s, 0.8 * s, 0.3 * s, 0x4a3222, 0, 0, 0, { parent: g });
    [[1.6, 1.6, 0.6], [1.2, 1.3, 1.6], [0.8, 1.1, 2.5]].forEach(([r, h, y]) => {
      const c = new THREE.Mesh(new THREE.ConeGeometry(r * s, h * s, 8), mat(0x1f4a35));
      c.position.y = y * s;
      c.castShadow = true;
      g.add(c);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(r * s * 0.7, h * s * 0.35, 8), mat(0xf4f7fb));
      cap.position.y = y * s + h * s * 0.34;
      g.add(cap);
    });
    g.position.set(x, 0, z);
    root.add(g);
  };
  [[-4, 3, 1.4], [-5, 11, 1.1], [24, 2, 1.3], [25, 12, 1.5], [3, 19, 1.2], [16, 20, 1], [-3, -5, 1.6], [12, -5, 1.3], [22, -4, 1]].forEach(p => pine(...p));

  const lamp = (x, z) => {
    block(0.12, 3, 0.12, 0x1c1c1c, x, 0, z);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffd58a }));
    bulb.position.set(x, 3.1, z);
    root.add(bulb);
  };
  lamp(7.6, 23.6);
  lamp(19, 23.6);

  // ---------- Floors ----------
  for (const r of ROOMS) {
    const w = r.x1 - r.x0, d = r.z1 - r.z0;
    const map = r.floor === 'tiles' ? tex.tiles(w, d) : tex.planks(w, d);
    const f = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat(0xffffff, { map, roughness: 0.55 }));
    f.rotation.x = -Math.PI / 2;
    f.position.set((r.x0 + r.x1) / 2, 0.005, (r.z0 + r.z1) / 2);
    f.receiveShadow = true;
    root.add(f);
  }

  // ---------- Walls ----------
  const paperMat = mat(0xffffff, { map: tex.wallpaper(35) });
  const brickMat = mat(0xffffff, { map: tex.brick() });
  const capMat = mat(0x3a2418);
  const doorMat = mat(0x5a2e1c, { roughness: 0.6 });
  const frontDoorMat = mat(0x8c1c22, { roughness: 0.5 });
  const FACE = { '+x': 0, '-x': 1, '+z': 4, '-z': 5 };
  let frontDoor = null;
  const doors = {};

  for (const w of WALLS) {
    const alongX = w.a[1] === w.b[1];
    const start = alongX ? w.a[0] : w.a[1];
    const end = alongX ? w.b[0] : w.b[1];
    const fixed = alongX ? w.a[1] : w.a[0];

    // Split the wall into solid parts and door parts.
    const parts = [];
    let cur = start;
    for (const [g0, g1, kind] of (w.gaps || []).slice().sort((p, q) => p[0] - q[0])) {
      parts.push({ s: cur, e: g0, kind: 'wall' });
      if (kind) parts.push({ s: g0, e: g1, kind });
      cur = g1;
    }
    parts.push({ s: cur, e: end, kind: 'wall' });

    for (const p of parts) {
      const len = p.e - p.s;
      if (len <= 0.01) continue;
      const mid = (p.s + p.e) / 2;
      let mats;
      if (p.kind === 'wall') {
        mats = Array(6).fill(w.ext ? brickMat : paperMat);
        if (w.ext) mats[FACE[w.ext]] = paperMat;
        mats[2] = capMat;
      } else {
        mats = Array(6).fill(p.kind === 'front' ? frontDoorMat : doorMat);
      }
      const geo = alongX ? box(len, 1, T) : box(T, 1, len);
      const mesh = new THREE.Mesh(geo, mats);
      const x = alongX ? mid : fixed;
      const z = alongX ? fixed : mid;
      const fullH = p.kind === 'wall' ? WALL_H : 2.3;
      mesh.scale.y = fullH;
      mesh.position.set(x, fullH / 2, z);
      mesh.castShadow = mesh.receiveShadow = true;
      root.add(mesh);
      addCollider(x, z, alongX ? len : T, alongX ? T : len, p.kind === 'wall' ? { wall: true } : { door: p.kind });
      const entry = { mesh, alongX, fixed, min: p.s, max: p.e, fullH, h: fullH, door: p.kind !== 'wall' };
      if (p.kind === 'front') frontDoor = entry;
      if (p.kind !== 'wall') doors[p.kind === 'front' ? 'front' : 'back'] = entry;
      walls.push(entry);
    }

    // Windows with curtains on the back walls (never cut away).
    for (const c of w.windows || []) {
      const g = new THREE.Group();
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.5), new THREE.MeshBasicMaterial({ color: 0x24406b }));
      g.add(pane);
      const fr = mat(0xf2ede4);
      [[0, 0.78, 1.46, 0.08], [0, -0.78, 1.46, 0.08], [0.68, 0, 0.08, 1.6], [-0.68, 0, 0.08, 1.6], [0, 0, 0.05, 1.5], [0, 0, 1.3, 0.05]].forEach(([x, y, sw, sh]) => {
        const b = new THREE.Mesh(box(sw, sh, 0.04), fr);
        b.position.set(x, y, 0.02);
        g.add(b);
      });
      [-0.85, 0.85].forEach(x => {
        const cu = new THREE.Mesh(box(0.35, 2, 0.06), mat(0x9e1f26));
        cu.position.set(x, -0.1, 0.06);
        g.add(cu);
      });
      if (alongX) { g.position.set(c, 1.6, fixed + T / 2 + 0.01); }
      else { g.position.set(fixed + T / 2 + 0.01, 1.6, c); g.rotation.y = Math.PI / 2; }
      root.add(g);
    }
  }

  // Wreath on the front door (outside).
  const wreath = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.1, 8, 20), mat(0x1f4a35));
  wreath.position.set(9.3, 1.6, 14.14);
  root.add(wreath);
  frontDoor.deco = wreath; // hidden when the door is cut away

  // ---------- Living room ----------
  const carpetMesh = new THREE.Mesh(new THREE.PlaneGeometry(4, 3), mat(0xffffff, { map: tex.carpet() }));
  carpetMesh.rotation.x = -Math.PI / 2;
  carpetMesh.position.set(4, 0.012, 8.3);
  carpetMesh.receiveShadow = true;
  root.add(carpetMesh);

  // Fireplace on the west wall.
  block(0.7, 1.3, 2.2, 0x8e3b2e, 0.45, 0, 9.5, { collide: true, m: brickMat });
  block(0.85, 0.12, 2.4, 0x3a2418, 0.5, 1.3, 9.5);
  block(0.5, 1.8, 1.6, 0x8e3b2e, 0.35, 1.42, 9.5, { m: brickMat });
  const fire = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.7), new THREE.MeshBasicMaterial({ color: 0xff8a2a }));
  fire.rotation.y = Math.PI / 2;
  fire.position.set(0.81, 0.45, 9.5);
  root.add(fire);
  const fireLight = new THREE.PointLight(0xff8a3a, 6, 9, 1.6);
  fireLight.position.set(1.4, 0.8, 9.5);
  root.add(fireLight);
  lights.push({ light: fireLight, base: 6, flicker: true });

  // Christmas tree in the corner.
  const tree = new THREE.Group();
  block(0.2, 0.4, 0.2, 0x4a3222, 0, 0, 0, { parent: tree });
  [[0.95, 1.1, 0.9], [0.75, 0.95, 1.55], [0.5, 0.8, 2.15]].forEach(([r, h, y]) => {
    const c = new THREE.Mesh(new THREE.ConeGeometry(r, h, 10), mat(0x1d5a3a));
    c.position.y = y;
    c.castShadow = true;
    tree.add(c);
  });
  const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.15), new THREE.MeshBasicMaterial({ color: 0xffd34d }));
  star.position.y = 2.65;
  tree.add(star);
  const bulbColors = [0xff4040, 0xffd34d, 0x4da6ff, 0x5cff8a, 0xff7ae0];
  for (let i = 0; i < 34; i++) {
    const y = 0.5 + (i / 34) * 1.9;
    const r = 0.95 * (1 - (y - 0.4) / 2.4) + 0.05;
    const a = i * 2.4;
    const m = new THREE.MeshBasicMaterial({ color: bulbColors[i % 5] });
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 4), m);
    b.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
    tree.add(b);
    twinkles.push({ m, color: new THREE.Color(bulbColors[i % 5]), phase: i * 1.7 });
  }
  tree.position.set(1.3, 0, 12.7);
  root.add(tree);
  addCollider(1.3, 12.7, 1.6, 1.6);
  [[0.6, 13.4, 0xb3262c], [2.0, 13.2, 0x2f6fb3], [1.9, 12.0, 0xf2a93b]].forEach(([x, z, c]) => block(0.4, 0.3, 0.4, c, x, 0, z));
  const treeLight = new THREE.PointLight(0xffc27a, 3, 6, 1.5);
  treeLight.position.set(1.6, 1.6, 12.2);
  root.add(treeLight);
  lights.push({ light: treeLight, base: 3 });

  // Green sofa facing south, coffee table, two red armchairs.
  const sofa = mat(0x2d5a3e);
  block(3.0, 0.45, 0.95, 0, 4, 0, 6.0, { collide: true, m: sofa });
  block(3.0, 0.55, 0.25, 0, 4, 0.45, 5.62, { m: sofa });
  block(0.25, 0.3, 0.95, 0, 2.62, 0.45, 6.0, { m: sofa });
  block(0.25, 0.3, 0.95, 0, 5.38, 0.45, 6.0, { m: sofa });
  block(1.6, 0.06, 0.8, 0x4a2a18, 4, 0.4, 8.0, { collide: true });
  [[3.3, 7.7], [4.7, 7.7], [3.3, 8.3], [4.7, 8.3]].forEach(([x, z]) => block(0.07, 0.4, 0.07, 0x3a2418, x, 0, z));
  const armchair = (x, z, rot) => {
    const g = new THREE.Group();
    const m = mat(0x9e1f26);
    block(0.9, 0.45, 0.85, 0, 0, 0, 0, { parent: g, m });
    block(0.9, 0.55, 0.2, 0, 0, 0.45, -0.33, { parent: g, m });
    block(0.18, 0.28, 0.85, 0, -0.36, 0.45, 0, { parent: g, m });
    block(0.18, 0.28, 0.85, 0, 0.36, 0.45, 0, { parent: g, m });
    g.position.set(x, 0, z);
    g.rotation.y = rot;
    root.add(g);
    addCollider(x, z, 0.95, 0.95);
  };
  armchair(2.1, 7.9, Math.PI / 2);
  armchair(5.9, 12.7, Math.PI);
  // Floor lamp with warm shade.
  block(0.06, 1.5, 0.06, 0x2a2a2a, 6.5, 0, 5.6, { collide: true });
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.3, 0.35, 12, 1, true), new THREE.MeshBasicMaterial({ color: 0xffd9a0, side: THREE.DoubleSide }));
  shade.position.set(6.5, 1.6, 5.6);
  root.add(shade);

  // ---------- Den ----------
  block(0.5, 2.2, 3.0, 0x5a3420, 0.35, 0, 2.5, { collide: true });
  for (let i = 0; i < 4; i++) for (let j = 0; j < 6; j++) {
    block(0.32, 0.36, 0.08 + (j % 3) * 0.03, [0xb3262c, 0x2f6fb3, 0xf2a93b, 0x2d5a3e][(i + j) % 4], 0.5, 0.15 + i * 0.52, 1.35 + j * 0.45);
  }
  block(2.0, 0.08, 0.8, 0x5a3420, 3.5, 0.72, 0.8, { collide: true });
  [[2.6, 0.5], [4.4, 0.5], [2.6, 1.1], [4.4, 1.1]].forEach(([x, z]) => block(0.08, 0.72, 0.08, 0x3a2418, x, 0, z));
  block(0.5, 0.45, 0.5, 0x2a2a2a, 3.5, 0, 1.6, { collide: true });
  armchair(5.6, 3.6, -Math.PI / 2);

  // ---------- Hall ----------
  // Staircase going up towards the north (the famous one).
  const stairs = new THREE.Group();
  const steps = 12;
  for (let i = 0; i < steps; i++) {
    const depth = 0.47;
    const s = block(1.2, 0.27 * (i + 1), depth, 0x6b3a22, 0, 0, -i * depth, { parent: stairs });
    const runner = block(0.7, 0.02, depth, 0x9e1f26, 0, 0.27 * (i + 1), -i * depth, { parent: stairs });
    runner.castShadow = false;
    s.material.color.offsetHSL(0, 0, (i % 2) * 0.02);
  }
  // banister
  const ban = new THREE.Mesh(box(0.08, 0.08, steps * 0.47 + 0.3), mat(0x4a2214));
  ban.position.set(-0.62, 0.27 * steps / 2 + 0.95, -(steps - 1) * 0.47 / 2);
  ban.rotation.x = Math.atan2(0.27, 0.47);
  stairs.add(ban);
  for (let i = 0; i < steps; i += 2) block(0.05, 0.9, 0.05, 0xf2ede4, -0.62, 0.27 * (i + 1), -i * 0.47, { parent: stairs });
  stairs.position.set(11.2, 0, 12.4);
  root.add(stairs);
  addCollider(11.2, 12.4 - (steps - 1) * 0.47 / 2, 1.35, steps * 0.47 + 0.1);

  block(0.6, 0.8, 0.45, 0x5a3420, 7.45, 0, 13.0, { collide: true }); // side table
  block(0.22, 0.1, 0.16, 0x1a1a1a, 7.45, 0.8, 13.0); // phone
  block(0.06, 1.8, 0.06, 0x3a2418, 7.4, 0, 6.0, { collide: true }); // coat rack
  block(0.4, 0.5, 0.25, 0x8a6a3a, 7.45, 1.15, 6.0);

  // ---------- Dining room ----------
  block(3.6, 0.08, 1.6, 0x5a2e1c, 16, 0.72, 10, { collide: true });
  [[14.4, 9.4], [17.6, 9.4], [14.4, 10.6], [17.6, 10.6]].forEach(([x, z]) => block(0.1, 0.72, 0.1, 0x3a2418, x, 0, z));
  [[14.8, 8.8], [16, 8.8], [17.2, 8.8], [14.8, 11.2], [16, 11.2], [17.2, 11.2]].forEach(([x, z]) => {
    block(0.45, 0.45, 0.45, 0x6b3a22, x, 0, z, { collide: true });
    block(0.45, 0.6, 0.06, 0x6b3a22, x, 0.45, z + (z < 10 ? -0.2 : 0.2));
  });
  block(1.8, 2.0, 0.5, 0x4a2214, 14, 0, 5.4, { collide: true }); // china cabinet
  block(0.5, 0.95, 2.4, 0x5a3420, 19.6, 0, 10, { collide: true }); // buffet
  block(0.12, 0.3, 0.12, 0xb3262c, 16, 0.8, 10); // candle centerpiece

  // ---------- Kitchen ----------
  const counterTop = mat(0xd9d2c3);
  block(8.3, 0.9, 0.65, 0xefe9de, 11.35, 0, 0.45, { collide: true });
  block(8.3, 0.06, 0.7, 0, 11.35, 0.9, 0.45, { m: counterTop });
  block(0.9, 0.05, 0.6, 0x1a1a1a, 12, 0.96, 0.45); // stove top
  block(0.95, 2.0, 0.8, 0xe8e8e8, 18.8, 0, 0.55, { collide: true }); // fridge
  block(2.6, 0.9, 1.1, 0xefe9de, 11.5, 0, 2.8, { collide: true }); // island
  block(2.7, 0.06, 1.2, 0, 11.5, 0.9, 2.8, { m: counterTop });
  [[0.12, 0.3, 0xb3262c, 11, 2.7], [0.18, 0.25, 0xf2a93b, 12.2, 2.9]].forEach(([w, h, c, x, z]) => block(w, h, w, c, x, 0.96, z));

  // ---------- Room lights ----------
  [[3.5, 2.6, 2.5, 0xffd9a0, 2.5], [9.5, 2.8, 9.5, 0xffd9a0, 3], [16, 2.6, 10, 0xffc98a, 3.5], [13.5, 2.8, 2.5, 0xfff0d8, 4]].forEach(([x, y, z, c, i]) => {
    const l = new THREE.PointLight(c, i, 9, 1.4);
    l.position.set(x, y, z);
    root.add(l);
    lights.push({ light: l, base: i });
  });

  return { colliders, walls, lights, twinkles, doors };
}

export function roomAt(x, z) {
  return ROOMS.find(r => x >= r.x0 && x < r.x1 && z >= r.z0 && z < r.z1) || null;
}
