// Level 5 intro: with the crooks' plan in his pocket the boy dashes out of the revolving door,
// Sjaak and Dirk are right behind him... and he wedges a luggage cart into the door.
import * as THREE from 'three';
import { S } from './house.js?v=20261223134635';

export function createIntro5(scene, { kevin, burglars }) {
  const k = kevin.state;
  const [sjaak, dirk] = burglars.list;
  Object.assign(k, { x: 9.3 * S, z: 12.6 * S, y: 0, floor: 0, facing: 0 });
  for (const [b, x] of [[sjaak, 8.7], [dirk, 9.9]]) {
    Object.assign(b, { x: x * S, z: 8.5 * S, y: 0, floor: 0, facing: 0 });
    b.body.visible = true; b.g.visible = true;
  }
  let t = 0;
  const DUR = 12.5;
  const caption = [
    [0, 'Met het plan van de boeven op zak rent hij het hotel uit...'],
    [4.2, ''],
    [6.4, 'Snel! Hij zet een bagagekar klem in de draaideur.'],
    [9.2, 'Even zitten ze vast. Zet snel een paar vallen... en ren dan naar de taxi!'],
  ];
  const step = (o, tx, tz, v, dt) => {
    const dx = tx - o.x, dz = tz - o.z, d = Math.hypot(dx, dz);
    if (d < 0.05) return false;
    const s = Math.min(d, v * dt);
    o.x += dx / d * s; o.z += dz / d * s; o.facing = Math.atan2(dx, dz);
    o.phase = (o.phase || 0) + dt * v * 3.2;
    return true;
  };
  function update(dt) {
    t += dt;
    // out through the door, then he turns round to look
    if (t < 3.2) step(k, 9.3 * S, 17.4 * S, 2.6, dt);
    else k.facing += (Math.PI - k.facing) * Math.min(1, dt * 5);
    // they come running through the lobby and get stuck behind the door
    for (const [b, x] of [[sjaak, 8.7], [dirk, 9.9]]) {
      const moving = t > 2.4 && step(b, x * S, 12.4 * S, 3.4, dt);
      if (!moving) b.facing += (0 - b.facing) * Math.min(1, dt * 5);
      b.legL.rotation.x = moving ? Math.sin(b.phase) * 0.6 : 0; b.legR.rotation.x = -b.legL.rotation.x;
      b.armR.rotation.x = t > 7 ? -2.4 + Math.sin(t * 9 + b.scale) * 0.4 : 0; // shaking their fists
      b.body.position.set(b.x, 0, b.z); b.body.rotation.set(0, b.facing, 0);
    }
    const head = (o, h) => ({ x: o.x, y: (o.y || 0) + h, z: o.z });
    const speech = [];
    if (t > 3.4 && t < 6) speech.push({ ...head(k, 1.5), text: 'Hihi, ik heb jullie plan!' });
    if (t > 5 && t < 7.4) speech.push({ ...head(sjaak, 2.3), text: 'Daar is ie! Pak dat joch!' });
    if (t > 7.6 && t < 10.4) speech.push({ ...head(dirk, 2.0), text: 'Hé! De deur zit klem!' });
    const cap = caption.filter(c => t >= c[0]).pop()[1];
    return { focus: new THREE.Vector3(9.3 * S, 0.8, 14.6 * S), zoom: 8.5, caption: cap, done: t >= DUR, speech, jam: t > 6.6 };
  }
  function dispose() {
    burglars.reset();
    for (const b of burglars.list) { b.armR.rotation.x = 0; b.armL.rotation.x = 0; }
  }
  return { update, dispose };
}
