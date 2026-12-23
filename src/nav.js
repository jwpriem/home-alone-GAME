// Grid navigation for the burglars on every floor: which cells are walkable,
// A* paths (also up and down stairs and ladders) and line of sight.
import { S, onStairs, levelAt, floorY, roomAt } from './house.js?v=20261223134635';
import { LEVEL } from './level.js?v=20261223134635';

const CELL = 0.5;
const PAD = 0.3; // keep a little distance from walls and furniture
// The area the grid covers: the house, and in level 2 also the back garden.
// (level 3: the street in front of the house)
// (level 5: the city south of the hotel)
const X0 = LEVEL === 2 ? -1.5 * S : LEVEL === 3 ? -9.5 * S : LEVEL === 5 ? -6.5 * S : 0, Z0 = LEVEL === 2 ? -15.5 * S : LEVEL === 3 || LEVEL === 5 ? 14 * S : 0;
const X1 = LEVEL === 3 ? 31.5 * S : LEVEL === 5 ? 32.5 * S : 20.5 * S + (LEVEL === 2 ? 1 * S : 0), Z1 = LEVEL === 3 ? 44.5 * S : LEVEL === 5 ? 75 * S : 14 * S;
const W = Math.ceil((X1 - X0) / CELL) + 1, H = Math.ceil((Z1 - Z0) / CELL) + 1;
const N = W * H;
const NF = LEVEL === 2 ? 4 : LEVEL === 3 || LEVEL === 5 ? 1 : 2; // floors: 0 ground, 1 first, 2 roof, 3 basement

// A small binary heap of cell numbers, ordered by score.
function heap(score) {
  const a = [];
  return {
    get size() { return a.length; },
    push(n) {
      a.push(n);
      let i = a.length - 1;
      while (i > 0) { const p = (i - 1) >> 1; if (score[a[p]] <= score[a[i]]) break; [a[p], a[i]] = [a[i], a[p]]; i = p; }
    },
    pop() {
      const top = a[0], last = a.pop();
      if (a.length) {
        a[0] = last;
        let i = 0;
        for (;;) {
          const l = 2 * i + 1, r = l + 1;
          let m = i;
          if (l < a.length && score[a[l]] < score[a[m]]) m = l;
          if (r < a.length && score[a[r]] < score[a[m]]) m = r;
          if (m === i) break;
          [a[m], a[i]] = [a[i], a[m]]; i = m;
        }
      }
      return top;
    },
  };
}

