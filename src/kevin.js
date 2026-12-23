// Kevin: a small boy in a red sweater, built from simple shapes.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { S, stepTo } from './house.js?v=20261223134635';

// Small canvas texture with a knitted rib pattern and a bump map, so the
// sweater and jeans read as fabric instead of plastic.
function knit(base, dark, ribs) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d');
  const hex = n => '#' + n.toString(16).padStart(6, '0');
  x.fillStyle = hex(base); x.fillRect(0, 0, 64, 64);
  x.fillStyle = hex(dark);
  for (let i = 0; i < 64; i += 64 / ribs) for (let j = 0; j < 64; j += 4) { x.fillRect(i, j, 64 / ribs / 2.5, 2); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  const b = new THREE.CanvasTexture(c);
  b.wrapS = b.wrapT = THREE.RepeatWrapping;
  return new THREE.MeshStandardMaterial({ map: t, bumpMap: b, bumpScale: 0.6, roughness: 0.95 });
}

const RADIUS = 0.28;
const WALK = 3.2;
const RUN = 5.2;
const TURN = 3.2; // radians per second

import { LEVEL } from './level.js?v=20261223134635';

export function createKevin(scene) {
  const g = new THREE.Group();
  // matte, clay-like finish
  const m = (c, rough = 0.85) => new THREE.MeshStandardMaterial({ color: c, roughness: rough });
  const skin = m(0xf1c7a3, 0.7), jeans = knit(0x34507e, 0x2a4068, 6), shoe = m(0x3a2418, 0.6), hair = m(LEVEL >= 4 ? 0x6b3f1f : 0xd9a640, 0.75);
  // level 4 (a year later): a teal winter jumper with a mustard collar, and darker hair
  const sweater = LEVEL >= 4 ? knit(0x23727a, 0x195a61, 10) : knit(0xc0262d, 0x9c1b22, 10), collar = m(LEVEL >= 4 ? 0xe0a83a : 0xf4ecdc, 0.9), sole = m(0xe8e0d2, 0.7);
  const part = (geo, mat, x, y, z, parent = g) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = false; // blob shadow instead: keeps the shadow maps static
    parent.add(mesh);
    return mesh;
  };
  const capsule = (r, len, mat, x, y, z, parent) => part(new THREE.CapsuleGeometry(r, len, 4, 12), mat, x, y, z, parent);
  const rbox = (w, h, d, r, mat, x, y, z, parent) => part(new RoundedBoxGeometry(w, h, d, 3, r), mat, x, y, z, parent);

  // legs: jeans capsule with a rounded sneaker
  const leg = x => {
    const pivot = new THREE.Group();
    pivot.position.set(x, 0.52, 0);
    g.add(pivot);
    capsule(0.075, 0.3, jeans, 0, -0.2, 0, pivot);
    rbox(0.15, 0.09, 0.25, 0.04, shoe, 0, -0.45, 0.04, pivot);
    rbox(0.155, 0.025, 0.255, 0.01, sole, 0, -0.49, 0.04, pivot);
    return pivot;
  };
  const legL = leg(-0.09), legR = leg(0.09);

  // knitted sweater body, slightly pear shaped, with a cream collar and hem
  rbox(0.42, 0.46, 0.27, 0.12, sweater, 0, 0.74, 0);
  part(new THREE.TorusGeometry(0.105, 0.03, 8, 20), collar, 0, 0.97, 0).rotation.x = Math.PI / 2;
  rbox(0.43, 0.06, 0.28, 0.03, sweater, 0, 0.53, 0);
  // white zigzag band across the chest
  const band = part(new THREE.TorusGeometry(0.2, 0.018, 6, 28, Math.PI), collar, 0, 0.84, 0.0);
  band.rotation.set(Math.PI / 2, 0, 0); band.scale.set(1.05, 0.68, 1);

  const arm = x => {
    const pivot = new THREE.Group();
    pivot.position.set(x, 0.92, 0);
    g.add(pivot);
    capsule(0.065, 0.26, sweater, 0, -0.17, 0, pivot);
    part(new THREE.TorusGeometry(0.06, 0.02, 6, 14), collar, 0, -0.33, 0, pivot).rotation.x = Math.PI / 2;
    part(new THREE.SphereGeometry(0.058, 12, 10), skin, 0, -0.39, 0.01, pivot);
    return pivot;
  };
  const armL = arm(-0.27), armR = arm(0.27);

  const head = new THREE.Group();
  head.position.y = 1.2;
  g.add(head);
  part(new THREE.SphereGeometry(0.075, 12, 8), skin, 0, -0.17, 0, head); // neck
  const face = part(new THREE.SphereGeometry(0.2, 24, 18), skin, 0, 0, 0, head);
  face.scale.set(1, 1.04, 0.97);
  // ears
  [-1, 1].forEach(s => part(new THREE.SphereGeometry(0.045, 10, 8), skin, s * 0.195, -0.01, 0, head).scale.set(0.6, 1, 0.8));
  // big, voluminous blond hair: a cap plus soft tufts
  const cap = part(new THREE.SphereGeometry(0.218, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.56), hair, 0, 0.025, -0.02, head);
  cap.rotation.x = -0.28;
  const tufts = [[-0.12, 0.13, 0.12, 0.08], [0, 0.17, 0.14, 0.085], [0.12, 0.13, 0.12, 0.08], [-0.17, 0.05, 0.02, 0.08], [0.17, 0.05, 0.02, 0.08],
    [0, 0.2, 0, 0.1], [-0.1, 0.16, -0.12, 0.1], [0.1, 0.16, -0.12, 0.1], [0, 0.05, -0.18, 0.11], [0.06, 0.17, 0.08, 0.07]];
  for (const [x, y, z, r] of tufts) part(new THREE.SphereGeometry(r, 12, 10), hair, x, y, z, head);
  // face: eyes with a highlight, eyebrows, little nose and a mouth
  const brows = [];
  const dark = m(0x1d1a1a, 0.4), white = new THREE.MeshBasicMaterial({ color: 0xffffff });
  [-1, 1].forEach(s => {
    part(new THREE.SphereGeometry(0.03, 12, 10), dark, s * 0.072, 0.015, 0.18, head);
    part(new THREE.SphereGeometry(0.009, 6, 5), white, s * 0.072 + 0.01, 0.027, 0.207, head);
    const brow = part(new THREE.CapsuleGeometry(0.009, 0.045, 2, 6), m(0xa9772a), s * 0.075, 0.075, 0.185, head);
    brow.rotation.z = Math.PI / 2 + s * 0.15;
    brows.push(brow);
  });
  part(new THREE.SphereGeometry(0.025, 10, 8), m(0xeab08e, 0.7), 0, -0.025, 0.2, head);
  const mouth = part(new THREE.TorusGeometry(0.035, 0.009, 6, 12, Math.PI), m(0x9a3b3b, 0.6), 0, -0.075, 0.185, head);
  mouth.rotation.z = Math.PI;
  // a round open mouth for the surprised face in the intro close-up
  const oMouth = part(new THREE.SphereGeometry(0.03, 12, 10), m(0x5a1e22, 0.6), 0, -0.08, 0.19, head);
  oMouth.scale.set(1, 1.25, 0.4);
  oMouth.visible = false;
  // rosy cheeks
  [-1, 1].forEach(s => part(new THREE.SphereGeometry(0.035, 10, 8), m(0xf0a090, 0.8), s * 0.12, -0.04, 0.15, head).scale.set(1, 0.7, 0.4));

  // soft blob shadow so he reads well even in dark corners
  const blob = new THREE.Mesh(new THREE.CircleGeometry(0.32, 20), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.25 }));
  blob.rotation.x = -Math.PI / 2;
  blob.position.y = 0.02;
  g.add(blob);

  scene.add(g);

  let phase = 0;
  const state = { x: 9.3 * S, z: 14 * S - 1.4, facing: Math.PI, y: 0, floor: 0 };

  // Move to (x, z) if Kevin can stand there: also walks up and down the stairs.
  function tryMove(x, z, colliders) {
    const l = stepTo(colliders, x, z, state.y, state.floor, RADIUS);
    if (!l) return false;
    state.x = x; state.z = z; state.y = l.y; state.floor = l.floor;
    return true;
  }

  // Walk with velocity (vx, vz). On ice (state.slip) he keeps sliding and only slowly changes course.
  let vx = 0, vz = 0;
  function move(wx, wz, dt, colliders) {
    if (state.slip) { const k = Math.min(1, dt * 1.6); vx += (wx - vx) * k; vz += (wz - vz) * k; }
    else { vx = wx; vz = wz; }
    if (!vx && !vz) return;
    // resolve per axis so he slides along walls (and stops when he bumps into one)
    if (!tryMove(state.x + vx * dt, state.z, colliders)) vx = 0;
    if (!tryMove(state.x, state.z + vz * dt, colliders)) vz = 0;
    if (Math.abs(vx) < 0.01 && Math.abs(vz) < 0.01) vx = vz = 0;
  }
  function update(dt, input, colliders) {
    let moving;
    if (input.world) {
      // Camera-relative movement (third/first person): walk in a world direction.
      const { dx, dz } = input.world;
      moving = dx !== 0 || dz !== 0;
      if (moving) {
        const speed = (input.run ? RUN : WALK) * (state.boost || 1);
        move(dx * speed, dz * speed, dt, colliders);
        phase += dt * (input.run ? 15 : 10);
      } else { phase *= 0.85; move(0, 0, dt, colliders); }
      const target = input.face ?? (moving ? Math.atan2(dx, dz) : state.facing);
      let diff = target - state.facing;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      state.facing += diff * Math.min(1, dt * (input.face != null ? 30 : 12));
    } else {
    // Tank controls: turn left/right, walk forward/backward in the facing direction.
    state.facing -= input.turn * TURN * dt;
    moving = input.move !== 0;
    if (moving) {
      const speed = (input.run ? RUN : WALK) * (input.move < 0 ? 0.6 : 1) * (state.boost || 1);
      move(Math.sin(state.facing) * input.move * speed, Math.cos(state.facing) * input.move * speed, dt, colliders);
      phase += dt * (input.run ? 15 : 10) * input.move;
    } else {
      phase *= 0.85;
      move(0, 0, dt, colliders);
    }
    }
    const swing = moving ? Math.sin(phase) * 0.7 : 0;
    legL.rotation.x = swing;
    legR.rotation.x = -swing;
    armL.rotation.x = -swing * 0.8;
    armR.rotation.x = swing * 0.8;
    g.position.set(state.x, state.y + (moving ? Math.abs(Math.sin(phase)) * 0.04 : 0), state.z);
    g.rotation.y = state.facing;
    head.rotation.y = moving ? 0 : Math.sin(performance.now() / 900) * 0.25;
    // intro close-up: a baffled shrug, palms up, eyebrows high and mouth wide open
    const r = state.react || 0;
    oMouth.visible = r > 0.3; mouth.visible = !oMouth.visible;
    for (const b of brows) b.position.y = 0.075 + r * 0.03;
    if (r > 0) {
      const wob = Math.sin(performance.now() / 160) * 0.06 * r;
      armL.rotation.set(-0.9 * r, 0, -1.0 * r - wob);
      armR.rotation.set(-0.9 * r, 0, 1.0 * r + wob);
      head.rotation.set(-0.12 * r, 0, Math.sin(performance.now() / 420) * 0.12 * r);
    } else { armL.rotation.z = armR.rotation.z = 0; head.rotation.x = head.rotation.z = 0; }
  }

  return { group: g, state, update };
}
