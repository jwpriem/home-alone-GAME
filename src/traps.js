// Traps from the film: what they are, how they look, and where they may go.
import * as THREE from 'three';
import { LEVEL } from './level.js?v=20261223134635';
import { roomAt, S, FLOOR_Y, STAIRS, onStairs, floorY, wayTo } from './house.js?v=20261223134635';
// what to tell the player: a key on a keyboard, a button on a tablet
const PRESS = () => (document.body.classList.contains('touch') ? 'Tik op Zet val' : 'Druk op E');

// Places in the house where the special traps belong.
export const SPOTS = [
  { id: 'front', name: 'de voordeur', label: 'Voordeur', fits: 'ijs of brander', x: 9.3 * S, z: 14 * S - 0.65, floor: 0 },
  { id: 'back', name: 'de achterdeur', label: 'Achterdeur', fits: 'ijs of brander', x: 16.6 * S, z: 0.65, floor: 0 },
  { id: 'stairs', name: 'boven aan de trap', label: 'Boven aan de trap', fits: 'verfblikken', x: 11.2 * S, z: 6.55 * S, floor: 1 },
];
if (LEVEL === 2) {
  // level 2: they come in through the cellar door, so no front door spot
  SPOTS.splice(0, 1);
  SPOTS.push({ id: 'cellar', name: 'de kelderdeur', label: 'Kelderdeur', fits: 'ijs of brander', x: 19.35 * S, z: 7.2 * S, floor: 3 });
}
if (LEVEL === 3) {
  // level 3: out in the street, at the neighbours' front door and their garage
  SPOTS.length = 0;
  SPOTS.push(
    { id: 'nfront', name: 'de voordeur van de buren', label: 'Voordeur buren', fits: 'ijs', x: 10 * S, z: 32.9 * S, floor: 0 },
    { id: 'garage', name: 'de garage van de buren', label: 'Garage', fits: 'ijs', x: 17.75 * S, z: 33.2 * S, floor: 0 },
  );
}
if (LEVEL === 4) {
  // level 4: just inside the revolving door, the kitchen doorway and the top of the grand staircase
  SPOTS.splice(0, 2,
    { id: 'revolve', name: 'de draaideur', label: 'Draaideur', fits: 'zeepsop', x: 9.3 * S, z: 12.3 * S, floor: 0 },
    { id: 'kitchen', name: 'de keukendeur', label: 'Keukendeur', fits: 'zeepsop', x: 14.2 * S, z: 6.1 * S, floor: 0 },
  );
}
if (LEVEL === 5) SPOTS.length = 0; // level 5: out in the city, every trap goes anywhere
for (const s of SPOTS) s.y = floorY(s.floor);

export const TRAPS = [
  { id: 'cars', name: 'Speelgoedautootjes', count: 4, tip: 'Overal op de vloer. Goed in de hal of bij een deur.' },
  { id: 'balls', name: 'Kerstballen', count: 3, tip: 'Overal op de vloer. Au, voor blote voeten!' },
  { id: 'ice', name: 'IJs', count: 2, tip: 'Alleen bij de voordeur of achterdeur.', spots: ['front', 'back'] },
  { id: 'torch', name: 'Brander op de deurklink', count: 1, tip: 'Alleen bij de voordeur of achterdeur.', spots: ['front', 'back'] },
  { id: 'paint', name: 'Verfblikken', count: 1, tip: 'Alleen boven aan de trap, op de eerste verdieping.', spots: ['stairs'] },
];
if (LEVEL === 2) {
  for (const t of TRAPS) if (t.spots?.includes('front')) { t.spots = ['back', 'cellar']; t.tip = 'Alleen bij de kelderdeur of de achterdeur.'; }
  TRAPS.push({ id: 'slide', name: 'IJsbaan', count: 2, tip: 'Alleen in de achtertuin. Leg hem op een blauwe plek vlak voor de sneeuwkuil: wie erop stapt, glijdt de kuil in.', area: 'garden' });
}

