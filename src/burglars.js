// Harry and Marv: the two burglars. They break in, search the house, chase Kevin
// when they see or hear him, and fall for his traps.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { LEVEL } from './level.js?v=20261223134635';
import { S, levelAt, onMainStairs, floorY } from './house.js?v=20261223134635';

const VIEW_RANGE = 8;
const VIEW_HALF = 0.75; // radians either side

const STUN = {
  cars: { time: 3, anim: 'fall', say: ['Whoaaa!', 'Autootjes?!'] },
  balls: { time: 3, anim: 'hop', say: ['AUW! Mijn voeten!', 'Au au au!'] },
  ice: { time: 3.5, anim: 'fall', say: ['Iiiiijs!', 'Glad!'] },
  torch: { time: 4.5, anim: 'burn', say: ['HEET HEET HEET!', 'Mijn hoofd!'] },
  paint: { time: 4.5, anim: 'fall', say: ['BONK!', 'Verfblik?!'] },
  slide: { time: 3, anim: 'fall', say: ['Wieeee!', 'Ik glij weg!'] },
  blind: { time: 3, anim: 'hop', say: ['Mijn ogen!', 'Ik zie niks!'] },
  lights: { time: 3, anim: 'fall', say: ['Struikel!', 'Kerstlampjes?!'] },
  sled: { time: 3, anim: 'fall', say: ['Wieee, een slee!', 'Ik kan niet remmen!'] },
  garage: { time: 5, anim: 'fall', say: ['BONK! De garagedeur!', 'Mijn hoofd!'] },
  shovel: { time: 7, anim: 'fall', say: ['AU! Een schep!', 'Wie is die ouwe?!'] },
  plow: { time: 4, anim: 'fall', say: ['Een sneeuwschuiver!', 'Bah, sneeuw in mijn nek!'] },
  cart: { time: 3.5, anim: 'fall', say: ['Wieee, een bagagekar!', 'Remmen! REMMEN!'] },
  soap: { time: 3.5, anim: 'fall', say: ['Zeep?! Glibber!', 'Wie heeft hier gedweild?!'] },
  spin: { time: 4, anim: 'fall', say: ['Ik word duizelig...', 'Rondje, rondje, BOEM!'] },
  bauble: { time: 2, anim: 'fall', say: ['Au! Een kerstbal!', 'Hé! Niet gooien!', 'Rinkel... AU!'] },
  tip: { time: 3.8, anim: 'fall', say: ['BOEM! Wie zet dat hier neer?!', 'Au, mijn neus!', 'Pfff... onder de dennennaalden!'] },
  rink: { time: 2.6, anim: 'fall', say: ['Wieee, ijs!', 'Ik heb geen schaatsen aan!', 'Au, mijn stuit!'] },
  snow: { time: 2.2, anim: 'fall', say: ['Brrr!', 'Sneeuw?!', 'Hé, jij!', 'Koud koud koud!'] },
};

