// Grid navigation for the burglars: which cells are walkable, A* paths and line of sight.
const CELL = 0.5;
import { S } from './house.js?v=20261220122341';
const W = Math.ceil(20 * S / CELL) + 1, H = Math.ceil(14 * S / CELL) + 1; // the whole house
const PAD = 0.3; // keep a little distance from walls and furniture

export function createNav(colliders) {
  const open = new Uint8Array(W * H);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const x = (i + 0.5) * CELL, z = (j + 0.5) * CELL;
    // doors do not block the burglars: they break in
    open[j * W + i] = colliders.some(c => !c.door && x > c.minX - PAD && x < c.maxX + PAD && z > c.minZ - PAD && z < c.maxZ + PAD) ? 0 : 1;
  }
  const cellOf = (x, z) => [Math.min(W - 1, Math.max(0, Math.floor(x / CELL))), Math.min(H - 1, Math.max(0, Math.floor(z / CELL)))];
  const walkable = (x, z) => {
    if (x < 0 || z < 0 || x >= W * CELL || z >= H * CELL) return false;
    const [i, j] = cellOf(x, z);
    return open[j * W + i] === 1;
  };

  // Nearest open cell, for targets that sit inside furniture.
  function nearestOpen(i, j) {
    if (open[j * W + i]) return [i, j];
    for (let r = 1; r < 6; r++) for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
      const a = i + di, b = j + dj;
      if (a >= 0 && b >= 0 && a < W && b < H && open[b * W + a]) return [a, b];
    }
    return [i, j];
  }

  function path(x0, z0, x1, z1) {
    const [si, sj] = nearestOpen(...cellOf(x0, z0));
    const [ti, tj] = nearestOpen(...cellOf(x1, z1));
    const start = sj * W + si, goal = tj * W + ti;
    const g = new Float32Array(W * H).fill(Infinity);
    const from = new Int32Array(W * H).fill(-1);
    const done = new Uint8Array(W * H);
    const list = [start];
    g[start] = 0;
    const h = n => Math.hypot((n % W) - ti, Math.floor(n / W) - tj);
    while (list.length) {
      let bi = 0;
      for (let k = 1; k < list.length; k++) if (g[list[k]] + h(list[k]) < g[list[bi]] + h(list[bi])) bi = k;
      const n = list.splice(bi, 1)[0];
      if (n === goal) break;
      if (done[n]) continue;
      done[n] = 1;
      const ni = n % W, nj = Math.floor(n / W);
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue;
        const a = ni + di, b = nj + dj;
        if (a < 0 || b < 0 || a >= W || b >= H) continue;
        const m = b * W + a;
        if (!open[m] || done[m]) continue;
        if (di && dj && (!open[nj * W + a] || !open[b * W + ni])) continue; // no corner cutting
        const cost = g[n] + (di && dj ? 1.414 : 1);
        if (cost < g[m]) { g[m] = cost; from[m] = n; list.push(m); }
      }
    }
    if (from[goal] === -1 && goal !== start) return [];
    const out = [];
    for (let n = goal; n !== -1 && n !== start; n = from[n]) out.push({ x: (n % W + 0.5) * CELL, z: (Math.floor(n / W) + 0.5) * CELL });
    out.reverse();
    // skip waypoints that can be reached in a straight line
    const smooth = [];
    let cx = x0, cz = z0;
    for (let k = 0; k < out.length; k++) {
      const next = out[k + 1];
      if (next && clear(cx, cz, next.x, next.z)) continue;
      smooth.push(out[k]);
      cx = out[k].x; cz = out[k].z;
    }
    return smooth;
  }

  // Can you walk or look from a to b without hitting a wall or furniture?
  function clear(x0, z0, x1, z1) {
    const d = Math.hypot(x1 - x0, z1 - z0);
    const steps = Math.ceil(d / 0.2);
    for (let k = 1; k < steps; k++) {
      const t = k / steps;
      if (!walkable(x0 + (x1 - x0) * t, z0 + (z1 - z0) * t)) return false;
    }
    return true;
  }

  function randomPoint() {
    for (;;) {
      const i = Math.floor(Math.random() * W), j = Math.floor(Math.random() * H);
      if (open[j * W + i]) return { x: (i + 0.5) * CELL, z: (j + 0.5) * CELL };
    }
  }

  // Sight: only walls block the view (not furniture), on a finer grid.
  const SC = 0.25, SW = Math.ceil(20 * S / SC) + 2, SH = Math.ceil(14 * S / SC) + 2;
  const seeThrough = new Uint8Array(SW * SH).fill(1);
  for (const c of colliders) {
    if (!c.wall) continue;
    for (let j = Math.max(0, Math.floor(c.minZ / SC)); j <= Math.min(SH - 1, Math.floor(c.maxZ / SC)); j++)
      for (let i = Math.max(0, Math.floor(c.minX / SC)); i <= Math.min(SW - 1, Math.floor(c.maxX / SC)); i++) seeThrough[j * SW + i] = 0;
  }
  const see = (x, z) => x >= 0 && z >= 0 && x < SW * SC && z < SH * SC && seeThrough[Math.floor(z / SC) * SW + Math.floor(x / SC)] === 1;

  // How far can you look from (x, z) in direction angle before a wall?
  function sightDist(x, z, angle, range) {
    const dx = Math.sin(angle), dz = Math.cos(angle);
    for (let d = 0.15; d < range; d += 0.15) if (!see(x + dx * d, z + dz * d)) return d;
    return range;
  }
  function sightClear(x0, z0, x1, z1) {
    const d = Math.hypot(x1 - x0, z1 - z0);
    return sightDist(x0, z0, Math.atan2(x1 - x0, z1 - z0), d) >= d - 0.01;
  }

  return { path, clear, walkable, randomPoint, sightDist, sightClear };
}