if (LEVEL === 3) {
  TRAPS.splice(0, TRAPS.length,
    { id: 'cars', name: 'Speelgoedautootjes', count: 4, tip: 'Overal op straat of de stoep. Goed op hun pad naar het buurhuis.' },
    { id: 'balls', name: 'Kerstballen', count: 3, tip: 'Overal op straat. Au!' },
    { id: 'lights', name: 'Kerstlampjes', count: 3, tip: 'Een struikeldraad van kerstlampjes. Overal op straat of de stoep.' },
    { id: 'sled', name: 'Slee', count: 2, tip: 'Wie op de slee stapt, glijdt een eind door. Overal op straat.' },
    { id: 'ice', name: 'IJs', count: 2, tip: 'Alleen voor de voordeur of de garage van de buren.', spots: ['nfront', 'garage'] },
  );
}

if (LEVEL === 4) {
  TRAPS.splice(0, TRAPS.length,
    { id: 'cars', name: 'Speelgoedautootjes', count: 4, tip: 'Overal op de vloer. Goed in de lobby of op de gang.' },
    { id: 'balls', name: 'Kerstballen', count: 3, tip: 'Overal op de vloer. Au!' },
    { id: 'cart', name: 'Bagagekar', count: 2, tip: 'Wie tegen de bagagekar loopt, rolt er een flink eind op weg. Overal op de vloer.' },
    { id: 'soap', name: 'Zeepsop', count: 2, tip: 'Alleen bij de draaideur of bij de keukendeur.', spots: ['revolve', 'kitchen'] },
    { id: 'paint', name: 'Verfblikken', count: 1, tip: 'Alleen boven aan de grote trap, op de eerste verdieping.', spots: ['stairs'] },
  );
}

if (LEVEL === 5) {
  TRAPS.splice(0, TRAPS.length,
    { id: 'cars', name: 'Speelgoedautootjes', count: 3, tip: 'Overal op straat. Leg ze voor de draaideur, daar komen ze zo uit!' },
    { id: 'balls', name: 'Kerstballen', count: 3, tip: 'Overal op straat. Au!' },
    { id: 'lights', name: 'Kerstlampjes', count: 2, tip: 'Een struikeldraad van kerstlampjes. Overal op straat of de stoep.' },
    { id: 'sled', name: 'Slee', count: 2, tip: 'Wie op de slee stapt, glijdt een eind door. Overal op straat.' },
  );
}