function buildModel(o) {
  const g = new THREE.Group();
  const m = (c, r = 0.8) => new THREE.MeshStandardMaterial({ color: c, roughness: r });
  const skin = m(0xe9b894, 0.7), coat = m(o.coat), pants = m(o.pants), boot = m(0x1d1612, 0.6), glove = m(0x2a2a2a);
  const part = (geo, mat, x, y, z, parent = g) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = false; // blob shadow instead: keeps the shadow maps static
    parent.add(mesh);
    return mesh;
  };
  const rbox = (w, h, d, r, mat, x, y, z, parent) => part(new RoundedBoxGeometry(w, h, d, 3, r), mat, x, y, z, parent);
  const limb = (x, y, r, len, mat, endMat, foot) => {
    const p = new THREE.Group();
    p.position.set(x, y, 0);
    g.add(p);
    part(new THREE.CapsuleGeometry(r, len, 4, 10), mat, 0, -len / 2 - r * 0.6, 0, p);
    if (foot) rbox(0.2, 0.11, 0.32, 0.05, endMat, 0, -len - r - 0.04, 0.05, p);
    else part(new THREE.SphereGeometry(r * 0.95, 10, 8), endMat, 0, -len - r * 1.3, 0.01, p);
    return p;
  };
  const legL = limb(-0.12, 0.64, 0.09, 0.42, pants, boot, true);
  const legR = limb(0.12, 0.64, 0.09, 0.42, pants, boot, true);
  rbox(0.56, 0.7, 0.34, 0.14, coat, 0, 0.98, 0); // coat
  // coat buttons and a chunky knitted scarf
  [0.85, 1.0, 1.15].forEach(y => part(new THREE.SphereGeometry(0.025, 8, 6), m(0x1a1a1a, 0.4), 0, y, 0.17));
  const scarf = part(new THREE.TorusGeometry(0.17, 0.06, 8, 18), m(o.scarf, 0.95), 0, 1.33, 0);
  scarf.rotation.x = Math.PI / 2; scarf.scale.set(1.15, 0.85, 1);
  rbox(0.1, 0.3, 0.05, 0.03, m(o.scarf, 0.95), 0.1, 1.12, 0.19);
  const armL = limb(-0.35, 1.26, 0.08, 0.42, coat, glove);
  const armR = limb(0.35, 1.26, 0.08, 0.42, coat, glove);
  const head = new THREE.Group();
  head.position.y = 1.58;
  g.add(head);
  part(new THREE.SphereGeometry(0.22, 20, 16), skin, 0, 0, 0, head);
  part(new THREE.SphereGeometry(0.06, 10, 8), skin, 0, -0.01, 0.21, head); // nose
  [-1, 1].forEach(s => {
    part(new THREE.SphereGeometry(0.028, 10, 8), m(0x111111, 0.4), s * 0.08, 0.05, 0.19, head);
    const brow = part(new THREE.CapsuleGeometry(0.014, 0.06, 2, 6), m(0x3a2416), s * 0.08, 0.11, 0.19, head);
    brow.rotation.z = Math.PI / 2 - s * 0.35; // grumpy eyebrows
    part(new THREE.SphereGeometry(0.05, 10, 8), skin, s * 0.215, 0, 0, head).scale.set(0.5, 1, 0.8);
  });
  // stubble
  part(new THREE.SphereGeometry(0.205, 16, 10, 0, Math.PI * 2, Math.PI * 0.6, Math.PI * 0.3), m(0x6b5040, 0.95), 0, 0.005, 0.02, head);
  if (o.cap) { // a flat tweed cap with a brim, and a big moustache
    part(new THREE.CylinderGeometry(0.23, 0.24, 0.1, 18), m(o.cap, 0.95), 0, 0.15, -0.01, head).scale.set(1, 1, 1.08);
    part(new THREE.BoxGeometry(0.3, 0.03, 0.16), m(o.cap, 0.95), 0, 0.11, 0.22, head);
    part(new THREE.CapsuleGeometry(0.03, 0.14, 2, 8), m(0x3a2416, 0.9), 0, -0.06, 0.2, head).rotation.z = Math.PI / 2;
  } else if (o.bald) { // bald, with little round sunglasses
    [-1, 1].forEach(s => part(new THREE.CylinderGeometry(0.045, 0.045, 0.02, 14), m(0x111111, 0.2), s * 0.08, 0.05, 0.215, head).rotation.x = Math.PI / 2);
    part(new THREE.BoxGeometry(0.08, 0.015, 0.015), m(0x111111, 0.2), 0, 0.06, 0.22, head);
  } else if (o.hat) {
    part(new THREE.CylinderGeometry(0.2, 0.23, 0.2, 18), m(o.hat, 0.95), 0, 0.15, -0.01, head);
    part(new THREE.TorusGeometry(0.22, 0.03, 6, 18), m(o.hat, 0.95), 0, 0.06, -0.01, head).rotation.x = Math.PI / 2;
    part(new THREE.SphereGeometry(0.07, 10, 8), m(o.hat, 0.95), 0, 0.29, -0.01, head);
  } else {
    const hair = part(new THREE.SphereGeometry(0.235, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), m(0x4a2c1a), 0, 0.03, -0.03, head);
    hair.rotation.x = -0.3;
    [[-0.1, 0.2, 0.05], [0.08, 0.22, 0.02], [0, 0.18, -0.12]].forEach(([x, y, z]) => part(new THREE.SphereGeometry(0.08, 10, 8), m(0x4a2c1a), x, y, z, head));
  }
  if (o.crowbar) {
    const bar = part(new THREE.CylinderGeometry(0.025, 0.025, 0.8, 6), m(0x3a3f47), 0, -0.6, 0.1, armR);
    bar.rotation.x = 0.3;
  }
  // flame for the blowtorch gag, hidden until needed
  const flame = part(new THREE.ConeGeometry(0.16, 0.45, 10), new THREE.MeshBasicMaterial({ color: 0xff7a1a }), 0, 0.38, 0, head);
  flame.visible = false;
  const blob = new THREE.Mesh(new THREE.CircleGeometry(0.4, 20), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.25 }));
  blob.rotation.x = -Math.PI / 2;
  blob.position.y = 0.02;
  g.add(blob);
  const body = new THREE.Group(); // wrapper so we can tip him over
  body.add(g);
  body.scale.setScalar(o.scale);
  if (o.shape) body.scale.set(o.scale * o.shape[0], o.scale * o.shape[1], o.scale * o.shape[0]); // tall and thin, or short and wide
  return { body, g, legL, legR, armL, armR, head, flame };
}

