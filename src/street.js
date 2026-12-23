// Level 3, the street: the snowplow that drives up and down, the neighbour with the shovel
// who helps Kevin once, and the neighbours' garage door that Kevin can shut with a remote.
import * as THREE from 'three';
import { S } from './house.js?v=20261223134635';

const std = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, ...o });

function buildPlow() {
  const g = new THREE.Group();
  const orange = std(0xf28c1b, { roughness: 0.45, metalness: 0.2 });
  const dark = std(0x24262b);
  const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; };
  add(new THREE.BoxGeometry(3.6, 1.1, 2.1), orange, -0.3, 1.0, 0);          // body
  add(new THREE.BoxGeometry(1.5, 1.1, 2.0), orange, 1.0, 2.0, 0);           // cab
  add(new THREE.BoxGeometry(1.2, 0.7, 2.02), std(0x223040, { roughness: 0.1, metalness: 0.5 }), 1.1, 2.1, 0);
  const blade = add(new THREE.BoxGeometry(0.25, 1.0, 3.0), std(0xc9ccd2, { metalness: 0.7, roughness: 0.3 }), 2.25, 0.55, 0);
  blade.rotation.y = 0.15;
  add(new THREE.BoxGeometry(0.6, 0.5, 3.0), std(0xf1f5fb), 2.6, 0.25, 0);   // the snow pushed ahead
  for (const [x, z] of [[1.0, 1.0], [1.0, -1.0], [-1.3, 1.0], [-1.3, -1.0]]) { const w = add(new THREE.CylinderGeometry(0.5, 0.5, 0.35, 14), dark, x, 0.5, z); w.rotation.x = Math.PI / 2; }
  const beacon = add(new THREE.BoxGeometry(0.3, 0.2, 0.3), new THREE.MeshStandardMaterial({ color: 0xffb020, emissive: 0xffa000, emissiveIntensity: 2 }), 1.0, 2.68, 0);
  for (const z of [0.7, -0.7]) add(new THREE.SphereGeometry(0.12, 10, 8), new THREE.MeshStandardMaterial({ color: 0xfff6d8, emissive: 0xfff0c0, emissiveIntensity: 3 }), 1.78, 1.3, z);
  const head = new THREE.SpotLight(0xfff0c8, 0, 16, 0.6, 0.5, 1.2);
  head.position.set(1.8, 1.4, 0); head.target.position.set(8, 0, 0);
  g.add(head, head.target);
  return { g, beacon, head };
}

function buildNeighbour() {
  const g = new THREE.Group();
  const add = (geo, mat, x, y, z, parent = g) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; parent.add(m); return m; };
  const coat = std(0x5b4a3a), skin = std(0xe2b390);
  add(new THREE.CylinderGeometry(0.1, 0.1, 0.8, 8), std(0x2b2b33), -0.12, 0.4, 0);
  add(new THREE.CylinderGeometry(0.1, 0.1, 0.8, 8), std(0x2b2b33), 0.12, 0.4, 0);
  add(new THREE.CylinderGeometry(0.3, 0.33, 0.85, 12), coat, 0, 1.22, 0);
  add(new THREE.SphereGeometry(0.2, 14, 10), skin, 0, 1.85, 0);
  add(new THREE.SphereGeometry(0.21, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), std(0xdedede), 0, 1.9, -0.02); // white hair
  add(new THREE.BoxGeometry(0.4, 0.06, 0.4), std(0x3a3a3a), 0, 2.02, 0); // flat cap
  const arm = new THREE.Group(); arm.position.set(0.32, 1.55, 0); g.add(arm);
  add(new THREE.CylinderGeometry(0.08, 0.08, 0.65, 8), coat, 0, -0.3, 0, arm);
  const shovel = new THREE.Group(); shovel.position.set(0, -0.6, 0.15); arm.add(shovel);
  add(new THREE.CylinderGeometry(0.03, 0.03, 1.4, 6), std(0x6b4a2e), 0, 0, 0.2, shovel).rotation.x = 1.2;
  add(new THREE.BoxGeometry(0.35, 0.04, 0.4), std(0x9aa3ad, { metalness: 0.6 }), 0, -0.25, 0.85, shovel);
  return { g, arm };
}