// Small inline SVG icons for the trap bar.
export const ICONS = {
  tip: '<svg viewBox="0 0 40 40"><path d="M6 34 L30 20 L26 12 L4 26z" fill="#1d4a32"/><rect x="26" y="14" width="10" height="6" rx="2" fill="#8e1f26" transform="rotate(-30 31 17)"/><path d="M4 36 H36" stroke="#f1f5fb" stroke-width="3"/></svg>',
  rink: '<svg viewBox="0 0 40 40"><ellipse cx="20" cy="25" rx="17" ry="9" fill="#bfe6ff"/><path d="M9 24 q5 -4 10 0 t10 0" stroke="#fff" stroke-width="2" fill="none"/></svg>',
  cars: '<svg viewBox="0 0 40 40"><rect x="5" y="17" width="30" height="11" rx="3" fill="#d23b3b"/><rect x="11" y="11" width="16" height="8" rx="2" fill="#f2a93b"/><circle cx="12" cy="29" r="4" fill="#1b1b1b"/><circle cx="28" cy="29" r="4" fill="#1b1b1b"/></svg>',
  balls: '<svg viewBox="0 0 40 40"><rect x="17" y="5" width="6" height="5" fill="#d9b25a"/><circle cx="20" cy="23" r="13" fill="#2f8fd8"/><circle cx="15" cy="18" r="4" fill="#bfe3ff"/></svg>',
  ice: '<svg viewBox="0 0 40 40"><ellipse cx="20" cy="24" rx="16" ry="9" fill="#bfe6ff"/><path d="M10 22l8-3M22 27l7-4" stroke="#fff" stroke-width="2"/></svg>',
  torch: '<svg viewBox="0 0 40 40"><rect x="7" y="16" width="10" height="18" rx="3" fill="#2f6fb3"/><rect x="15" y="19" width="10" height="4" fill="#888"/><path d="M25 21c6-6 10 0 12 0c-2 3-6 6-12 0z" fill="#ff8a2a"/></svg>',
  slide: '<svg viewBox="0 0 40 40"><path d="M4 30 Q20 18 36 10" stroke="#bfe6ff" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M8 28 Q20 20 32 13" stroke="#fff" stroke-width="2" fill="none"/></svg>',
  lights: '<svg viewBox="0 0 40 40"><path d="M3 14 Q20 28 37 14" fill="none" stroke="#2c5a3c" stroke-width="2"/><circle cx="9" cy="20" r="3.5" fill="#ff4040"/><circle cx="16" cy="23" r="3.5" fill="#40d870"/><circle cx="24" cy="23" r="3.5" fill="#4da6ff"/><circle cx="31" cy="20" r="3.5" fill="#ffd34d"/></svg>',
  sled: '<svg viewBox="0 0 40 40"><rect x="7" y="15" width="24" height="6" rx="2" fill="#c0262d"/><path d="M5 27 H31 Q37 27 36 21" fill="none" stroke="#c9ccd2" stroke-width="2.5"/><path d="M12 21 V27 M26 21 V27" stroke="#c9ccd2" stroke-width="2"/></svg>',
  garage: '<svg viewBox="0 0 40 40"><path d="M4 18 L20 7 L36 18 V34 H4z" fill="#d8cdb8"/><rect x="9" y="19" width="22" height="15" fill="#8a8782"/><path d="M9 23 H31 M9 27 H31 M9 31 H31" stroke="#6a6762" stroke-width="1.5"/></svg>',
  shovel: '<svg viewBox="0 0 40 40"><path d="M10 30 L28 8" stroke="#6b4a2e" stroke-width="3"/><path d="M6 28 L14 36 L20 30 L12 22z" fill="#9aa3ad"/></svg>',
  plow: '<svg viewBox="0 0 40 40"><rect x="12" y="12" width="20" height="14" rx="2" fill="#f28c1b"/><rect x="4" y="20" width="8" height="10" fill="#c9ccd2"/><circle cx="17" cy="29" r="4" fill="#1b1b1b"/><circle cx="28" cy="29" r="4" fill="#1b1b1b"/><rect x="20" y="8" width="5" height="4" fill="#ffd34d"/></svg>',
  cart: '<svg viewBox="0 0 40 40"><path d="M8 30 V10 Q20 2 32 10 V30" fill="none" stroke="#d9a750" stroke-width="2.5"/><rect x="6" y="28" width="28" height="3" fill="#d9a750"/><rect x="11" y="18" width="16" height="10" rx="2" fill="#8e1f26"/><rect x="14" y="11" width="11" height="7" rx="2" fill="#2f4f8a"/><circle cx="10" cy="34" r="3" fill="#1b1b1b"/><circle cx="30" cy="34" r="3" fill="#1b1b1b"/></svg>',
  soap: '<svg viewBox="0 0 40 40"><ellipse cx="20" cy="28" rx="16" ry="7" fill="#cfe8ff"/><circle cx="13" cy="20" r="5" fill="none" stroke="#9fd0ff" stroke-width="2"/><circle cx="24" cy="15" r="4" fill="none" stroke="#9fd0ff" stroke-width="2"/><circle cx="29" cy="23" r="3" fill="none" stroke="#9fd0ff" stroke-width="2"/></svg>',
  spin: '<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="14" fill="#b8d0e8" opacity="0.5" stroke="#d9a750" stroke-width="2"/><path d="M20 6 V34 M6 20 H34" stroke="#d9a750" stroke-width="2.5"/><path d="M30 8 A16 16 0 0 1 36 18" fill="none" stroke="#1f4a3a" stroke-width="3"/></svg>',
  snow: '<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="12" fill="#eef4ff" stroke="#9fb8d8" stroke-width="2"/></svg>',
  blind: '<svg viewBox="0 0 40 40"><rect x="5" y="16" width="16" height="9" rx="2" fill="#3a3f47"/><path d="M21 14l6-4v20l-6-4z" fill="#5a606a"/><path d="M27 12l10-6v28l-10-6z" fill="#ffe27a" opacity="0.8"/></svg>',
  paint: '<svg viewBox="0 0 40 40"><path d="M14 2v12M28 2v16" stroke="#e8e0cc" stroke-width="2"/><rect x="8" y="14" width="12" height="13" rx="2" fill="#f6efe2"/><rect x="22" y="18" width="12" height="13" rx="2" fill="#2f6fb3"/></svg>',
};

const RNG = (seed) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