export function createBurglars(scene, nav, doors) {
  const defs = [
    { name: 'Harry', coat: 0x4a3626, pants: 0x2b2b33, scarf: 0x7a2a2a, hat: 0x1f1f22, scale: 1.0, door: 'front', out: { x: 9.3 * S, z: 17 * S }, in: { x: 9.3 * S, z: 14 * S - 1.4 }, delay: 4, chase: 3.0, lines: ['Daar is ie!', 'Hé, jochie!'] },
    { name: 'Marv', coat: 0x5a5236, pants: 0x3a3226, scarf: 0x2f4a3a, scale: 1.12, crowbar: true, door: 'back', out: { x: 16.6 * S, z: -3 * S }, in: { x: 16.6 * S, z: 1.4 }, delay: 10, chase: 3.1, lines: ['Ik zie je!', 'Kom hier, knul!'] },
  ];
  if (LEVEL === 2) {
    // level 2: they come in through the cellar door, one after the other
    Object.assign(defs[0], { door: 'cellar', out: { x: 21.4 * S, z: 7.2 * S }, in: { x: 18.6 * S, z: 7.2 * S }, floor: 3, delay: 3 });
    Object.assign(defs[1], { door: 'cellar', out: { x: 21.4 * S, z: 7.2 * S }, in: { x: 18.6 * S, z: 7.9 * S }, floor: 3, delay: 9 });
  }
  if (LEVEL === 3) {
    // level 3: they come down the street from the east and go for the neighbours' house
    Object.assign(defs[0], { door: null, out: { x: 34 * S, z: 27 * S }, in: { x: 29.5 * S, z: 27 * S }, delay: 2, goal: 'front' });
    Object.assign(defs[1], { door: null, out: { x: 34 * S, z: 28.6 * S }, in: { x: 29.5 * S, z: 28.6 * S }, delay: 7, goal: 'garage' });
  }
  if (LEVEL >= 4) {
    // level 4: back to the hotel, in through the revolving door, looking for the kid
    // two other crooks in this level: lanky Sjaak with a cap and Dirk, short, wide and bald
    Object.assign(defs[0], { name: 'Sjaak', coat: 0x4a3a5e, pants: 0x2b2b33, scarf: 0xe0a83a, hat: null, cap: 0x8a6a40, shape: [0.82, 1.12], crowbar: false, door: null, out: { x: 8.6 * S, z: 20 * S }, in: { x: 9.3 * S, z: 12.0 * S }, delay: 3, enterLine: 'Waar zit dat joch?', lines: ['Daar zit ie!', 'Hebbes, knul!'] });
    Object.assign(defs[1], { name: 'Dirk', coat: 0xd2691e, pants: 0x3a3a46, scarf: 0x2a4a6a, bald: true, shape: [1.22, 0.86], scale: 1.05, crowbar: true, door: null, out: { x: 10.0 * S, z: 21 * S }, in: { x: 9.6 * S, z: 12.2 * S }, delay: 9, enterLine: 'Hij is hier ergens, Sjaak!', lines: ['Daar! Pak hem!', 'Blijf staan, jij!'] });
  }
  if (LEVEL === 5) {
    // level 5: they burst out of the revolving door and run after him; lanky Sjaak is the fastest
    Object.assign(defs[0], { out: { x: 9.0 * S, z: 13.2 * S }, in: { x: 8.8 * S, z: 16.4 * S }, delay: 0.3, chase: 4.0, enterLine: 'Geef ons plan terug, jij!', lines: ['Hebbes... bijna!', 'Kom hier!'] });
    Object.assign(defs[1], { out: { x: 9.6 * S, z: 13.2 * S }, in: { x: 10.0 * S, z: 16.6 * S }, delay: 1.8, chase: 3.6, enterLine: 'Wacht op mij, Sjaak!', lines: ['Hijg... daar gaat ie!', 'Ik krijg je wel!'] });
  }
  const list = defs.map(d => {
    const model = buildModel(d);
    scene.add(model.body);
    model.body.visible = false;
    return { ...d, ...model, x: d.out.x, z: d.out.z, facing: 0, state: 'waiting', wait: d.delay, path: [], replan: 0, phase: 0, bubble: '', bubbleT: 0, stunT: 0, stunKind: null, lastSeen: null, memory: 0, hits: 0, sus: 0, focus: null, floor: d.floor || 0, floor0: d.floor || 0, y: floorY(d.floor || 0), view: VIEW_RANGE, slide: null };
  });

  const say = (b, text, t = 2) => { b.bubble = text; b.bubbleT = t; };
  const pick = a => a[Math.floor(Math.random() * a.length)];

  function moveTowards(b, tx, tz, speed, dt) {
    const dx = tx - b.x, dz = tz - b.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.05) return true;
    const step = Math.min(d, speed * dt);
    b.x += dx / d * step;
    b.z += dz / d * step;
    const l = levelAt(b.x, b.z, b.floor); // up and down the stairs
    b.y = l.y; b.floor = l.floor;
    let diff = Math.atan2(dx, dz) - b.facing;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    b.facing += diff * Math.min(1, dt * 10);
    b.phase += dt * speed * 3.2;
    return step >= d - 0.001;
  }

  function followPath(b, speed, dt) {
    if (!b.path.length) return true;
    const p = b.path[0];
    if (moveTowards(b, p.x, p.z, speed, dt)) b.path.shift();
    return !b.path.length;
  }

  // Something that moves and blocks the view (the snowplow in level 3): { x0, x1, z0, z1 }
  let blocker = null;
  function segHitsRect(x0, z0, x1, z1, r) {
    for (let i = 0; i <= 20; i++) {
      const x = x0 + (x1 - x0) * i / 20, z = z0 + (z1 - z0) * i / 20;
      if (x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1) return true;
    }
    return false;
  }

  // Kevin is seen when he stands inside the visible cone (or right next to them).
  function canSee(b, k) {
    const dx = k.x - b.x, dz = k.z - b.z;
    const d = Math.hypot(dx, dz);
    if (d > b.view) return false;
    let a = Math.atan2(dx, dz) - b.facing;
    a = Math.atan2(Math.sin(a), Math.cos(a));
    if (d > 1.4 && Math.abs(a) > VIEW_HALF) return false;
    if (Math.abs(k.y - b.y) > 1.2) return false; // not through floors
    if (blocker && segHitsRect(b.x, b.z, k.x, k.z, blocker)) return false; // behind the snowplow
    return nav.sightClear(b.x, b.z, k.x, k.z, b.floor);
  }

  // The view cone drawn on the floor, cut off by walls.
  const RAYS = 30;
  for (const b of list) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array((RAYS + 2) * 3), 3));
    const idx = [];
    for (let i = 1; i <= RAYS; i++) idx.push(0, i, i + 1);
    geo.setIndex(idx);
    const mat = new THREE.MeshBasicMaterial({ color: 0xfff3b0, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide });
    b.cone = new THREE.Mesh(geo, mat);
    b.cone.frustumCulled = false;
    b.cone.visible = false;
    scene.add(b.cone);
  }
  function updateCone(b, t) {
    const show = b.body.visible && b.g.visible && b.state !== 'stunned' && b.state !== 'enter' && b.state !== 'waiting' && b.state !== 'pit' && !b.hiddenInDark;
    b.cone.visible = show;
    if (!show) return;
    const pos = b.cone.geometry.attributes.position.array;
    pos[0] = b.x; pos[1] = b.y + 0.04; pos[2] = b.z;
    for (let i = 0; i <= RAYS; i++) {
      const a = b.facing - VIEW_HALF + (i / RAYS) * VIEW_HALF * 2;
      const d = nav.sightDist(b.x, b.z, a, b.view, b.floor);
      pos[(i + 1) * 3] = b.x + Math.sin(a) * d;
      pos[(i + 1) * 3 + 1] = b.y + 0.04;
      pos[(i + 1) * 3 + 2] = b.z + Math.cos(a) * d;
    }
    b.cone.geometry.attributes.position.needsUpdate = true;
    const chase = b.state === 'chase';
    b.cone.material.color.set(chase ? 0xff3030 : b.state === 'listen' || b.sus > 0 ? 0xffa030 : 0xfff3b0);
    b.cone.material.opacity = chase ? 0.4 + 0.1 * Math.sin(t * 10) : 0.3;
  }

  function stun(b, kind) {
    const s = STUN[kind];
    b.state = 'stunned';
    b.stunT = s.time;
    b.stunKind = kind;
    b.path = [];
    b.hits++;
    say(b, pick(s.say), 2.2);
    // He knows now that the kid is around here: search this part of the house
    // for a while instead of wandering off (the paint cans even send him back up).
    if (b.trapAt) b.focus = { x: b.trapAt.x, z: b.trapAt.z, floor: b.trapAt.floor, r: 7, t: 22 };
    b.trapAt = null;
    // on the ice slide he keeps sliding the way he was going
    b.slide = kind === 'slide' || kind === 'sled' || kind === 'cart' || kind === 'rink' ? { dx: Math.sin(b.facing), dz: Math.cos(b.facing), v: 6 } : null;
  }

  // Into the snow pit: out of the game, like in a cartoon.
  function fallInPit(b, ctx) {
    b.state = 'pit';
    b.path = [];
    b.slide = null;
    b.x = ctx.pit.x + (b === list[0] ? -0.35 : 0.35); b.z = ctx.pit.z;
    say(b, 'AAAAH!', 1.6);
    ctx.onPit?.(b);
  }
  const overPit = (b, pit) => pit && b.floor === 0 && Math.hypot(b.x - pit.x, b.z - pit.z) < pit.r * 0.85;

  let pitRef = null;
  const avoidPit = (x, z, f) => !!pitRef && f === 0 && Math.hypot(x - pitRef.x, z - pitRef.z) < pitRef.r + 1.2;
  function pathNearPit(b, pit) {
    let px = b.x, pz = b.z;
    for (const w of b.path) {
      const d = Math.hypot(w.x - px, w.z - pz), n = Math.ceil(d / 0.3);
      for (let k = 0; k <= n; k++) {
        const x = px + (w.x - px) * k / n, z = pz + (w.z - pz) * k / n;
        if (w.floor === 0 && Math.hypot(x - pit.x, z - pit.z) < pit.r + 0.6) return true;
      }
      px = w.x; pz = w.z;
    }
    return false;
  }

  // Blinded by Kevin's flashlight.
  function blind(b) {
    if (b.state === 'stunned' || b.state === 'pit' || b.state === 'waiting' || b.state === 'enter') return false;
    stun(b, 'blind');
    return true;
  }

  // Knocked over by something in the street (garage door, shovel, snowplow).
  function knock(b, kind) {
    if (b.state === 'stunned' || b.state === 'pit' || b.state === 'waiting' || (b.state === 'enter' && kind !== 'spin')) return false;
    const entering = b.state === 'enter';
    stun(b, kind);
    if (kind === 'spin') {
      // the revolving door flings him back out onto the street; then he has to come in again
      b.x = (9.3 + (Math.random() - 0.5)) * S; b.z = 16.4 * S; b.y = 0; b.floor = 0;
      b.reenter = true;
    } else if (entering) b.reenter = true;
    return true;
  }

  // Hit by a snowball: he falls over for a moment.
  function snowball(b, from, kind = 'snow') {
    if (b.state === 'stunned' || b.state === 'pit' || b.state === 'waiting' || b.state === 'enter') return false;
    stun(b, kind);
    if (from) b.revenge = { x: from.x, z: from.z, floor: from.floor }; // once up, he goes after the thrower
    return true;
  }

  // ctx: { kevin, noise, traps, onTrap(b, trap), onCatch(b), pit, onPit(b), dark, lamp }
  function update(dt, t, ctx) {
    const k = ctx.kevin;
    pitRef = ctx.pit || null;
    blocker = ctx.blocker || null;
    for (const b of list) {
      if (b.bubbleT > 0 && (b.bubbleT -= dt) <= 0) b.bubble = '';
      let walking = false;
      // In the dark they see little, unless Kevin's flashlight gives him away.
      b.view = ctx.dark ? (ctx.lamp ? 9 : 3.2) : VIEW_RANGE;
      if (b.state === 'pit') {
        if (b.bubbleT <= 0 && Math.random() < dt * 0.4) say(b, pick(['Haal me eruit!', 'Harry, help!', 'Brrr, koud!', 'Dit is jouw schuld!']), 2);
        animate(b, false, dt, t);
        updateCone(b, t);
        continue;
      }

      if (b.state === 'waiting') {
        if ((b.wait -= dt) <= 0) { b.state = 'enter'; b.body.visible = true; say(b, b.enterLine || (b.name === 'Harry' ? 'Hier woont een rijke familie...' : 'Achterdeur, Harry!'), 2.5); }
      } else if (b.state === 'enter') {
        walking = true;
        const door = b.door && doors[b.door];
        if (door && door.mesh.visible && Math.hypot(b.x - b.in.x, b.z - b.in.z) < 2.6) {
          door.mesh.visible = false; // door is forced open
          ctx.shadowsDirty?.();
          if (door.deco) { door.deco.visible = false; door.deco = null; }
        }
        if (moveTowards(b, b.in.x, b.in.z, 2.2, dt)) b.state = 'search';
      } else if (b.state === 'stunned') {
        b.stunT -= dt;
        // hit by the paint cans on the stairs: tumble all the way down, like in the film
        if (b.slide && b.slide.v > 0) {
          const nx = b.x + b.slide.dx * b.slide.v * dt, nz = b.z + b.slide.dz * b.slide.v * dt;
          if (nav.walkable(nx, nz, b.floor)) { b.x = nx; b.z = nz; } else b.slide.v = 0;
          b.slide.v = Math.max(0, b.slide.v - dt * 3.5);
          if (overPit(b, ctx.pit)) { fallInPit(b, ctx); continue; }
        }
        if (b.stunKind === 'paint' && onMainStairs(b.x, b.z)) {
          b.z += dt * 4;
          const l = levelAt(b.x, b.z, b.floor);
          b.y = l.y; b.floor = l.floor;
        }
        if (b.stunT <= 0 && b.reenter) { b.state = 'enter'; b.reenter = false; }
        else if (b.stunT <= 0) {
          b.state = 'search';
          if (b.revenge) { b.state = 'listen'; b.lastSeen = b.revenge; b.path = []; b.revenge = null; }
          b.flame.visible = false;
          const up = b.focus && b.focus.floor === 1 && b.floor === 0;
          // level 3: after the garage door he tries the front door, and sometimes they swap
          if (LEVEL === 3 && (b.stunKind === 'garage' || Math.random() < 0.3)) b.goal = b.goal === 'garage' ? 'front' : 'garage';
          say(b, up ? 'Hij zit boven! Erachteraan!' : b === list[0] ? 'Nu ben je echt de klos!' : 'Grrr...', 1.8);
        }
      } else {
        if (b.focus && (b.focus.t -= dt) <= 0) b.focus = null;
        // Kevin whistles: everyone who is not busy chasing comes to have a look.
        if (ctx.whistle && b.state !== 'chase') {
          say(b, pick(['Hé! Wat was dat?', 'Een fluitje?!', 'Daar zit ie!']), 1.8);
          b.state = 'listen';
          b.path = [];
          b.lastSeen = { ...ctx.whistle };
          b.focus = { ...ctx.whistle, r: 5, t: 15 };
        }
        // Level 5 is a chase: they always know where he is.
        if (LEVEL === 5) {
          if (b.state !== 'chase') say(b, pick(b.lines), 1.6);
          b.state = 'chase'; b.sus = 0; b.memory = 2.5;
          b.lastSeen = { x: k.x, z: k.z, floor: k.floor };
        }
        // Look and listen for Kevin.
        // They need a moment to notice Kevin (faster when he is close),
        // so a quick dash through the edge of a cone is not instantly fatal.
        const sees = LEVEL !== 5 && canSee(b, k);
        if (sees && b.state !== 'chase') {
          const d = Math.hypot(k.x - b.x, k.z - b.z);
          if (b.sus === 0) say(b, '?', 0.8);
          b.sus += dt * (d < 2 ? 4 : 1.4);
        } else if (b.state !== 'chase') b.sus = Math.max(0, b.sus - dt);
        if (sees && (b.state === 'chase' || b.sus >= 1)) {
          if (b.state !== 'chase') { say(b, pick(b.lines), 1.8); ctx.onSpot?.(b); }
          b.state = 'chase';
          b.sus = 0;
          b.lastSeen = { x: k.x, z: k.z, floor: k.floor };
          b.memory = 2.5;
        } else if (LEVEL !== 5 && ctx.noise > 60 && b.state !== 'chase' && Math.hypot(k.x - b.x, k.z - b.z) < 14) {
          if (b.state !== 'listen') { say(b, 'Wat was dat?', 1.6); b.path = []; }
          b.state = 'listen';
          b.lastSeen = { x: k.x, z: k.z, floor: k.floor };
        }

        if (b.state === 'chase') {
          b.memory -= dt;
          walking = true;
          const ls = b.lastSeen;
          if (ls.floor === b.floor && nav.clear(b.x, b.z, ls.x, ls.z, b.floor)) {
            b.path = [ls];
          } else if ((b.replan -= dt) <= 0) {
            b.path = nav.path(b.x, b.z, ls.x, ls.z, b.floor, ls.floor);
            b.replan = 0.4;
          }
          const arrived = followPath(b, b.chase, dt);
          if (arrived && b.memory <= 0) {
            b.state = 'search';
            b.focus = { x: ls.x, z: ls.z, floor: ls.floor, r: 6, t: 15 };
            say(b, 'Waar is ie heen?', 1.6);
          }
        } else if (b.state === 'listen') {
          walking = true;
          const ls = b.lastSeen;
          if (!b.path.length) b.path = ls.floor === b.floor && nav.clear(b.x, b.z, ls.x, ls.z, b.floor) ? [ls] : nav.path(b.x, b.z, ls.x, ls.z, b.floor, ls.floor);
          if (followPath(b, 2.8, dt)) { b.state = 'search'; b.path = []; }
        } else if (b.state === 'look') {
          b.stunT -= dt;
          b.facing += dt * 2.2 * Math.sin(t * 1.6 + b.scale * 5);
          if (b.stunT <= 0) b.state = 'search';
        } else if (b.state === 'break') { // level 3: picking the lock of the neighbours' house
          const gp = ctx.goals[b.goal];
          let diff = Math.atan2(gp.fx, gp.fz) - b.facing;
          b.facing += Math.atan2(Math.sin(diff), Math.cos(diff)) * Math.min(1, dt * 8);
          b.armL.rotation.x = b.armR.rotation.x = -1.3 + Math.sin(t * 14) * 0.15;
          if (b.bubbleT <= 0 && Math.random() < dt * 0.5) say(b, pick(['Bijna open...', 'Klik, klik...', 'Rijke buren, Harry!', 'Nog even...']), 1.5);
          ctx.onBreak?.(b, dt);
        } else if (LEVEL === 3 && !(b.focus && b.focus.t > 0)) { // level 3: off to the neighbours' house
          walking = true;
          const gp = ctx.goals[b.goal];
          if (Math.hypot(gp.x - b.x, gp.z - b.z) < 0.6) { b.state = 'break'; b.path = []; }
          else {
            if (!b.path.length || (b.replan -= dt) <= 0) { b.path = nav.path(b.x, b.z, gp.x, gp.z, 0, 0); b.path.push({ x: gp.x, z: gp.z, floor: 0 }); b.replan = 3; }
            followPath(b, 2.1, dt);
          }
        } else { // search: walk to random places in the house
          walking = true;
          if (!b.path.length) {
            const p = nav.randomPoint(b.focus && b.focus.t > 0 ? b.focus : null, avoidPit);
            b.path = nav.path(b.x, b.z, p.x, p.z, b.floor, p.floor);
            // while just searching they walk around the pit (they only fall in when they are after Kevin)
            if (ctx.pit && pathNearPit(b, ctx.pit)) b.path = [];
          }
          if (followPath(b, 2.0, dt)) { b.state = 'look'; b.stunT = 1 + Math.random() * 1.5; }
        }

        if (overPit(b, ctx.pit)) { fallInPit(b, ctx); continue; }
        if (Math.hypot(k.x - b.x, k.z - b.z) < 0.6 && Math.abs(k.y - b.y) < 0.8) ctx.onCatch(b);
      }

      // Traps under his feet.
      if (b.state !== 'waiting' && b.state !== 'stunned') {
        for (const p of [...ctx.traps.placed]) {
          const reach = p.type === 'torch' ? 1.1 : p.type === 'paint' ? 0.8 : p.type === 'cart' ? 0.8 : 0.55;
          if (Math.hypot(p.x - b.x, p.z - b.z) < reach && Math.abs((p.y || 0) - b.y) < 1.2) {
            b.trapAt = { x: p.x, z: p.z, floor: p.floor ?? b.floor };
            stun(b, p.type);
            ctx.onTrap(b, p);
            break;
          }
        }
      }

      animate(b, walking && b.state !== 'look', dt, t);
      updateCone(b, t);
    }
  }

  function animate(b, walking, dt, t) {
    const swing = walking ? Math.sin(b.phase) * 0.6 : 0;
    b.legL.rotation.x = swing;
    b.legR.rotation.x = -swing;
    b.armL.rotation.x = -swing * 0.8;
    b.armR.rotation.x = swing * 0.8;
    let tip = 0, lift = 0;
    if (b.state === 'stunned') {
      const s = STUN[b.stunKind];
      const done = s.time - b.stunT; // seconds since the trap
      if (s.anim === 'fall') {
        const down = Math.min(1, done * 4) * Math.min(1, b.stunT * 1.5);
        tip = -Math.PI / 2 * down;
        lift = 0.25 * down;
      } else if (s.anim === 'hop') {
        lift = Math.abs(Math.sin(t * 9)) * 0.35;
        b.legL.rotation.x = -1.2;
        b.armL.rotation.x = b.armR.rotation.x = -2.6 + Math.sin(t * 12) * 0.3;
      } else if (s.anim === 'burn') {
        b.flame.visible = true;
        b.flame.scale.setScalar(0.8 + Math.sin(t * 30) * 0.25);
        b.facing += dt * 7; // runs around in circles
        b.armL.rotation.x = b.armR.rotation.x = -2.8;
        b.legL.rotation.x = Math.sin(t * 18) * 0.8;
        b.legR.rotation.x = -Math.sin(t * 18) * 0.8;
      }
    }
    if (b.state === 'pit') { // stuck up to the chest in the snow, waving
      lift = -1.05 * b.scale;
      b.armL.rotation.x = -2.6 + Math.sin(t * 6 + b.scale) * 0.5;
      b.armR.rotation.x = -2.6 - Math.sin(t * 6 + b.scale) * 0.5;
    }
    b.body.position.set(b.x, b.y + lift + (walking ? Math.abs(Math.sin(b.phase)) * 0.05 : 0), b.z);
    b.body.rotation.set(0, b.facing, 0);
    b.g.rotation.x = tip;
  }

  function reset() {
    list.forEach(b => Object.assign(b, { x: b.out.x, z: b.out.z, floor: b.floor0, y: floorY(b.floor0), sus: 0, facing: 0, state: 'waiting', wait: b.delay, path: [], focus: null, slide: null, bubble: '', bubbleT: 0, hits: 0, stunT: 0, reenter: false }));
    list.forEach(b => { b.cone.visible = false; b.body.visible = false; b.flame.visible = false; b.g.rotation.x = 0; });
  }

  return { list, update, reset, blind, snowball, knock, stun };
}
