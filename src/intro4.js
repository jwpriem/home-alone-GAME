// Level 4 intro, a year later: the whole family takes the train to the big city. In the busy
// station the boy stops at a toy shop window... and the train leaves without him. That night,
// in the lobby of Grand Hotel Poolster, he overhears Sjaak and Dirk planning their next job.
import * as THREE from 'three';
import { S } from './house.js?v=20261223132543';
import { person } from './intro.js?v=20261223132543';

const mat = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, ...o });
const glowMat = (c, k = 3) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) });
function sign(text, w, h, bg, fg, font) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d'); x.fillStyle = bg; x.fillRect(0, 0, w, h); x.fillStyle = fg; x.font = font; x.textAlign = 'center'; x.textBaseline = 'middle';
  text.split('\n').forEach((line, i, all) => x.fillText(line, w / 2, h / 2 + (i - (all.length - 1) / 2) * h / all.length));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 1.1 });
}

// The station, far away from the hotel (the camera simply looks over there).
const OX = -170, OZ = 7;
function buildStation(root) {
  const add = (geo, m, x, y, z, ry = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(OX + x, y, OZ + z); o.rotation.y = ry; root.add(o); return o; };
  const fl = add(new THREE.PlaneGeometry(46, 26), mat(0x9a948c, { roughness: 0.85 }), 0, 0.01, -1);
  fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true;
  const line = add(new THREE.PlaneGeometry(46, 0.25), mat(0xf2c12e), 0, 0.02, -4.9); line.rotation.x = -Math.PI / 2;
  const track = add(new THREE.PlaneGeometry(46, 3.6), mat(0x3a3530, { roughness: 1 }), 0, -0.3, -7); track.rotation.x = -Math.PI / 2;
  // the back wall with tall arched windows, a big clock and garlands
  add(new THREE.BoxGeometry(46, 11, 0.6), mat(0xd8cdb8, { roughness: 0.9 }), 0, 5.5, -9.4);
  for (let i = -2; i <= 2; i++) {
    add(new THREE.PlaneGeometry(4.2, 5.5), glowMat(0xffe2a8, 1.4), i * 8.5, 5.2, -9.08);
    add(new THREE.CircleGeometry(2.1, 24, 0, Math.PI), glowMat(0xffe2a8, 1.4), i * 8.5, 7.95, -9.08);
  }
  add(new THREE.CylinderGeometry(1.3, 1.3, 0.2, 32), mat(0xf6efe2), 0, 9.3, -8.9).rotation.x = Math.PI / 2;
  add(new THREE.TorusGeometry(1.3, 0.08, 8, 32), mat(0xd9a750, { metalness: 0.8, roughness: 0.3 }), 0, 9.3, -8.78);
  add(new THREE.BoxGeometry(0.06, 0.9, 0.04), mat(0x1b1b1b), 0, 9.6, -8.74);
  add(new THREE.BoxGeometry(0.6, 0.06, 0.04), mat(0x1b1b1b), 0.25, 9.3, -8.74);
  for (let i = 0; i < 22; i++) add(new THREE.SphereGeometry(0.16, 8, 6), mat(0x1d5a3a), -21 + i * 2, 3.0 - Math.sin(i * 1.4) * 0.2, -9.0);
  // pillars, a departure board and benches
  for (const x of [-14, -5, 5, 14]) { add(new THREE.CylinderGeometry(0.35, 0.4, 7, 14), mat(0xcfc4ae), x, 3.5, -3.6); }
  add(new THREE.BoxGeometry(4.2, 1.3, 0.25), sign('VERTREK\n09:15  NOORDERSTAD  SPOOR 3', 512, 160, '#14181f', '#ffd34d', '800 34px monospace'), 9.5, 4.6, -3.6);
  for (const [x, z] of [[-9, 3.5], [3, 5.5], [12, 3.5]]) { add(new THREE.BoxGeometry(2.4, 0.45, 0.6), mat(0x5a3a20), x, 0.45, z); add(new THREE.BoxGeometry(2.4, 0.5, 0.1), mat(0x5a3a20), x, 0.85, z + 0.3); }
  // the toy shop window on the west side, glowing and full of toys
  add(new THREE.BoxGeometry(0.5, 4.2, 6), mat(0x7a2a2a), -12.3, 2.1, 1.5);
  add(new THREE.PlaneGeometry(4.6, 2.4), glowMat(0xfff0c8, 1.3), -12.02, 1.9, 1.5, Math.PI / 2);
  add(new THREE.BoxGeometry(0.3, 0.6, 5.2), sign('SPEELGOED', 512, 80, '#7a2a2a', '#ffe27a', '900 52px Nunito, sans-serif'), -12.0, 3.6, 1.5);
  [[0xd23b3b, -0.2, 0.9, 0.4], [0x2f6fb3, 0.2, 1.7, 0.5], [0x3aa15a, -0.15, 2.3, 0.35], [0xf2a93b, 0.1, 0.6, 0.45], [0xff7ae0, -0.1, 1.2, 0.3]].forEach(([c, dz, z, s]) => add(new THREE.BoxGeometry(s, s, s), mat(c), -11.7, 0.75 + s / 2, z - 0.5 + dz));
  const tl = new THREE.PointLight(0xffd9a0, 18, 12, 1.6); tl.position.set(OX - 10.5, 2.4, OZ + 1.5); root.add(tl);
  const hl = new THREE.PointLight(0xffe8c8, 26, 30, 1.2); hl.position.set(OX + 2, 6, OZ - 1); root.add(hl);
  // the train: three carriages along the platform
  const train = new THREE.Group(); train.position.set(OX, 0, OZ - 7); root.add(train);
  for (let i = 0; i < 3; i++) {
    const c = new THREE.Group(); c.position.x = -10 + i * 9.6; train.add(c);
    const body = new THREE.Mesh(new THREE.BoxGeometry(9.2, 2.8, 2.8), mat(0x1f3f6a, { roughness: 0.35, metalness: 0.3 })); body.position.y = 1.8; c.add(body);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(9.22, 0.25, 2.82), mat(0xf6efe2)); stripe.position.y = 1.0; c.add(stripe);
    const win = new THREE.Mesh(new THREE.BoxGeometry(8.4, 0.7, 2.84), glowMat(0xffe2a8, 1.2)); win.position.y = 2.4; c.add(win);
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.0, 2.2, 2.86), mat(0xc0262d)); door.position.set(1.5, 1.6, 0); c.add(door);
  }
  return { train };
}

