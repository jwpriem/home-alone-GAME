// Kevin: a small boy in a red sweater, built from simple shapes.
import * as THREE from 'three';

const RADIUS = 0.28;
const WALK = 3.2;
const RUN = 5.2;
const TURN = 3.2; // radians per second

export function createKevin(scene) {
  const g = new THREE.Group();
  const m = c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.7 });
  const skin = m(0xf1c7a3), sweater = m(0xc0262d), jeans = m(0x2c3e66), shoe = m(0x2a1d16), hair = m(0xe0b04f);
  const part = (geo, mat, x, y, z, parent = g) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    parent.add(mesh);
    return mesh;
  };
  const limb = (x, y, w, h, d, mat, end, endMat) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, y, 0);
    g.add(pivot);
    part(new THREE.BoxGeometry(w, h, d), mat, 0, -h / 2, 0, pivot);
    if (end) part(new THREE.BoxGeometry(...end), endMat, 0, -h - end[1] / 2 + 0.02, end[2] / 2 - d / 2, pivot);
    return pivot;
  };

  const legL = limb(-0.1, 0.5, 0.15, 0.44, 0.17, jeans, [0.16, 0.08, 0.24], shoe);
  const legR = limb(0.1, 0.5, 0.15, 0.44, 0.17, jeans, [0.16, 0.08, 0.24], shoe);
  part(new THREE.BoxGeometry(0.44, 0.44, 0.26), sweater, 0, 0.72, 0);
  // white zigzag stripe across the sweater
  part(new THREE.BoxGeometry(0.45, 0.05, 0.27), m(0xf6efe2), 0, 0.8, 0);
  const armL = limb(-0.29, 0.92, 0.12, 0.4, 0.13, sweater, [0.11, 0.1, 0.12], skin);
  const armR = limb(0.29, 0.92, 0.12, 0.4, 0.13, sweater, [0.11, 0.1, 0.12], skin);
  const head = new THREE.Group();
  head.position.y = 1.16;
  g.add(head);
  part(new THREE.SphereGeometry(0.2, 16, 12), skin, 0, 0, 0, head);
  const hairCap = part(new THREE.SphereGeometry(0.215, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), hair, 0, 0.02, -0.02, head);
  hairCap.rotation.x = -0.25;
  part(new THREE.SphereGeometry(0.028, 8, 6), m(0x1a1a1a), -0.07, 0.02, 0.18, head);
  part(new THREE.SphereGeometry(0.028, 8, 6), m(0x1a1a1a), 0.07, 0.02, 0.18, head);
  part(new THREE.BoxGeometry(0.08, 0.02, 0.02), m(0x9a3b3b), 0, -0.08, 0.19, head);

  // soft blob shadow so he reads well even in dark corners
  const blob = new THREE.Mesh(new THREE.CircleGeometry(0.32, 20), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.25 }));
  blob.rotation.x = -Math.PI / 2;
  blob.position.y = 0.02;
  g.add(blob);

  scene.add(g);

  let phase = 0;
  const state = { x: 9.3, z: 12.6, facing: Math.PI };

  function collide(x, z, colliders) {
    for (const c of colliders) {
      if (x + RADIUS > c.minX && x - RADIUS < c.maxX && z + RADIUS > c.minZ && z - RADIUS < c.maxZ) return true;
    }
    return false;
  }

  function update(dt, input, colliders) {
    let moving;
    if (input.world) {
      // Camera-relative movement (third/first person): walk in a world direction.
      const { dx, dz } = input.world;
      moving = dx !== 0 || dz !== 0;
      if (moving) {
        const speed = input.run ? RUN : WALK;
        const nx = state.x + dx * speed * dt, nz = state.z + dz * speed * dt;
        if (!collide(nx, state.z, colliders)) state.x = nx;
        if (!collide(state.x, nz, colliders)) state.z = nz;
        phase += dt * (input.run ? 15 : 10);
      } else phase *= 0.85;
      const target = input.face ?? (moving ? Math.atan2(dx, dz) : state.facing);
      let diff = target - state.facing;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      state.facing += diff * Math.min(1, dt * (input.face != null ? 30 : 12));
    } else {
    // Tank controls: turn left/right, walk forward/backward in the facing direction.
    state.facing -= input.turn * TURN * dt;
    moving = input.move !== 0;
    if (moving) {
      const speed = (input.run ? RUN : WALK) * (input.move < 0 ? 0.6 : 1);
      const nx = state.x + Math.sin(state.facing) * input.move * speed * dt;
      const nz = state.z + Math.cos(state.facing) * input.move * speed * dt;
      // resolve per axis so Kevin slides along walls
      if (!collide(nx, state.z, colliders)) state.x = nx;
      if (!collide(state.x, nz, colliders)) state.z = nz;
      phase += dt * (input.run ? 15 : 10) * input.move;
    } else {
      phase *= 0.85;
    }
    }
    const swing = moving ? Math.sin(phase) * 0.7 : 0;
    legL.rotation.x = swing;
    legR.rotation.x = -swing;
    armL.rotation.x = -swing * 0.8;
    armR.rotation.x = swing * 0.8;
    g.position.set(state.x, moving ? Math.abs(Math.sin(phase)) * 0.04 : 0, state.z);
    g.rotation.y = state.facing;
    head.rotation.y = moving ? 0 : Math.sin(performance.now() / 900) * 0.25;
  }

  return { group: g, state, update };
}
