// Traps from the film: what they are, how they look, and where they may go.
import * as THREE from 'three';
import { LEVEL } from './level.js?v=20261220161651';
import { roomAt, S, FLOOR_Y, STAIRS, onStairs, floorY, wayTo } from './house.js?v=20261220161651';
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

// Small inline SVG icons for the trap bar.
export const ICONS = {
  cars: '<svg viewBox="0 0 40 40"><rect x="5" y="17" width="30" height="11" rx="3" fill="#d23b3b"/><rect x="11" y="11" width="16" height="8" rx="2" fill="#f2a93b"/><circle cx="12" cy="29" r="4" fill="#1b1b1b"/><circle cx="28" cy="29" r="4" fill="#1b1b1b"/></svg>',
  balls: '<svg viewBox="0 0 40 40"><rect x="17" y="5" width="6" height="5" fill="#d9b25a"/><circle cx="20" cy="23" r="13" fill="#2f8fd8"/><circle cx="15" cy="18" r="4" fill="#bfe3ff"/></svg>',
  ice: '<svg viewBox="0 0 40 40"><ellipse cx="20" cy="24" rx="16" ry="9" fill="#bfe6ff"/><path d="M10 22l8-3M22 27l7-4" stroke="#fff" stroke-width="2"/></svg>',
  torch: '<svg viewBox="0 0 40 40"><rect x="7" y="16" width="10" height="18" rx="3" fill="#2f6fb3"/><rect x="15" y="19" width="10" height="4" fill="#888"/><path d="M25 21c6-6 10 0 12 0c-2 3-6 6-12 0z" fill="#ff8a2a"/></svg>',
  slide: '<svg viewBox="0 0 40 40"><path d="M4 30 Q20 18 36 10" stroke="#bfe6ff" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M8 28 Q20 20 32 13" stroke="#fff" stroke-width="2" fill="none"/></svg>',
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
    if (g.ok) return { text: `De ring voor Kevin is groen: ${PRESS()[0].toLowerCase() + PRESS().slice(1)} om de val hier neer te leggen.`, ok: true };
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
