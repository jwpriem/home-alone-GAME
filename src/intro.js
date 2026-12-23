// Level 1 intro: early in the morning the family hurries out to a taxi with their suitcases
// and drives off to the airport... without Kevin. Then the game starts.
import * as THREE from 'three';
import { S } from './house.js?v=20261223132543';

const mat = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, ...o });

// A simple family member: coat, legs, head, hat or hair, and a suitcase.
export function person({ coat, pants = 0x2b2b33, hair = 0x4a3020, skin = 0xe9b894, scale = 1, hat = null, bag = 0x8e1f26 }) {
  const g = new THREE.Group();
  const add = (geo, m, x, y, z, parent = g) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; parent.add(o); return o; };
  const legs = [-0.1, 0.1].map(x => { const p = new THREE.Group(); p.position.set(x, 0.75, 0); g.add(p); add(new THREE.CylinderGeometry(0.08, 0.08, 0.75, 8), mat(pants), 0, -0.37, 0, p); return p; });
  add(new THREE.CylinderGeometry(0.24, 0.28, 0.8, 12), mat(coat), 0, 1.15, 0);
  add(new THREE.SphereGeometry(0.18, 14, 10), mat(skin), 0, 1.75, 0);
  if (hat) add(new THREE.CylinderGeometry(0.17, 0.2, 0.16, 12), mat(hat), 0, 1.9, 0);
  else add(new THREE.SphereGeometry(0.19, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat(hair), 0, 1.78, -0.02);
  const arm = new THREE.Group(); arm.position.set(0.3, 1.45, 0); g.add(arm);
  add(new THREE.CylinderGeometry(0.06, 0.06, 0.55, 8), mat(coat), 0, -0.27, 0, arm);
  add(new THREE.BoxGeometry(0.16, 0.4, 0.5), mat(bag, { roughness: 0.4 }), 0.08, -0.72, 0, arm); // suitcase
  g.scale.setScalar(scale);
  return { g, legs };
}

export function buildTaxi() {
  const g = new THREE.Group();
  const add = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; };
  const yellow = mat(0xf2c12e, { roughness: 0.35, metalness: 0.3 });
  add(new THREE.BoxGeometry(4.6, 0.8, 1.9), yellow, 0, 0.7, 0);
  add(new THREE.BoxGeometry(2.6, 0.65, 1.75), yellow, -0.2, 1.42, 0);
  add(new THREE.BoxGeometry(2.4, 0.5, 1.78), mat(0x223040, { roughness: 0.1, metalness: 0.5 }), -0.2, 1.45, 0);
  add(new THREE.BoxGeometry(4.62, 0.12, 1.92), mat(0x1b1b1b), 0, 0.85, 0); // checker stripe
  // the sign on the roof
  const c = document.createElement('canvas'); c.width = 128; c.height = 48;
  const x = c.getContext('2d'); x.fillStyle = '#fff6c8'; x.fillRect(0, 0, 128, 48); x.fillStyle = '#1b1b1b'; x.font = '900 34px Nunito, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('TAXI', 64, 26);
  const signTex = new THREE.CanvasTexture(c); signTex.colorSpace = THREE.SRGBColorSpace;
  add(new THREE.BoxGeometry(0.7, 0.26, 0.5), new THREE.MeshStandardMaterial({ map: signTex, emissive: 0xffe9a0, emissiveMap: signTex, emissiveIntensity: 1.2 }), -0.2, 1.88, 0);
  for (const [wx, wz] of [[1.5, 0.9], [-1.5, 0.9], [1.5, -0.9], [-1.5, -0.9]]) { const w = add(new THREE.CylinderGeometry(0.38, 0.38, 0.25, 14), mat(0x1b1b1b), wx, 0.38, wz); w.rotation.x = Math.PI / 2; }
  for (const z of [0.6, -0.6]) add(new THREE.SphereGeometry(0.12, 10, 8), new THREE.MeshStandardMaterial({ color: 0xfff6d8, emissive: 0xfff0c0, emissiveIntensity: 3 }), 2.3, 0.85, z);
  const head = new THREE.SpotLight(0xfff0c8, 14, 16, 0.6, 0.5, 1.2);
  head.position.set(2.3, 0.9, 0); head.target.position.set(9, 0, 0);
  g.add(head, head.target);
  return g;
}

