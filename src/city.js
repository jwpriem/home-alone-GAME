// Level 5, the chase through the city: things the boy can tip over behind him (some in a row,
// so one pushes over the next), luggage carts to race on, the slippery ice rink and the taxi.
import * as THREE from 'three';
import { S } from './house.js?v=20261223134635';
import { buildTaxi } from './intro.js?v=20261223134635';

const std = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, ...o });
const glowMat = (c, k = 3) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) });

// What can be tipped over: [type, x, z, direction it falls in degrees (0 = south, 90 = east), chain]
// Things in the same chain push each other over, one after the other.
const TIPS = [
  ['tree', 15.5, 21.4, 0, 'a'], ['tree', 17.0, 21.4, 0, 'a'], ['tree', 18.5, 21.4, 0, 'a'], ['tree', 20.0, 21.4, 0, 'a'],
  ['crates', 2.5, 27.8, 90, null], ['stand', 28.6, 18.2, 270, null],
  ['crates', 22.7, 31.2, 90, 'b'], ['crates', 22.7, 33.2, 90, 'b'],
  ['ladder', 31.3, 36.5, 270, null],
  ['bin', 22.7, 40.2, 90, 'c'], ['bin', 22.7, 41.4, 90, 'c'], ['bin', 22.7, 42.6, 90, 'c'],
  ['snowman', 26.5, 47.5, 270, null],
  ['bin', 20.4, 50.6, 270, 'd'], ['bin', 20.4, 52.0, 270, 'd'], ['bin', 20.4, 53.4, 270, 'd'],
  ['tree', 3.5, 55.5, 90, 'e'], ['tree', 3.5, 57.0, 90, 'e'],
  ['snowman', 9.0, 58.5, 180, null],
  ['stand', 9.2, 63.6, 270, null], ['crates', -2.5, 63.2, 90, null],
];
const LEN = { tree: 2.4, crates: 2.1, bin: 1.2, snowman: 1.7, ladder: 3.0, stand: 1.9 };
const CARTS = [[12.6, 17.8, 0.3], [25.2, 45.8, 1.4], [14.5, 60.6, 0]];

function buildTip(type) {
  const pivot = new THREE.Group();
  const add = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; pivot.add(o); return o; };
  if (type === 'tree') {
    const needle = std(0x1d4a32, { roughness: 0.85 }), snow = std(0xf1f5fb, { roughness: 0.9 });
    add(new THREE.CylinderGeometry(0.28, 0.32, 0.2, 10), std(0x8e1f26), 0, 0.1, 0);
    add(new THREE.CylinderGeometry(0.06, 0.08, 0.5, 8), std(0x4a3222), 0, 0.4, 0);
    [[0.75, 0.9, 0.55], [0.58, 0.8, 1.15], [0.4, 0.7, 1.7]].forEach(([r, h, y]) => { add(new THREE.ConeGeometry(r, h, 10), needle, 0, y + h / 2 - 0.2, 0); add(new THREE.ConeGeometry(r * 0.7, h * 0.3, 10), snow, 0, y + h - 0.32, 0); });
    add(new THREE.SphereGeometry(0.08, 8, 6), std(0xf2c12e, { emissive: 0xf2a020, emissiveIntensity: 1 }), 0, 2.25, 0);
  } else if (type === 'crates') {
    const wood = std(0xa87a48, { roughness: 0.8 }), dark = std(0x7a5430);
    [[0, 0.35, 0, 0.1], [0.04, 1.05, 0.03, -0.12], [-0.03, 1.72, -0.02, 0.2]].forEach(([x, y, z, r]) => {
      const c = add(new THREE.BoxGeometry(0.7, 0.66, 0.7), wood, x, y, z); c.rotation.y = r;
      const band = add(new THREE.BoxGeometry(0.72, 0.08, 0.72), dark, x, y + 0.2, z); band.rotation.y = r;
    });
    add(new THREE.SphereGeometry(0.12, 8, 6), std(0xff7a1a), 0.12, 2.1, 0.05); // oranges on top
    add(new THREE.SphereGeometry(0.12, 8, 6), std(0xff7a1a), -0.1, 2.1, -0.08);
  } else if (type === 'bin') {
    add(new THREE.CylinderGeometry(0.3, 0.26, 0.95, 12), std(0x2c5a3c, { roughness: 0.5 }), 0, 0.48, 0);
    add(new THREE.CylinderGeometry(0.33, 0.33, 0.08, 12), std(0x1f4a35), 0, 0.98, 0);
    add(new THREE.SphereGeometry(0.2, 8, 6), std(0xf1f5fb, { roughness: 0.9 }), 0, 1.05, 0).scale.y = 0.4;
  } else if (type === 'snowman') {
    const snow = std(0xf4f7fc, { roughness: 0.9 });
    add(new THREE.SphereGeometry(0.42, 14, 10), snow, 0, 0.4, 0);
    add(new THREE.SphereGeometry(0.31, 14, 10), snow, 0, 1.0, 0);
    add(new THREE.SphereGeometry(0.22, 14, 10), snow, 0, 1.45, 0);
    add(new THREE.ConeGeometry(0.05, 0.22, 8), std(0xff7a1a), 0, 1.46, 0.3).rotation.x = Math.PI / 2;
    add(new THREE.CylinderGeometry(0.15, 0.17, 0.25, 12), std(0x1b1b1b), 0, 1.72, 0);
    add(new THREE.TorusGeometry(0.24, 0.06, 6, 14), std(0x8e1f26), 0, 1.25, 0).rotation.x = Math.PI / 2;
  } else if (type === 'ladder') {
    const metal = std(0xc9ccd2, { metalness: 0.6, roughness: 0.35 });
    [-0.22, 0.22].forEach(x => add(new THREE.BoxGeometry(0.06, 3.0, 0.06), metal, x, 1.5, 0));
    for (let y = 0.3; y < 3; y += 0.4) add(new THREE.BoxGeometry(0.44, 0.04, 0.05), metal, 0, y, 0);
    add(new THREE.CylinderGeometry(0.14, 0.14, 0.24, 10), std(0x2f6fb3), 0, 3.1, 0);
  } else { // a newspaper stand with a big Christmas sale board on top
    add(new THREE.BoxGeometry(0.7, 1.1, 0.5), std(0x2f4f8a, { roughness: 0.4 }), 0, 0.55, 0);
    add(new THREE.BoxGeometry(0.05, 0.8, 0.05), std(0x1b1b1b), 0, 1.4, 0);
    const c = document.createElement('canvas'); c.width = 128; c.height = 64;
    const x = c.getContext('2d'); x.fillStyle = '#c0262d'; x.fillRect(0, 0, 128, 64); x.fillStyle = '#fff6c8'; x.font = '900 26px Nunito, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('KERST', 64, 22); x.fillText('UITVERKOOP', 64, 46);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    add(new THREE.BoxGeometry(1.0, 0.5, 0.05), new THREE.MeshStandardMaterial({ map: t }), 0, 1.9, 0);
  }
  return pivot;
}