export function createStreet(scene, house, nav) {
  const L = house.street;
  // ---------- the snowplow ----------
  const plow = buildPlow();
  scene.add(plow.g);
  const LANES = [{ z: 26 * S, dir: 1 }, { z: 29 * S, dir: -1 }];
  const XMIN = -13 * S, XMAX = 35 * S, SPEED = 4.2;
  let lane = 0, px = XMIN, wait = 14; // the first pass comes a little after the start
  plow.g.visible = false;
  const rect = { x0: 0, x1: 0, z0: 0, z1: 0 };

  // ---------- the neighbour ----------
  const nb = buildNeighbour();
  scene.add(nb.g);
  const home = { x: 26.5 * S, z: 34.0 * S };
  const n = { x: home.x, z: home.z, facing: Math.PI, state: 'idle', target: null, t: 0, path: [], used: false };
  nb.g.position.set(n.x, 0, n.z);

  // ---------- the garage door ----------
  let doorDown = 0, doorCool = 0, doorY = 2.3;

  function update(dt, t, { kevin, burglars, night, onKnock, onHelp, say }) {
    // the plow drives from one end of the street to the other, then comes back in the other lane
    if (wait > 0) {
      wait -= dt;
      plow.g.visible = false;
      plow.head.intensity = 0;
      if (wait <= 0) { lane = 1 - lane; px = LANES[lane].dir > 0 ? XMIN : XMAX; plow.g.visible = true; }
    } else {
      px += LANES[lane].dir * SPEED * dt;
      if (px < XMIN || px > XMAX) wait = 7;
    }
    const pz = LANES[lane].z, dir = LANES[lane].dir;
    plow.g.position.set(px, 0, pz);
    plow.g.rotation.y = dir > 0 ? 0 : Math.PI;
    plow.beacon.rotation.y = t * 8;
    plow.beacon.material.emissiveIntensity = Math.sin(t * 12) > 0 ? 3 : 0.5;
    plow.head.intensity = plow.g.visible ? 18 : 0;
    const on = plow.g.visible;
    Object.assign(rect, { x0: px - 2.4 * S, x1: px + 2.6 * S, z0: pz - 1.25 * S, z1: pz + 1.25 * S });
    if (on) {
      // whoever stands in its way is pushed to the side
      const push = p => {
        if (p.x < rect.x0 - 0.3 || p.x > rect.x1 + 0.3 || p.z < rect.z0 - 0.3 || p.z > rect.z1 + 0.3) return false;
        p.z = p.z < pz ? rect.z0 - 0.4 : rect.z1 + 0.4;
        return true;
      };
      push(kevin);
      for (const b of burglars.list) if (b.body.visible && push(b) && burglars.knock(b, 'plow')) onKnock(b, 'plow', 'PLOF!');
    }

    // the neighbour: shovels his drive; when Kevin reaches him at night, he helps once
    const nearKevin = Math.hypot(kevin.x - n.x, kevin.z - n.z) < 1.9;
    if (n.state === 'idle') {
      n.t += dt;
      nb.arm.rotation.x = -0.6 + Math.sin(n.t * 2.4) * 0.5;
      n.facing = Math.atan2(kevin.x - n.x, kevin.z - n.z) * 0.15 + Math.PI;
      if (nearKevin && !n.used) {
        if (!night) { if (n.t > 4) { say('Buurman: "Kom maar naar me toe als die boeven er zijn, jongen!"'); n.t = 0; } }
        else {
          const targets = burglars.list.filter(b => b.body.visible && b.state !== 'pit' && b.state !== 'waiting');
          if (targets.length) {
            n.target = targets.sort((a, b) => Math.hypot(a.x - n.x, a.z - n.z) - Math.hypot(b.x - n.x, b.z - n.z))[0];
            n.state = 'run'; n.used = true; n.path = []; n.t = 0;
            onHelp(n.target);
          }
        }
      }
    } else if (n.state === 'run' || n.state === 'back') {
      const goal = n.state === 'run' ? n.target : home;
      if ((n.t -= dt) <= 0) { n.path = nav.path(n.x, n.z, goal.x, goal.z, 0, 0); n.t = 0.5; }
      const w = n.path[0] || goal;
      const dx = w.x - n.x, dz = w.z - n.z, d = Math.hypot(dx, dz);
      const v = n.state === 'run' ? 4.6 : 2.2;
      if (d > 0.05) { n.x += dx / d * Math.min(d, v * dt); n.z += dz / d * Math.min(d, v * dt); n.facing = Math.atan2(dx, dz); }
      if (d < 0.3 && n.path.length) n.path.shift();
      nb.arm.rotation.x = n.state === 'run' ? -2.4 : -0.6;
      if (n.state === 'run' && Math.hypot(goal.x - n.x, goal.z - n.z) < 1.0) {
        nb.arm.rotation.x = 0.6; // BONK
        if (burglars.knock(goal, 'shovel')) onKnock(goal, 'shovel', 'BONK!');
        n.state = 'back'; n.t = 0;
      }
      if (n.state === 'back' && Math.hypot(home.x - n.x, home.z - n.z) < 0.4) { n.state = 'idle'; n.t = 0; }
    }
    nb.g.position.set(n.x, 0, n.z);
    nb.g.rotation.y = n.facing;

    // the garage door: rolls down fast when the remote is pressed, goes back up after a while
    doorCool = Math.max(0, doorCool - dt);
    if (doorDown > 0) doorDown -= dt;
    const want = doorDown > 0 ? 0 : 2.3;
    doorY += Math.sign(want - doorY) * Math.min(Math.abs(want - doorY), dt * (doorDown > 0 ? 14 : 1.5));
    L.garageDoor.position.y = doorY * S;
    L.garageDoor.scale.y = 1 - (doorY / 2.3) * 0.88;
  }

  // Is a burglar under the garage door right now?
  const underDoor = burglars => burglars.list.filter(b => b.body.visible && b.x > L.garage.x0 && b.x < L.garage.x1 && b.z > L.garage.z0 && b.z < L.garage.z1);
  // Kevin presses the remote. Returns how many burglars it hit, or -1 while it is not ready.
  function slamGarage(burglars, onKnock) {
    if (doorCool > 0) return -1;
    doorDown = 5; doorCool = 12;
    let n = 0;
    for (const b of underDoor(burglars)) if (burglars.knock(b, 'garage')) { onKnock(b, 'garage', 'BONK!'); n++; }
    return n;
  }

  return {
    update, slamGarage, underDoor,
    get blocker() { return plow.g.visible ? rect : null; },
    get garageReady() { return doorCool <= 0; },
    get neighbourUsed() { return n.used; },
    neighbour: n,
  };
}