export function createNav(colliders) {
  // open[f * N + cell]: walkable on floor f; hgt: the floor height there.
  // Cells on stairs belong to the floor whose half of the stairs they are on.
  const open = new Uint8Array(N * NF);
  const hgt = new Float32Array(N * NF);
  const cx = i => X0 + (i + 0.5) * CELL, cz = j => Z0 + (j + 0.5) * CELL;
  for (let f = 0; f < NF; f++) for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const x = cx(i), z = cz(j), n = f * N + j * W + i;
    const l = levelAt(x, z, f);
    if (l.floor !== f) continue;
    if (!onStairs(x, z, f) && !roomAt(x, z, f)) continue; // outside the house, the garden or the treehouse
    hgt[n] = l.y;
    // doors do not block the burglars: they break in. They do not know about the snow pit.
    open[n] = colliders.some(c => c.floor === f && !c.door && !c.kevinOnly && x > c.minX - PAD && x < c.maxX + PAD && z > c.minZ - PAD && z < c.maxZ + PAD) ? 0 : 1;
  }
  const cellOf = (x, z) => [Math.min(W - 1, Math.max(0, Math.floor((x - X0) / CELL))), Math.min(H - 1, Math.max(0, Math.floor((z - Z0) / CELL)))];
  const walkable = (x, z, f = 0) => {
    if (x < X0 || z < Z0 || x >= X0 + W * CELL || z >= Z0 + H * CELL) return false;
    const [i, j] = cellOf(x, z);
    return open[f * N + j * W + i] === 1;
  };
  // Which floor a point belongs to, given the floor you were on.
  const floorOf = (x, z, f) => levelAt(x, z, f).floor;

  // Nearest open cell, for targets that sit inside furniture.
  function nearestOpen(f, i, j) {
    if (open[f * N + j * W + i]) return f * N + j * W + i;
    for (let r = 1; r < 6; r++) for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
      const a = i + di, b = j + dj;
      if (a >= 0 && b >= 0 && a < W && b < H && open[f * N + b * W + a]) return f * N + b * W + a;
    }
    return f * N + j * W + i;
  }
  const point = n => { const c = n % N; return { x: cx(c % W), z: cz(Math.floor(c / W)), floor: Math.floor(n / N) }; };

  // A path from (x0, z0) on floor f0 to (x1, z1) on floor f1. Waypoints carry their floor.
  const g = new Float32Array(N * NF), score = new Float32Array(N * NF);
  const from = new Int32Array(N * NF), done = new Uint8Array(N * NF);
  function path(x0, z0, x1, z1, f0 = 0, f1 = f0) {
    const start = nearestOpen(floorOf(x0, z0, f0), ...cellOf(x0, z0));
    const goal = nearestOpen(floorOf(x1, z1, f1), ...cellOf(x1, z1));
    g.fill(Infinity); from.fill(-1); done.fill(0);
    const gc = goal % N, ti = gc % W, tj = Math.floor(gc / W);
    const h = n => { const c = n % N; return Math.hypot((c % W) - ti, Math.floor(c / W) - tj); };
    const list = heap(score);
    g[start] = 0; score[start] = h(start);
    list.push(start);
    while (list.size) {
      const n = list.pop();
      if (n === goal) break;
      if (done[n]) continue;
      done[n] = 1;
      const c = n % N, ni = c % W, nj = Math.floor(c / W);
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue;
        const a = ni + di, b = nj + dj;
        if (a < 0 || b < 0 || a >= W || b >= H) continue;
        // same floor, or across the middle of a staircase to the next floor
        for (let f2 = 0; f2 < NF; f2++) {
          const m = f2 * N + b * W + a;
          if (!open[m] || done[m] || Math.abs(hgt[m] - hgt[n]) > 0.6) continue;
          if (di && dj && (!open[f2 * N + nj * W + a] || !open[f2 * N + b * W + ni])) continue; // no corner cutting
          const cost = g[n] + (di && dj ? 1.414 : 1);
          if (cost < g[m]) { g[m] = cost; score[m] = cost + h(m); from[m] = n; list.push(m); }
        }
      }
    }
    if (from[goal] === -1 && goal !== start) return [];
    const out = [];
    for (let n = goal; n !== -1 && n !== start; n = from[n]) out.push(point(n));
    out.reverse();
    // skip waypoints that can be reached in a straight line on the same floor
    const smooth = [];
    let px = x0, pz = z0, pf = floorOf(x0, z0, f0);
    for (let k = 0; k < out.length; k++) {
      const next = out[k + 1];
      if (next && next.floor === pf && out[k].floor === pf && !onStairs(next.x, next.z, pf) && !onStairs(px, pz, pf) && clear(px, pz, next.x, next.z, pf)) continue;
      smooth.push(out[k]);
      px = out[k].x; pz = out[k].z; pf = out[k].floor;
    }
    return smooth;
  }

  // Can you walk from a to b on floor f without hitting a wall or furniture?
  function clear(x0, z0, x1, z1, f = 0) {
    const d = Math.hypot(x1 - x0, z1 - z0);
    const steps = Math.ceil(d / 0.2);
    for (let k = 1; k < steps; k++) {
      const t = k / steps, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t;
      if (onStairs(x, z, f) || !walkable(x, z, f)) return false;
    }
    return true;
  }

  // A random walkable spot; with near = { x, z, floor, r } one close to that spot on that floor.
  // avoid(x, z, floor) can rule spots out (the snow pit).
  function randomPoint(near, avoid) {
    if (near) for (let k = 0; k < 300; k++) {
      const x = near.x + (Math.random() * 2 - 1) * near.r, z = near.z + (Math.random() * 2 - 1) * near.r;
      if (Math.hypot(x - near.x, z - near.z) > near.r || onStairs(x, z, near.floor) || !walkable(x, z, near.floor) || avoid?.(x, z, near.floor)) continue;
      const [i, j] = cellOf(x, z);
      return point(near.floor * N + j * W + i);
    }
    for (let k = 0; k < 5000; k++) {
      const n = Math.floor(Math.random() * N * NF);
      if (!open[n]) continue;
      const p = point(n);
      if (!onStairs(p.x, p.z, p.floor) && !avoid?.(p.x, p.z, p.floor)) return p;
    }
    return point(nearestOpen(0, ...cellOf(10 * S, (LEVEL === 3 ? 28 : LEVEL === 5 ? 20 : 9) * S)));
  }

  // Sight: only walls and tall cover furniture block the view, on a finer grid per floor.
  const SC = 0.25, SW = Math.ceil((X1 - X0) / SC) + 2, SH = Math.ceil((Z1 - Z0) / SC) + 2;
  const seeThrough = Array.from({ length: NF }, () => new Uint8Array(SW * SH).fill(1));
  for (const c of colliders) {
    if ((!c.wall && !c.cover) || c.floor >= NF) continue; // tall furniture you can hide behind blocks the view too
    for (let j = Math.max(0, Math.floor((c.minZ - Z0) / SC)); j <= Math.min(SH - 1, Math.floor((c.maxZ - Z0) / SC)); j++)
      for (let i = Math.max(0, Math.floor((c.minX - X0) / SC)); i <= Math.min(SW - 1, Math.floor((c.maxX - X0) / SC)); i++) seeThrough[c.floor][j * SW + i] = 0;
  }
  const see = (x, z, f) => x >= X0 && z >= Z0 && x < X0 + SW * SC && z < Z0 + SH * SC && seeThrough[f][Math.floor((z - Z0) / SC) * SW + Math.floor((x - X0) / SC)] === 1;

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