export function buildCart() {
  const g = new THREE.Group();
  const gold = std(0xd9a750, { metalness: 0.9, roughness: 0.3 });
  const add = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; };
  add(new THREE.BoxGeometry(0.6, 0.06, 1.1), gold, 0, 0.21, 0);
  for (const [x, z] of [[-0.25, -0.5], [0.25, -0.5], [-0.25, 0.5], [0.25, 0.5]]) add(new THREE.CylinderGeometry(0.02, 0.02, 1.5, 6), gold, x, 0.95, z);
  add(new THREE.BoxGeometry(0.03, 0.03, 1.04), gold, 0, 1.7, 0);
  for (const [x, z] of [[-0.25, -0.45], [0.25, -0.45], [-0.25, 0.45], [0.25, 0.45]]) add(new THREE.CylinderGeometry(0.07, 0.07, 0.04, 10), std(0x1b1b1b), x, 0.07, z).rotation.z = Math.PI / 2;
  add(new THREE.BoxGeometry(0.42, 0.45, 0.7), std(0x8e1f26, { roughness: 0.4 }), 0, 0.47, -0.1);
  add(new THREE.BoxGeometry(0.36, 0.35, 0.5), std(0x2f4f8a, { roughness: 0.4 }), 0, 0.87, 0.12);
  return g;
}