export function createIntro(scene) {
  const root = new THREE.Group();
  scene.add(root);
  const taxi = buildTaxi();
  const TX = 8.0 * S, TZ = 25.6 * S;
  taxi.position.set(TX, 0, TZ);
  root.add(taxi);
  const door = { x: 9.3 * S, z: 14.9 * S };
  const fam = [
    { coat: 0x2f4f8a, hat: 0x1d1d22, scale: 1.12 },             // dad
    { coat: 0x8e1f26, hair: 0x5a3a20, scale: 1.05, bag: 0x2f4f8a }, // mum
    { coat: 0x3a6a4a, hair: 0x7a5a30, scale: 0.85, bag: 0xf2a93b },
    { coat: 0xb05a2a, hair: 0x3a2a1a, scale: 0.9, bag: 0x3a4a6a },
    { coat: 0x6a3a7a, hair: 0xa07040, scale: 0.78, bag: 0xd23b3b },
    { coat: 0x5a5236, hat: 0x8e1f26, scale: 1.0, bag: 0x6b4a2e },  // uncle
  ].map((d, i) => {
    const p = person(d);
    p.g.position.set(door.x, 0, door.z);
    p.g.visible = false;
    root.add(p.g);
    // walk down the path, then over the sidewalk to the taxi's side door
    return { ...p, start: 0.6 + i * 0.75, path: [{ x: door.x, z: 23.4 * S }, { x: TX - 1.2 + (i % 3) * 0.9, z: TZ - 1.15 }], done: false, phase: i };
  });

  // a warm light on his face for the close-up
  const faceLight = new THREE.PointLight(0xffe0b0, 0, 4, 1.5);
  root.add(faceLight);

  let t = 0, taxiV = 0;
  const caption = [
    [0, 'Kerstvakantie. Vroeg in de ochtend vertrekt de hele familie naar het vliegveld...'],
    [5.5, 'Snel, snel! Iedereen in de taxi, we missen het vliegtuig!'],
    [9.5, '...maar ze zijn iemand vergeten.'],
    [12, 'Kevin is helemaal alleen thuis.'],
    [13.6, ''],
    [18, 'En vanavond komen er inbrekers!'],
  ];
  const DUR = 20.5;
  const CLOSE = [13.4, 18]; // close-up on his face with a speech bubble

  // Returns what the camera should look at and the caption to show; done when it is over.
  function update(dt, kev, camAngle) {
    t += dt;
    for (const p of fam) {
      if (t < p.start || p.done) continue;
      p.g.visible = true;
      const w = p.path[0];
      const dx = w.x - p.g.position.x, dz = w.z - p.g.position.z, d = Math.hypot(dx, dz);
      const v = 3.0 * dt;
      if (d <= v) { p.path.shift(); if (!p.path.length) { p.done = true; p.g.visible = false; } }
      else { p.g.position.x += dx / d * v; p.g.position.z += dz / d * v; p.g.rotation.y = Math.atan2(dx, dz); }
      p.phase += dt * 11;
      p.legs[0].rotation.x = Math.sin(p.phase) * 0.6; p.legs[1].rotation.x = -Math.sin(p.phase) * 0.6;
    }
    // everyone in: the taxi drives off
    if (t > 9 && fam.every(p => p.done)) { taxiV = Math.min(14, taxiV + dt * 6); taxi.position.x += taxiV * dt; }
    const cap = caption.filter(c => t >= c[0]).pop()[1];
    const focus = t < 12 ? new THREE.Vector3(Math.min(taxi.position.x, 16 * S), 0, 20 * S) : null; // null: look at Kevin
    const close = t >= CLOSE[0] && t < CLOSE[1];
    faceLight.intensity += ((close ? 6 : 0) - faceLight.intensity) * Math.min(1, dt * 3);
    if (kev) faceLight.position.set(kev.x + Math.sin(camAngle) * 1.2, kev.y + 1.6, kev.z + Math.cos(camAngle) * 1.2);
    const react = close ? Math.min(1, (t - CLOSE[0] - 0.4) / 0.5) : 0;
    const speech = close && t >= CLOSE[0] + 0.9 && kev ? [{ x: kev.x, y: kev.y + 1.45, z: kev.z, text: 'I made my family disappear?!' }] : [];
    return { focus, caption: cap, done: t >= DUR, close, react: Math.max(0, react), speech };
  }
  function dispose() { scene.remove(root); }
  return { update, dispose };
}