function buildMesh(type, x, z, seed) {
  const g = new THREE.Group();
  const r = RNG(seed);
  const std = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.5, ...o });
  if (type === 'cars') {
    const colors = [0xd23b3b, 0xf2a93b, 0x2f6fb3, 0x3aa15a, 0xeeeeee];
    for (let i = 0; i < 7; i++) {
      const car = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.05, 0.2), std(colors[i % 5], { metalness: 0.4 }));
      body.position.y = 0.04;
      const top = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.04, 0.09), std(0x222a33));
      top.position.y = 0.08;
      car.add(body, top);
      const a = r() * 6.28, d = 0.1 + r() * 0.42;
      car.position.set(Math.cos(a) * d, 0, Math.sin(a) * d);
      car.rotation.y = r() * 6.28;
      g.add(car);
    }
  } else if (type === 'balls') {
    const colors = [0xd23b3b, 0x2f8fd8, 0xd9b25a, 0x3aa15a];
    for (let i = 0; i < 8; i++) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), std(colors[i % 4], { metalness: 0.8, roughness: 0.15 }));
      const a = r() * 6.28, d = 0.08 + r() * 0.4;
      b.position.set(Math.cos(a) * d, 0.06, Math.sin(a) * d);
      g.add(b);
    }
  } else if (type === 'ice') {
    const ice = new THREE.Mesh(new THREE.CircleGeometry(0.6, 24), std(0xbfe6ff, { transparent: true, opacity: 0.7, roughness: 0.05, metalness: 0.3 }));
    ice.rotation.x = -Math.PI / 2;
    ice.position.y = 0.02;
    ice.scale.set(1, 0.75, 1);
    g.add(ice);
  } else if (type === 'torch') {
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.32, 12), std(0x2f6fb3, { metalness: 0.5 }));
    tank.position.set(0.35, 0.16, 0);
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.3, 10), new THREE.MeshBasicMaterial({ color: 0xff8a2a }));
    flame.position.set(0, 1.0, 0.1);
    flame.rotation.x = Math.PI / 2;
    g.add(tank, flame);
    g.userData.flame = flame;
    const glow = new THREE.PointLight(0xff7a2a, 2, 2.5, 2);
    glow.position.set(0, 1.0, 0.2);
    g.add(glow);
    g.userData.glow = glow;
  } else if (type === 'slide') {
    const ice = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 2.2), std(0xcfefff, { transparent: true, opacity: 0.8, roughness: 0.03, metalness: 0.3 }));
    ice.rotation.x = -Math.PI / 2;
    ice.position.y = 0.03;
    g.add(ice);
  } else if (type === 'lights') {
    // a string of Christmas lights stretched low across the way
    const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.6, 5), std(0x2c5a3c));
    wire.rotation.z = Math.PI / 2; wire.position.y = 0.22;
    g.add(wire);
    for (const sx of [-0.8, 0.8]) { const peg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.3, 6), std(0x6b4a2e)); peg.position.set(sx, 0.15, 0); g.add(peg); }
    for (let i = 0; i < 9; i++) {
      const c = [0xff4040, 0x40d870, 0x4da6ff, 0xffd34d][i % 4];
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 2 }));
      bulb.position.set(-0.7 + i * 0.175, 0.19, 0);
      g.add(bulb);
    }
    g.rotation.y = r() * 3;
  } else if (type === 'cart') {
    // a brass hotel luggage cart, loaded with suitcases
    const gold = std(0xd9a750, { metalness: 0.9, roughness: 0.3 });
    const deck = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.05, 0.55), gold); deck.position.y = 0.2; g.add(deck);
    for (const sx of [-0.45, 0.45]) for (const sz of [-0.22, 0.22]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.4, 6), gold); p.position.set(sx, 0.9, sz); g.add(p);
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.04, 10), std(0x1b1b1b)); w.rotation.z = Math.PI / 2; w.position.set(sx, 0.07, sz); g.add(w);
    }
    const top = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.04, 0.04), gold); top.position.y = 1.6; g.add(top);
    [[0x8e1f26, -0.15, 0.42, 0.66], [0x2f4f8a, 0.2, 0.34, 0.55]].forEach(([c, x, h, w]) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.4), std(c)); b.position.set(x, 0.22 + h / 2, 0); g.add(b); });
    g.rotation.y = r() * 3;
  } else if (type === 'soap') {
    const puddle = new THREE.Mesh(new THREE.CircleGeometry(0.62, 24), std(0xdff0ff, { transparent: true, opacity: 0.75, roughness: 0.05, metalness: 0.2 }));
    puddle.rotation.x = -Math.PI / 2; puddle.position.y = 0.02; puddle.scale.set(1, 0.8, 1);
    g.add(puddle);
    for (let i = 0; i < 9; i++) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.04 + r() * 0.05, 10, 8), std(0xffffff, { transparent: true, opacity: 0.6, roughness: 0.05 }));
      const a = r() * 6.28, d = r() * 0.45;
      b.position.set(Math.cos(a) * d, 0.05, Math.sin(a) * d);
      g.add(b);
    }
    const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.12, 0.3, 12), std(0x2f6fb3)); bucket.position.set(0.7, 0.15, 0.3); g.add(bucket);
  } else if (type === 'sled') {
    const wood = std(0xc0262d, { roughness: 0.4 });
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.06, 1.1), wood);
    seat.position.y = 0.2;
    g.add(seat);
    for (const sx of [-0.22, 0.22]) {
      const run = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 1.3), std(0xc9ccd2, { metalness: 0.8, roughness: 0.2 }));
      run.position.set(sx, 0.03, 0.05);
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.17, 0.04), std(0xc9ccd2, { metalness: 0.8 }));
      post.position.set(sx, 0.1, 0);
      g.add(run, post);
    }
    g.rotation.y = r() * 6.28;
  } else if (type === 'paint') {
    [[-0.25, 0xf6efe2, 1.5], [0.25, 0x2f6fb3, 1.9]].forEach(([dx, c, y]) => {
      const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 3.2 - y, 6), std(0xe8e0cc));
      rope.position.set(dx, y + (3.2 - y) / 2, 0);
      const can = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.26, 14), std(c, { metalness: 0.3 }));
      can.position.set(dx, y - 0.13, 0);
      can.castShadow = true;
      g.add(rope, can);
    });
  }
  // the back-door spot faces the other way
  if ((type === 'torch') && z < 7) g.rotation.y = Math.PI;
  g.position.set(x, 0, z);
  return g;
}