export function createCity(scene, house) {
  const C = house.city;
  const root = new THREE.Group();
  scene.add(root);

  const tips = TIPS.map(([type, x, z, deg, chain]) => {
    const outer = new THREE.Group();
    const a = deg * Math.PI / 180;
    outer.position.set(x * S, 0, z * S);
    outer.rotation.y = a; // local +z points the way it falls
    const pivot = buildTip(type);
    outer.add(pivot);
    root.add(outer);
    // a glowing ring on the ground shows what you can push over
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.62, 28), new THREE.MeshBasicMaterial({ color: 0xffd34d, transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.position.set(x * S, 0.03, z * S);
    root.add(ring);
    return { type, x: x * S, z: z * S, dx: Math.sin(a), dz: Math.cos(a), len: LEN[type], chain, pivot, ring, state: 'up', t: 0, delay: 0, hit: new Set() };
  });

  const carts = CARTS.map(([x, z, r]) => {
    const g = buildCart();
    g.position.set(x * S, 0, z * S); g.rotation.y = r;
    root.add(g);
    return { g, x: x * S, z: z * S, cool: 0 };
  });
  // the cart stuck in the revolving door: it holds Sjaak and Dirk back until the chase starts
  const jam = buildCart();
  jam.position.set(9.3 * S, 0, 14.2 * S); jam.rotation.set(0, Math.PI / 2 + 0.5, 0.12);
  root.add(jam);

  const taxi = buildTaxi();
  taxi.visible = false;
  root.add(taxi);
  let taxiT = -1; // < 0: not called yet; 0..1 driving in; 1: waiting at the stand

  let ride = null;
  const near = k => {
    const cart = carts.find(c => c.cool <= 0 && Math.hypot(c.x - k.x, c.z - k.z) < 1.4);
    if (cart) return { cart };
    const tip = tips.filter(p => p.state === 'up').map(p => ({ p, d: Math.hypot(p.x - k.x, p.z - k.z) })).sort((a, b) => a.d - b.d)[0];
    if (tip && tip.d < 1.7) return { tip: tip.p };
    return null;
  };

  function tipOver(p, delay = 0) {
    if (p.state !== 'up') return;
    p.state = 'falling'; p.t = -delay; p.ring.visible = false;
    // the rest of its row goes over too, one after the other
    if (p.chain) tips.filter(q => q.chain === p.chain && q.state === 'up').sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z)).forEach((q, i) => tipOver(q, delay + 0.22 * (i + 1)));
  }

  // Kevin presses E: hop on a cart or push something over. Returns a word to show, or null.
  function action(k, night) {
    if (ride) return null;
    const n = near(k);
    if (!n) return null;
    if (n.cart) {
      ride = { cart: n.cart, t: 0, hit: new Set() };
      return 'cart';
    }
    if (!night) return 'wait';
    tipOver(n.tip);
    return n.tip.chain ? 'chain' : 'tip';
  }

  const inRink = (x, z) => ((x - C.rink.x) / C.rink.rx) ** 2 + ((z - C.rink.z) / C.rink.rz) ** 2 < 1;

  // ctx: { kevin, burglars, night, onKnock(b, kind, word), onTaxi() }
  function update(dt, t, ctx) {
    const k = ctx.kevin;
    // things falling over: they knock over whoever is in the way
    for (const p of tips) {
      if (p.state !== 'falling') continue;
      p.t += dt;
      if (p.t < 0) continue;
      const u = Math.min(1, p.t / 0.55);
      p.pivot.rotation.x = (Math.PI / 2 - 0.04) * u * u;
      if (u > 0.6 && ctx.night) for (const b of ctx.burglars.list) {
        if (p.hit.has(b) || !b.body.visible) continue;
        const along = (b.x - p.x) * p.dx + (b.z - p.z) * p.dz, side = Math.abs((b.x - p.x) * p.dz - (b.z - p.z) * p.dx);
        if (along > -0.4 && along < p.len + 0.5 && side < 0.85) { p.hit.add(b); if (ctx.burglars.knock(b, 'tip')) ctx.onKnock(b, 'tip', ['BOEM!', 'KRAK!', 'PATS!'][Math.floor(Math.random() * 3)]); }
      }
      if (u >= 1) { p.state = 'down'; ctx.onLand?.(p); }
    }
    for (const p of tips) if (p.state === 'up') { p.ring.material.opacity = 0.3 + 0.25 * Math.sin(t * 4 + p.x); p.ring.visible = ctx.night || ctx.prep; }

    // racing on a luggage cart
    k.boost = 1;
    for (const c of carts) c.cool = Math.max(0, c.cool - dt);
    if (ride) {
      ride.t += dt;
      k.boost = 1.8;
      const c = ride.cart;
      c.x = k.x + Math.sin(k.facing) * 0.55; c.z = k.z + Math.cos(k.facing) * 0.55;
      c.g.position.set(c.x, 0, c.z); c.g.rotation.set(0, k.facing, 0);
      if (ctx.night) for (const b of ctx.burglars.list) {
        if (ride.hit.has(b) || !b.body.visible || Math.hypot(b.x - c.x, b.z - c.z) > 1.0) continue;
        ride.hit.add(b);
        if (ctx.burglars.knock(b, 'cart')) ctx.onKnock(b, 'cart', 'BAGAGE!');
      }
      if (ride.t > 5) { c.cool = 6; ride = null; ctx.onRideEnd?.(); }
    }

    // the ice rink: he slides, and they slip
    k.slip = inRink(k.x, k.z);
    if (ctx.night) for (const b of ctx.burglars.list) {
      b.rinkCool = Math.max(0, (b.rinkCool || 0) - dt);
      if (b.state !== 'chase' || b.rinkCool > 0 || !inRink(b.x, b.z)) continue;
      if (Math.random() < dt * 1.4) { b.rinkCool = 4; if (ctx.burglars.knock(b, 'rink')) ctx.onKnock(b, 'rink', 'SLIP!'); }
    }

    // the cart stuck in the revolving door, until they break out
    jam.visible = !ctx.night;

    // the taxi drives onto the square and waits
    if (taxiT >= 0) {
      taxiT = Math.min(1, taxiT + dt / 4);
      const e = 1 - (1 - taxiT) ** 2;
      taxi.position.set(C.from.x + (C.taxi.x - C.from.x) * e, 0, C.taxi.z);
      if (taxiT >= 1 && ctx.night && Math.hypot(k.x - C.taxi.x, k.z - C.taxi.z) < 2.8) ctx.onTaxi();
    }
  }

  function callTaxi() { taxiT = 0; taxi.visible = true; taxi.position.set(C.from.x, 0, C.taxi.z); }

  return {
    update, action, near: k => (ride ? null : near(k)), callTaxi, inRink,
    get riding() { return !!ride; },
    get taxiHere() { return taxiT >= 1; },
    taxi: C.taxi, rink: C.rink, tips, carts, jam,
  };
}
