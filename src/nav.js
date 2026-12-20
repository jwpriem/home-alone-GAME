// Grid navigation for the burglars on both floors: which cells are walkable,
// A* paths (also up and down the staircase) and line of sight.
import { S, onStairs, rampY, FLOOR_Y } from './house.js?v=20261220140352';

const CELL = 0.5;
const W = Math.ceil(20 * S / CELL) + 1, H = Math.ceil(14 * S / CELL) + 1; // the whole house
const N = W * H;
const PAD = 0.3; // keep a little distance from walls and furniture
const HALF = FLOOR_Y / 2;

export function createNav(colliders) {
  // open[f * N + cell]: walkable on floor f; hgt: the floor height there.
  // Cells on the staircase belong to the floor whose half of the stairs they are on.
  const open = new Uint8Array(N * 2);
  const hgt = new Float32Array(N * 2);
  for (let f = 0; f < 2; f++) for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const x = (i + 0.5) * CELL, z = (j + 0.5) * CELL, n = f * N + j * W + i;
    let y = f * FLOOR_Y;
    if (onStairs(x, z)) {
      y = rampY(z);
      if ((y >= HALF ? 1 : 0) !== f) continue;
    }
    hgt[n] = y;
    // doors do not block the burglars: they break in
    open[n] = colliders.some(c => c.floor === f && !c.door && x > c.minX - PAD && x < c.maxX + PAD && z > c.minZ - PAD && z < c.maxZ + PAD) ? 0 : 1;
  }
  const cellOf = (x, z) => [Math.min(W - 1, Math.max(0, Math.floor(x / CELL))), Math.min(H - 1, Math.max(0, Math.floor(z / CELL)))];
  const walkable = (x, z, f = 0) => {
    if (x < 0 || z < 0 || x >= W * CELL || z >= H * CELL) return false;
    const [i, j] = cellOf(x, z);
    return open[f * N + j * W + i] === 1;
  };
  // Which floor a point belongs to, given the floor you were on.
  const floorOf = (x, z, f) => (onStairs(x, z) ? (rampY(z) >= HALF ? 1 : 0) : f);

  // Nearest open cell, for targets that sit inside furniture.
  function nearestOpen(f, i, j) {
    if (open[f * N + j * W + i]) return f * N + j * W + i;
    for (let r = 1; r < 6; r++) for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
      const a = i + di, b = j + dj;
      if (a >= 0 && b >= 0 && a < W && b < H && open[f * N + b * W + a]) return f * N + b * W + a;
    }
    return f * N + j * W + i;
  }
  const point = n => { const c = n % N; return { x: (c % W + 0.5) * CELL, z: (Math.floor(c / W) + 0.5) * CELL, floor: n >= N ? 1 : 0 }; };

  // A path from (x0, z0) on floor f0 to (x1, z1) on floor f1. Waypoints carry their floor.
  function path(x0, z0, x1, z1, f0 = 0, f1 = f0) {
    const start = nearestOpen(floorOf(x0, z0, f0), ...cellOf(x0, z0));
    const goal = nearestOpen(floorOf(x1, z1, f1), ...cellOf(x1, z1));
    const g = new Float32Array(N * 2).fill(Infinity);
    const from = new Int32Array(N * 2).fill(-1);
    const done = new Uint8Array(N * 2);
    const list = [start];
    g[start] = 0;
    const gc = goal % N, ti = gc % W, tj = Math.floor(gc / W);
    const h = n => { const c = n % N; return Math.hypot((c % W) - ti, Math.floor(c / W) - tj); };
    while (list.length) {
      let bi = 0;
      for (let k = 1; k < list.length; k++) if (g[list[k]] + h(list[k]) < g[list[bi]] + h(list[bi])) bi = k;
      const n = list.splice(bi, 1)[0];
      if (n === goal) break;
      if (done[n]) continue;
      done[n] = 1;
      const f = n >= N ? 1 : 0, c = n % N, ni = c % W, nj = Math.floor(c / W);
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue;
        const a = ni + di, b = nj + dj;
        if (a < 0 || b < 0 || a >= W || b >= H) continue;
        // same floor, or across the middle of the staircase to the other floor
        for (const f2 of [f, 1 - f]) {
          const m = f2 * N + b * W + a;
          if (!open[m] || done[m] || Math.abs(hgt[m] - hgt[n]) > 0.6) continue;
          if (di && dj && (!open[f2 * N + nj * W + a] || !open[f2 * N + b * W + ni])) continue; // no corner cutting
          const cost = g[n] + (di && dj ? 1.414 : 1);
          if (cost < g[m]) { g[m] = cost; from[m] = n; list.push(m); }
        }
      }
    }
    if (from[goal] === -1 && goal !== start) return [];
    const out = [];
    for (let n = goal; n !== -1 && n !== start; n = from[n]) out.push(point(n));
    out.reverse();
    // skip waypoints that can be reached in a straight line on the same floor
    const smooth = [];
    let cx = x0, cz = z0, cf = floorOf(x0, z0, f0);
    for (let k = 0; k < out.length; k++) {
      const next = out[k + 1];
      if (next && next.floor === cf && out[k].floor === cf && !onStairs(next.x, next.z) && !onStairs(cx, cz) && clear(cx, cz, next.x, next.z, cf)) continue;
      smooth.push(out[k]);
      cx = out[k].x; cz = out[k].z; cf = out[k].floor;
    }
    return smooth;
  }

  // Can you walk from a to b on floor f without hitting a wall or furniture?
  function clear(x0, z0, x1, z1, f = 0) {
    const d = Math.hypot(x1 - x0, z1 - z0);
    const steps = Math.ceil(d / 0.2);
    for (let k = 1; k < steps; k++) {
      const t = k / steps, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t;
      if (onStairs(x, z) || !walkable(x, z, f)) return false;
    }
    return true;
  }

  // A random walkable spot; with near = { x, z, floor, r } one close to that spot on that floor.
  function randomPoint(near) {
    if (near) for (let k = 0; k < 300; k++) {
      const x = near.x + (Math.random() * 2 - 1) * near.r, z = near.z + (Math.random() * 2 - 1) * near.r;
      if (Math.hypot(x - near.x, z - near.z) > near.r || onStairs(x, z) || !walkable(x, z, near.floor)) continue;
      const [i, j] = cellOf(x, z);
      return point(near.floor * N + j * W + i);
    }
    for (;;) {
      const n = Math.floor(Math.random() * N * 2);
      if (open[n] && !onStairs(point(n).x, point(n).z)) return point(n);
    }
  }

  // Sight: only walls and tall cover furniture block the view, on a finer grid per floor.
  const SC = 0.25, SW = Math.ceil(20 * S / SC) + 2, SH = Math.ceil(14 * S / SC) + 2;
  const seeThrough = [new Uint8Array(SW * SH).fill(1), new Uint8Array(SW * SH).fill(1)];
  for (const c of colliders) {
    if (!c.wall && !c.cover) continue; // tall furniture you can hide behind blocks the view too
    for (let j = Math.max(0, Math.floor(c.minZ / SC)); j <= Math.min(SH - 1, Math.floor(c.maxZ / SC)); j++)
      for (let i = Math.max(0, Math.floor(c.minX / SC)); i <= Math.min(SW - 1, Math.floor(c.maxX / SC)); i++) seeThrough[c.floor][j * SW + i] = 0;
  }
  const see = (x, z, f) => x >= 0 && z >= 0 && x < SW * SC && z < SH * SC && seeThrough[f][Math.floor(z / SC) * SW + Math.floor(x / SC)] === 1;

  // How far can you look from (x, z) in direction angle before a wall?
  function sightDist(x, z, angle, range, f = 0) {
    const dx = Math.sin(angle), dz = Math.cos(angle);
    for (let d = 0.15; d < range; d += 0.15) if (!see(x + dx * d, z + dz * d, f)) return d;
    return range;
  }
  function sightClear(x0, z0, x1, z1, f = 0) {
    const d = Math.hypot(x1 - x0, z1 - z0);
    return sightDist(x0, z0, Math.atan2(x1 - x0, z1 - z0), d, f) >= d - 0.01;
  }

  return { path, clear, walkable, randomPoint, sightDist, sightClear, floorOf };
}