export function createIntro4(scene, { kevin, burglars }) {
  const root = new THREE.Group();
  scene.add(root);
  const { train } = buildStation(root);
  const P = (x, z) => ({ x: OX + x, z: OZ + z });

  // the family walks to the train; the crowd streams past in both directions
  const fam = [
    { coat: 0x2f4f8a, hat: 0x1d1d22, scale: 1.12 }, { coat: 0x8e1f26, hair: 0x5a3a20, scale: 1.05, bag: 0x2f4f8a },
    { coat: 0x3a6a4a, hair: 0x7a5a30, scale: 0.85, bag: 0xf2a93b }, { coat: 0xb05a2a, hair: 0x3a2a1a, scale: 0.9, bag: 0x3a4a6a },
    { coat: 0x6a3a7a, hair: 0xa07040, scale: 0.78, bag: 0xd23b3b }, { coat: 0x5a5236, hat: 0x8e1f26, scale: 1.0, bag: 0x6b4a2e },
  ].map((d, i) => {
    const p = person(d);
    const s = P(14 + (i % 3) * 0.8, 3.2 + Math.floor(i / 3) * 0.9);
    p.g.position.set(s.x, 0, s.z);
    root.add(p.g);
    return { ...p, path: [P(4 - i * 0.3, 2.0 + (i % 2) * 0.7), P(-1.5 + (i % 3) * 0.7, -4.4)], speed: 2.0, phase: i, done: false };
  });
  const crowd = [];
  for (let i = 0; i < 16; i++) {
    const p = person({ coat: [0x4a4a52, 0x6a3a2a, 0x2a4a6a, 0x5a5a3a, 0x7a2a4a, 0x3a5a5a][i % 6], hair: [0x2a1a10, 0x8a6a40, 0x4a3020][i % 3], hat: i % 4 === 0 ? 0x1d1d22 : null, scale: 0.95 + (i % 3) * 0.07, bag: [0x8e1f26, 0x2f4f8a, 0x5a3a20][i % 3] });
    const dir = i % 2 ? 1 : -1;
    const c = { ...p, dir, z: OZ - 3 + (i * 0.53) % 8, x: OX - 11 + (i * 7.3) % 33, speed: 1.3 + (i % 5) * 0.2, phase: i };
    p.g.position.set(c.x, 0, c.z);
    root.add(p.g);
    crowd.push(c);
  }
  const walkLegs = (p, dt, v) => { p.phase += dt * v * 4; p.legs[0].rotation.x = Math.sin(p.phase) * 0.6; p.legs[1].rotation.x = -Math.sin(p.phase) * 0.6; };

  // the boy: behind the family, then he stops at the toy shop window
  const k = kevin.state;
  const kStart = P(15.5, 4.6), kWin = P(-10.6, 1.6);
  Object.assign(k, { x: kStart.x, z: kStart.z, y: 0, floor: 0, facing: -Math.PI / 2 });
  const [sjaak, dirk] = burglars.list;

  let t = 0, trainV = 0, cut = false;
  const caption = [
    [0, 'Een jaar later...'],
    [3, 'Kerstvakantie! Deze keer gaat de hele familie met de trein naar de grote stad.'],
    [7, 'Maar op het drukke station blijft er eentje even staan bij de etalage...'],
    [11.2, ''],
    [15.3, 'Helemaal alleen in de grote stad. Gelukkig is daar Grand Hotel Poolster.'],
    [17.6, 'Die avond, in de lobby van het hotel...'],
    [19.6, ''],
    [27, 'Ze hebben hem gezien! Ze halen hun spullen en komen hem zoeken. Zet snel je vallen!'],
  ];
  const DUR = 31;
  const CLOSE = [11.4, 15.2];
  const LOBBY = 17.4;

  function update(dt) {
    t += dt;
    // the station
    for (const p of fam) {
      if (p.done) continue;
      const w = p.path[0], dx = w.x - p.g.position.x, dz = w.z - p.g.position.z, d = Math.hypot(dx, dz), v = p.speed * dt;
      if (d <= v) { p.path.shift(); if (!p.path.length) { p.done = true; p.g.visible = false; } }
      else { p.g.position.x += dx / d * v; p.g.position.z += dz / d * v; p.g.rotation.y = Math.atan2(dx, dz); }
      walkLegs(p, dt, p.speed);
    }
    for (const c of crowd) {
      c.x += c.dir * c.speed * dt;
      if (c.x > OX + 22) c.x = OX - 11; if (c.x < OX - 11) c.x = OX + 22;
      c.g.position.set(c.x, 0, c.z);
      c.g.visible = !(t > CLOSE[0] - 0.5 && t < CLOSE[1]) || Math.hypot(c.x - k.x, c.z - k.z) > 6; // keep the close-up clear
      c.g.rotation.y = c.dir * Math.PI / 2;
      walkLegs(c, dt, c.speed);
    }
    if (t > 9.5 && fam.every(p => p.done)) { trainV = Math.min(9, trainV + dt * 2.5); train.position.x += trainV * dt; }
    if (!cut && t < LOBBY) {
      // he walks with them at first, then drifts to the shop window
      const target = t < 3.2 ? P(5, 3.4) : kWin;
      const dx = target.x - k.x, dz = target.z - k.z, d = Math.hypot(dx, dz);
      if (d > 0.1) { const v = Math.min(d, 2.4 * dt); k.x += dx / d * v; k.z += dz / d * v; k.facing = Math.atan2(dx, dz); }
      else if (t < 10.8) k.facing = -Math.PI / 2; // looking at the toys
    }
    // the cut to the hotel lobby: he hides behind the sofa, Sjaak and Dirk talk at the reception desk
    if (!cut && t >= LOBBY) {
      cut = true;
      Object.assign(k, { x: 8.2 * S, z: 11.5 * S, y: 0, floor: 0, facing: Math.PI });
      for (const [b, x, z, f] of [[sjaak, 8.6, 6.3, -Math.PI / 2], [dirk, 7.2, 6.4, Math.PI / 2]]) {
        Object.assign(b, { x: x * S, z: z * S, y: 0, floor: 0, facing: f });
        b.body.visible = true; b.g.visible = true;
        b.body.position.set(b.x, 0, b.z); b.body.rotation.set(0, f, 0);
      }
    }
    if (cut) {
      // when they notice him they both turn his way
      if (t > 24.2) for (const b of [sjaak, dirk]) { const a = Math.atan2(k.x - b.x, k.z - b.z); b.facing += (a - b.facing) * Math.min(1, dt * 6); b.body.rotation.y = b.facing; }
      sjaak.armR.rotation.x = t > 19.8 && t < 22.2 ? -1.2 + Math.sin(t * 6) * 0.3 : t > 24.4 ? -1.5 : 0; // pointing
      dirk.armL.rotation.x = t > 22.2 && t < 24.2 ? -0.9 + Math.sin(t * 5) * 0.4 : 0;
    }
    const speech = [];
    const head = (b, h = 2.15) => ({ x: b.x, y: b.y + h * b.scale, z: b.z });
    if (cut && t > 19.8 && t < 22.2) speech.push({ ...head(sjaak), text: 'Op kerstavond halen we de kerstpot van het Stadstheater leeg!' });
    if (cut && t > 22.2 && t < 24.2) speech.push({ ...head(dirk), text: 'Al dat geld... helemaal voor ons!' });
    if (cut && t > 24.4 && t < 27) speech.push({ ...head(sjaak), text: 'Hé... dat joch ken ik!' });
    if (cut && t > 25.6 && t < 27) speech.push({ x: k.x, y: k.y + 1.5, z: k.z, text: 'Oeps...' });
    const close = t >= CLOSE[0] && t < CLOSE[1];
    const react = close ? Math.max(0, Math.min(1, (t - CLOSE[0] - 0.4) / 0.5)) : 0;
    if (close && t >= CLOSE[0] + 0.9) speech.push({ x: k.x, y: k.y + 1.45, z: k.z, text: 'Waar is iedereen?!' });
    const cap = caption.filter(c => t >= c[0]).pop()[1];
    let focus = null, zoom = 11;
    if (t < 3.5) { focus = new THREE.Vector3(OX + 9, 0, OZ + 1); zoom = 15; }
    else if (t < 11.2) { focus = new THREE.Vector3(t < 9 ? (k.x + OX - 3) / 2 : OX - 4, 0, OZ); zoom = 15; }
    else if (!close && !cut) { focus = new THREE.Vector3(OX - 6, 0, OZ - 1); zoom = 15; }
    else if (cut) { focus = new THREE.Vector3(8.0 * S, 0.8, 9.0 * S); zoom = 9; }
    return { focus, zoom, caption: cap, done: t >= DUR, close, react, speech, snap: t >= LOBBY && t < LOBBY + 0.1 };
  }
  function dispose() {
    scene.remove(root);
    root.traverse(o => { if (o.isLight) o.dispose?.(); });
    burglars.reset();
    for (const b of burglars.list) { b.armR.rotation.x = 0; b.armL.rotation.x = 0; }
  }
  return { update, dispose };
}
