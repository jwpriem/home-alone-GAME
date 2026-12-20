// Snowballs: outside Kevin can throw as many as he likes. A burglar who is hit falls over for a moment.
import * as THREE from 'three';

const SPEED = 17, GRAVITY = 9, LIFE = 1.4, AIM_RANGE = 15, AIM_CONE = 0.5; // rad

export function createSnowballs(scene, colliders) {
  const geo = new THREE.SphereGeometry(0.13, 10, 8);
  const mat = new THREE.MeshStandardMaterial({ color: 0xf4f8ff, roughness: 0.6, emissive: 0x223344, emissiveIntensity: 0.3 });
  const puffGeo = new THREE.SphereGeometry(0.07, 6, 5);
  const balls = [], puffs = [];

  // Throw from Kevin, in the way he faces; it bends toward a burglar inside a narrow cone.
  function toss(k, targets) {
    let dir = k.facing, aim = null, best = AIM_CONE;
    for (const b of targets) {
      if (!b.body.visible || b.state === 'pit' || Math.abs(b.y - k.y) > 2.5) continue;
      const dx = b.x - k.x, dz = b.z - k.z, d = Math.hypot(dx, dz);
      if (d > AIM_RANGE || d < 0.4) continue;
      let diff = Math.atan2(dx, dz) - k.facing;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      if (Math.abs(diff) < best) { best = Math.abs(diff); dir = Math.atan2(dx, dz); aim = { d, dy: b.y + 1.3 - (k.y + 1.4) }; }
    }
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = true;
    const x = k.x + Math.sin(dir) * 0.45, z = k.z + Math.cos(dir) * 0.45, y = k.y + 1.4;
    m.position.set(x, y, z);
    scene.add(m);
    // a slight lob; with a target it is aimed to arrive at chest height
    const t = aim ? aim.d / SPEED : 0.6;
    const vy = aim ? (aim.dy + 0.5 * GRAVITY * t * t) / t : 2.2;
    balls.push({ m, vx: Math.sin(dir) * SPEED, vz: Math.cos(dir) * SPEED, vy, life: LIFE, floorY: k.y });
  }

  function splash(x, y, z) {
    for (let i = 0; i < 7; i++) {
      const p = new THREE.Mesh(puffGeo, mat);
      p.position.set(x, y, z);
      scene.add(p);
      const a = Math.random() * Math.PI * 2;
      puffs.push({ m: p, vx: Math.cos(a) * 2, vz: Math.sin(a) * 2, vy: 1.5 + Math.random() * 2, life: 0.5 });
    }
  }

  const blocked = (x, z, y) => colliders.some(c => (c.wall || c.cover) && Math.abs(floorOf(c) - y) < 2.6 && x > c.minX && x < c.maxX && z > c.minZ && z < c.maxZ);
  let floorOf = () => 0;

  // onHit(b) is called once per burglar that is hit.
  function update(dt, targets, onHit, floorY) {
    floorOf = c => floorY(c.floor);
    for (let i = balls.length - 1; i >= 0; i--) {
      const s = balls[i];
      s.vy -= GRAVITY * dt;
      const p = s.m.position;
      p.x += s.vx * dt; p.y += s.vy * dt; p.z += s.vz * dt;
      s.life -= dt;
      let gone = s.life <= 0 || p.y < s.floorY - 0.5 || (p.y < s.floorY + 0.05 && s.vy < 0) || blocked(p.x, p.z, p.y - 1.2);
      if (!gone) {
        for (const b of targets) {
          if (!b.body.visible || b.state === 'pit') continue;
          if (Math.hypot(b.x - p.x, b.z - p.z) < 0.55 && p.y > b.y && p.y < b.y + 2.1) { onHit(b); gone = true; break; }
        }
      }
      if (gone) { splash(p.x, Math.max(p.y, s.floorY + 0.1), p.z); scene.remove(s.m); balls.splice(i, 1); }
    }
    for (let i = puffs.length - 1; i >= 0; i--) {
      const q = puffs[i];
      q.vy -= GRAVITY * dt;
      q.m.position.x += q.vx * dt; q.m.position.y += q.vy * dt; q.m.position.z += q.vz * dt;
      if ((q.life -= dt) <= 0) { scene.remove(q.m); puffs.splice(i, 1); }
    }
  }

  return { toss, update };
}