export function createTrapManager(scene, colliders) {
  const placed = [];
  const stock = Object.fromEntries(TRAPS.map(t => [t.id, t.count]));
  let seed = 11;

  // Ghost ring that shows where the trap would go.
  const ghost = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.55, 32), new THREE.MeshBasicMaterial({ color: 0x5cff8a, transparent: true, opacity: 0.8, depthWrite: false }));
  ghost.rotation.x = -Math.PI / 2;
  ghost.position.y = 0.03;
  scene.add(ghost);

  // Glowing rings on the special spots.
  const spotRings = SPOTS.map(s => {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.62, 32), new THREE.MeshBasicMaterial({ color: 0xf2a93b, transparent: true, opacity: 0.7, depthWrite: false }));
    m.rotation.x = -Math.PI / 2;
    m.position.set(s.x, s.y + 0.03, s.z);
    scene.add(m);
    return { spot: s, mesh: m };
  });

  const nearCollider = (x, z, pad, f) => colliders.some(c => c.floor === f && x > c.minX - pad && x < c.maxX + pad && z > c.minZ - pad && z < c.maxZ + pad);
  const spotTaken = id => placed.some(p => p.spot === id);

  // Where would the selected trap go, and is that allowed?
  function target(typeId, kx, kz, facing, f = 0) {
    const def = TRAPS.find(t => t.id === typeId);
    if (stock[typeId] <= 0) return { ok: false, why: `Je hebt geen ${def.name.toLowerCase()} meer.` };
    if (onStairs(kx, kz, f)) return { ok: false, why: 'Niet op de trap zelf: zoek een plek op de vloer.', hidden: true };
    if (def.spots) {
      const near = SPOTS.filter(s => def.spots.includes(s.id)).map(s => ({ s, d: s.floor === f ? Math.hypot(s.x - kx, s.z - kz) : 99 })).sort((a, b) => a.d - b.d)[0];
      if (near.d > 1.4) return { ok: false, x: kx, z: kz, why: def.tip, hidden: true };
      if (spotTaken(near.s.id)) return { ok: false, x: near.s.x, z: near.s.z, why: `Bij ${near.s.name} staat al een val.` };
      return { ok: true, x: near.s.x, z: near.s.z, spot: near.s.id };
    }
    let x = kx + Math.sin(facing) * 0.85, z = kz + Math.cos(facing) * 0.85;
    // the slide snaps onto a blue spot when Kevin stands next to it
    const tip = typeId === 'slide' && f === 0 && slideTips.find(q => !tipTaken(q) && Math.hypot(q.x - kx, q.z - kz) < 1.3);
    if (tip) { x = tip.x; z = tip.z; }
    const room = roomAt(x, z, f);
    if (def.area && room?.id !== def.area) return { ok: false, x, z, why: def.tip };
    if (!room || onStairs(x, z, f) || nearCollider(x, z, 0.2, f)) return { ok: false, x, z, why: 'Hier past het niet.' };
    if (f === 1 && x > STAIRS.x0 - 0.3 && z > STAIRS.zTop - 0.2 && z < STAIRS.zBot + 0.8) return { ok: false, x, z, why: 'Hier past het niet.' }; // the stairwell
    if (placed.some(p => p.floor === f && Math.hypot(p.x - x, p.z - z) < 0.9)) return { ok: false, x, z, why: 'Daar ligt al een val.' };
    if (SPOTS.some(s => s.floor === f && Math.hypot(s.x - x, s.z - z) < 0.8)) return { ok: false, x, z, why: 'Bewaar deze plek voor een speciale val.' };
    return { ok: true, x, z };
  }

  function place(typeId, kx, kz, facing, f = 0) {
    const t = target(typeId, kx, kz, facing, f);
    if (!t.ok) return t;
    add({ type: typeId, x: t.x, z: t.z, spot: t.spot, floor: f });
    return t;
  }

  function add(p) {
    p.floor = p.floor || 0;
    p.y = floorY(p.floor);
    p.mesh = buildMesh(p.type, p.x, p.z, seed++);
    p.mesh.position.y = p.y;
    scene.add(p.mesh);
    placed.push(p);
    stock[p.type]--;
  }

  // Pick up the nearest trap within reach.
  function pickUp(kx, kz, f = 0) {
    let best = null, bd = 1.5;
    for (const p of placed) {
      if (p.floor !== f) continue;
      const d = Math.hypot(p.x - kx, p.z - kz);
      if (d < bd) { bd = d; best = p; }
    }
    if (!best) return null;
    scene.remove(best.mesh);
    placed.splice(placed.indexOf(best), 1);
    stock[best.type]++;
    return best;
  }

  // Arrow on the floor next to Kevin that points to the right spot.
  const arrowShape = new THREE.Shape();
  arrowShape.moveTo(0, 0.55); arrowShape.lineTo(0.32, 0.15); arrowShape.lineTo(0.12, 0.15); arrowShape.lineTo(0.12, -0.3);
  arrowShape.lineTo(-0.12, -0.3); arrowShape.lineTo(-0.12, 0.15); arrowShape.lineTo(-0.32, 0.15); arrowShape.closePath();
  const arrow = new THREE.Mesh(new THREE.ShapeGeometry(arrowShape), new THREE.MeshBasicMaterial({ color: 0xf2a93b, transparent: true, opacity: 0.95, depthWrite: false }));
  arrow.geometry.rotateX(-Math.PI / 2); // lies flat, points to -z
  arrow.geometry.rotateY(Math.PI); // now points to +z, matching facing = atan2(dx, dz)
  arrow.scale.setScalar(1.5);
  scene.add(arrow);

  // The ice slide: blue spots just in front of the snow pit (a burglar slides about 5 m on,
  // the way he was walking), each with chevrons on the snow that point at the pit.
  const PIT = { x: 9.2 * S, z: -10.2 * S };
  const slideTips = (LEVEL === 2 ? [[10.9, -7.7], [12.5, -10.2], [6.0, -10.4]] : []).map(([ux, uz]) => {
    const x = ux * S, z = uz * S, blue = 0x7fd4ff;
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.64, 32), new THREE.MeshBasicMaterial({ color: blue, transparent: true, opacity: 0.8, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, 0.04, z);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 4, 24, 1, true), new THREE.MeshBasicMaterial({ color: blue, transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false }));
    beam.position.set(x, 2, z);
    const ang = Math.atan2(PIT.x - x, PIT.z - z), dist = Math.hypot(PIT.x - x, PIT.z - z);
    const chevrons = new THREE.Group();
    for (let i = 1; i <= 3; i++) {
      const c = new THREE.Mesh(new THREE.ShapeGeometry(arrowShape), new THREE.MeshBasicMaterial({ color: blue, transparent: true, opacity: 0.7, depthWrite: false }));
      c.geometry.rotateX(-Math.PI / 2); c.geometry.rotateY(Math.PI);
      const d = 0.75 + (dist - 2.2) * i / 3.4;
      c.position.set(x + Math.sin(ang) * d, 0.035, z + Math.cos(ang) * d);
      c.rotation.y = ang;
      c.scale.setScalar(0.9);
      chevrons.add(c);
    }
    scene.add(ring, beam, chevrons);
    return { x, z, ring, beam, chevrons };
  });
  const tipTaken = tip => placed.some(p => p.type === 'slide' && Math.hypot(p.x - tip.x, p.z - tip.z) < 1.2);

  // Light beams above the spots where the selected trap may go.
  for (const r of spotRings) {
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 4, 24, 1, true), new THREE.MeshBasicMaterial({ color: 0xf2a93b, transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false }));
    beam.position.set(r.spot.x, r.spot.y + 2, r.spot.z);
    scene.add(beam);
    r.beam = beam;
  }

  // Updates the 3D hints and returns what the player should do now.
  // ky / kf: Kevin's height and floor; upVisible: is the first floor drawn?
  // shown(floor, x, z): is that floor drawn right now?
  function update(t, selected, kx, kz, facing, active, ky = 0, kf = 0, shown = () => true) {
    const def = TRAPS.find(d => d.id === selected);
    for (const p of placed) p.mesh.visible = shown(p.floor, p.x, p.z);
    const free = active && def?.spots ? spotRings.filter(r => def.spots.includes(r.spot.id) && !spotTaken(r.spot.id)) : [];
    for (const r of spotRings) {
      const relevant = free.includes(r);
      r.mesh.visible = active && r.spot.floor === kf;
      r.mesh.material.color.set(spotTaken(r.spot.id) ? 0x5cff8a : relevant ? 0xf2a93b : 0xf6efe2);
      r.mesh.material.opacity = relevant ? 0.55 + 0.4 * Math.sin(t * 5) : 0.3;
      r.beam.visible = relevant && r.spot.floor === kf;
      r.beam.material.opacity = 0.12 + 0.08 * Math.sin(t * 5);
    }
    const g = active ? target(selected, kx, kz, facing, kf) : { hidden: true };
    ghost.visible = !g.hidden && g.x !== undefined;
    if (ghost.visible) {
      ghost.position.set(g.x, (g.spot ? floorY(kf) : ky) + 0.03, g.z);
      ghost.material.color.set(g.ok ? 0x5cff8a : 0xff5050);
    }
    // Point the arrow at the nearest free spot when Kevin is not there yet.
    // (a spot on the other floor counts as far away: the arrow then points to the stairs)
    // the ice slide shows its blue spots and steers Kevin to the nearest free one
    const slideOn = active && selected === 'slide';
    const freeTips = slideOn ? slideTips.filter(q => !tipTaken(q)) : [];
    for (const q of slideTips) {
      const on = slideOn && kf === 0, free_ = freeTips.includes(q);
      q.ring.visible = on; q.chevrons.visible = on && free_; q.beam.visible = on && free_;
      q.ring.material.color.set(free_ ? 0x7fd4ff : 0x5cff8a);
      q.ring.material.opacity = free_ ? 0.6 + 0.35 * Math.sin(t * 5) : 0.5;
      q.beam.material.opacity = 0.12 + 0.08 * Math.sin(t * 5);
      q.chevrons.children.forEach((c, i) => (c.material.opacity = 0.35 + 0.45 * Math.max(0, Math.sin(t * 5 - i * 1.2))));
    }
    const tipTargets = freeTips.map(q => ({ r: { spot: { x: q.x, z: q.z, floor: 0, name: 'een blauwe plek' } }, d: kf === 0 ? Math.hypot(q.x - kx, q.z - kz) : 50 }));
    const near = (slideOn ? tipTargets : free.map(r => ({ r, d: r.spot.floor === kf ? Math.hypot(r.spot.x - kx, r.spot.z - kz) : 50 }))).sort((a, b) => a.d - b.d)[0];
    const otherFloor = !!near && near.r.spot.floor !== kf;
    arrow.visible = !!near && near.d > 1.4 && !onStairs(kx, kz, kf);
    if (arrow.visible) {
      // inside the house the slide's arrow first leads to the back door
      const viaDoor = slideOn && !otherFloor && roomAt(kx, kz, 0)?.id !== 'garden';
      const way = otherFloor ? wayTo(kf, near.r.spot.floor) : viaDoor ? { x: 16.6 * S, z: -1.2 } : near.r.spot;
      const tx = way.x, tz = way.z;
      const ang = Math.atan2(tx - kx, tz - kz);
      arrow.position.set(kx + Math.sin(ang) * 1.1, ky + 0.04 + Math.abs(Math.sin(t * 4)) * 0.03, kz + Math.cos(ang) * 1.1);
      arrow.rotation.y = ang;
    }
    for (const p of placed) {
      if (p.mesh.userData.flame) {
        const f = 0.8 + 0.3 * Math.sin(t * 30 + p.x);
        p.mesh.userData.flame.scale.set(f, f, f);
        p.mesh.userData.glow.intensity = 1.5 + Math.sin(t * 23) * 0.5;
      }
    }

    // Step-by-step instruction for the panel.
    if (!active || !def) return { text: '', ok: false };
    if (stock[selected] <= 0) return { text: `Deze val is op. Kies een andere val met 1 t/m ${TRAPS.length}.`, ok: false };
    if (def.spots) {
      if (!free.length) return { text: 'Alle plekken voor deze val zijn al bezet. Kies een andere val.', ok: false };
      const names = free.map(r => r.spot.name).join(' of ');
      if (otherFloor) return { text: `Loop naar ${names}: ga de trap ${floorY(near.r.spot.floor) > floorY(kf) ? 'op' : 'af'}. Volg de gele pijl.`, ok: false };
      if (near.d > 1.4) return { text: `Loop naar ${names}. Volg de gele pijl naar de lichtbundel.`, ok: false };
      return g.ok ? { text: `Je staat bij ${near.r.spot.name}. ${PRESS()} om de val te zetten!`, ok: true } : { text: g.why, ok: false };
    }
    if (slideOn) {
      const inGarden = kf === 0 && roomAt(kx, kz, 0)?.id === 'garden';
      if (!inGarden) return { text: `De ijsbaan moet in de achtertuin. ${kf === 0 ? 'Loop door de achterdeur naar buiten' : `Ga eerst de trap ${kf === 3 ? 'op' : 'af'}`} en volg de gele pijl naar de blauwe lichtbundels bij de sneeuwkuil.`, ok: false };
      if (g.ok && near && near.d < 1.3) return { text: `Perfecte plek! Wie hier loopt, glijdt de kuil in (volg de blauwe pijlen). ${PRESS()} om de ijsbaan te leggen.`, ok: true };
      if (g.ok) return { text: `Hier mag het ook, maar het best leg je hem op een blauwe plek vlak voor de kuil. ${PRESS()} om hem hier te leggen.`, ok: true };
      if (near) return { text: 'Volg de gele pijl naar een blauwe plek vlak voor de sneeuwkuil.', ok: false };
    }
    if (g.ok) return { text: `De ring voor ${LEVEL >= 4 ? 'je voeten' : 'Kevin'} is groen: ${PRESS()[0].toLowerCase() + PRESS().slice(1)} om de val hier neer te leggen.`, ok: true };
    return { text: `De ring is rood: ${g.why.toLowerCase()} Loop naar een open stuk vloer.`, ok: false };
  }

  // A trap that went off disappears.
  function consume(p) {
    scene.remove(p.mesh);
    placed.splice(placed.indexOf(p), 1);
  }

  const save = () => placed.map(({ type, x, z, spot, floor }) => ({ type, x, z, spot, floor }));
  const load = list => (list || []).forEach(p => {
    if (!TRAPS.some(t => t.id === p.type) || stock[p.type] <= 0) return;
    const spot = p.spot && SPOTS.find(sp => sp.id === p.spot); // spots may have moved since it was saved
    add(spot ? { ...p, x: spot.x, z: spot.z, floor: spot.floor } : { ...p });
  });

  return { placed, stock, place, pickUp, update, target, save, load, spotTaken, consume };
}
