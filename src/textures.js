// Procedural PBR textures made on a canvas: colour, bump and roughness maps.
// The game needs no image files.
import * as THREE from 'three';

function rng(seed) {
  return () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
}

function canvas(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  return c;
}

function tex(c, srgb, rx = 1, ry = 1) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.anisotropy = 8;
  return t;
}

// Build a material from three drawings that share the same layout.
function pbr({ w = 512, h = 512, color, bump, rough, rx = 1, ry = 1, bumpScale = 1, extra = {} }) {
  const m = new THREE.MeshStandardMaterial({
    map: tex(canvas(w, h, color), true, rx, ry),
    bumpMap: bump ? tex(canvas(w, h, bump), false, rx, ry) : null,
    bumpScale,
    roughnessMap: rough ? tex(canvas(w, h, rough), false, rx, ry) : null,
    roughness: 1,
    ...extra,
  });
  return m;
}

// ---------- Wood floor: warm oak/mahogany planks with grain and seams ----------
function plankLayout(seed) {
  const r = rng(seed);
  const rows = 8, out = [];
  for (let y = 0; y < rows; y++) {
    let x = -r() * 512;
    while (x < 512) {
      const len = 512 * (0.35 + r() * 0.5);
      out.push({ x, y: y * 64, w: len, h: 64, hue: 20 + r() * 8, light: 26 + r() * 12, seed: Math.floor(r() * 1e6) });
      x += len;
    }
  }
  return out;
}
export function woodFloor(w, d) {
  const planks = plankLayout(7);
  const grain = (g, p, ink) => {
    const r = rng(p.seed);
    g.save();
    g.beginPath(); g.rect(p.x, p.y, p.w, p.h); g.clip();
    for (let i = 0; i < 14; i++) {
      const y0 = p.y + r() * p.h;
      g.strokeStyle = ink(r());
      g.lineWidth = 0.6 + r() * 1.4;
      g.beginPath();
      g.moveTo(p.x, y0);
      for (let x = p.x; x < p.x + p.w; x += 24) g.lineTo(x, y0 + Math.sin(x / (40 + r() * 60) + i) * 2.5);
      g.stroke();
    }
    g.restore();
  };
  return pbr({
    rx: w / 3.2, ry: d / 3.2, bumpScale: 2,
    color(g) {
      for (const p of planks) {
        const gr = g.createLinearGradient(p.x, p.y, p.x + p.w, p.y + p.h);
        gr.addColorStop(0, `hsl(${p.hue}, 55%, ${p.light}%)`);
        gr.addColorStop(1, `hsl(${p.hue + 3}, 50%, ${p.light - 5}%)`);
        g.fillStyle = gr;
        g.fillRect(p.x, p.y, p.w, p.h);
        grain(g, p, a => `rgba(40, 18, 8, ${0.12 + a * 0.18})`);
        g.fillStyle = 'rgba(20, 8, 2, 0.6)';
        g.fillRect(p.x, p.y, 2, p.h);
        g.fillRect(p.x, p.y, p.w, 2);
      }
    },
    bump(g) {
      g.fillStyle = '#888'; g.fillRect(0, 0, 512, 512);
      for (const p of planks) {
        grain(g, p, a => `rgba(${a > 0.5 ? '160,160,160' : '100,100,100'}, 0.5)`);
        g.fillStyle = '#222';
        g.fillRect(p.x, p.y, 2, p.h);
        g.fillRect(p.x, p.y, p.w, 2);
      }
    },
    rough(g) {
      for (const p of planks) {
        const v = 105 + (p.seed % 30);
        g.fillStyle = `rgb(${v},${v},${v})`;
        g.fillRect(p.x, p.y, p.w, p.h);
      }
    },
  });
}

// ---------- Kitchen tiles ----------
export function tiles(w, d) {
  const n = 4;
  return pbr({
    w: 256, h: 256, rx: w / 2.4, ry: d / 2.4, bumpScale: 1.5,
    color(g, s) {
      const q = s / n;
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        g.fillStyle = (x + y) % 2 ? '#26262a' : '#ebe4d3';
        g.fillRect(x * q, y * q, q, q);
      }
      g.strokeStyle = '#9a948a'; g.lineWidth = 3;
      for (let i = 0; i <= n; i++) { g.beginPath(); g.moveTo(i * q, 0); g.lineTo(i * q, s); g.moveTo(0, i * q); g.lineTo(s, i * q); g.stroke(); }
    },
    bump(g, s) {
      g.fillStyle = '#aaa'; g.fillRect(0, 0, s, s);
      g.strokeStyle = '#333'; g.lineWidth = 4;
      const q = s / n;
      for (let i = 0; i <= n; i++) { g.beginPath(); g.moveTo(i * q, 0); g.lineTo(i * q, s); g.moveTo(0, i * q); g.lineTo(s, i * q); g.stroke(); }
    },
    rough(g, s) { g.fillStyle = '#4a4a4a'; g.fillRect(0, 0, s, s); },
  });
}

// ---------- Walls: wallpaper above, mahogany wainscot below, baseboard and crown molding ----------
// The texture covers the full wall height (v 0 = floor, 1 = top) and 2 m horizontally.
export const WALL_TILE = 2;
export function wallInside(paperHue = 95) {
  // canvas rows (top = v 1): crown 0-22, paper 22-330, rail 330-346, wainscot 346-480, baseboard 480-512
  const panels = g => { for (let x = 16; x < 512; x += 128) g.strokeRect(x, 362, 96, 102); };
  return pbr({
    bumpScale: 3,
    color(g) {
      // wallpaper with soft damask stripes
      g.fillStyle = `hsl(${paperHue}, 22%, 72%)`;
      g.fillRect(0, 22, 512, 310);
      for (let x = 0; x < 512; x += 64) {
        g.fillStyle = `hsla(${paperHue}, 25%, 58%, 0.35)`;
        g.fillRect(x + 26, 22, 12, 310);
        g.fillStyle = `hsla(${paperHue + 10}, 35%, 40%, 0.25)`;
        for (let y = 50; y < 320; y += 56) {
          g.beginPath(); g.ellipse(x + 32, y, 9, 15, 0, 0, Math.PI * 2); g.fill();
        }
      }
      // crown molding
      g.fillStyle = '#efe6d2'; g.fillRect(0, 0, 512, 22);
      g.fillStyle = '#c9bca2'; g.fillRect(0, 16, 512, 3); g.fillRect(0, 7, 512, 2);
      // chair rail and wainscot in rich mahogany
      g.fillStyle = '#5a2414'; g.fillRect(0, 330, 512, 150);
      g.fillStyle = '#7a3420'; g.fillRect(0, 330, 512, 14);
      g.strokeStyle = '#3e170c'; g.lineWidth = 4; panels(g);
      g.strokeStyle = 'rgba(255, 190, 140, 0.18)'; g.lineWidth = 2;
      for (let x = 16; x < 512; x += 128) g.strokeRect(x + 4, 366, 88, 94);
      // baseboard
      g.fillStyle = '#efe6d2'; g.fillRect(0, 480, 512, 32);
      g.fillStyle = '#c9bca2'; g.fillRect(0, 482, 512, 3);
    },
    bump(g) {
      g.fillStyle = '#777'; g.fillRect(0, 0, 512, 512);
      for (let x = 0; x < 512; x += 64) { g.fillStyle = '#7f7f7f'; g.fillRect(x + 26, 22, 12, 310); }
      g.fillStyle = '#bbb'; g.fillRect(0, 0, 512, 16); g.fillRect(0, 330, 512, 14); g.fillRect(0, 480, 512, 32);
      g.fillStyle = '#999'; g.fillRect(0, 346, 512, 134);
      g.strokeStyle = '#444'; g.lineWidth = 5; panels(g);
    },
    rough(g) {
      g.fillStyle = '#e0e0e0'; g.fillRect(0, 0, 512, 512); // matte paper
      g.fillStyle = '#707070'; g.fillRect(0, 330, 512, 150); // satin wood
      g.fillStyle = '#909090'; g.fillRect(0, 0, 512, 22); g.fillRect(0, 480, 512, 32);
    },
  });
}

export function brick() {
  const layout = g => {
    const h = 512 / 16;
    for (let y = 0; y < 16; y++) {
      const off = y % 2 ? 32 : 0;
      for (let x = -1; x < 9; x++) g(x * 64 + off + 3, y * h + 3, 58, h - 6, y * 9 + x);
    }
  };
  return pbr({
    rx: 1, ry: 1, bumpScale: 3,
    color(c) {
      c.fillStyle = '#b7aa98'; c.fillRect(0, 0, 512, 512);
      const r = rng(3);
      layout((x, y, w, h) => { c.fillStyle = `hsl(${6 + r() * 10}, ${42 + r() * 15}%, ${26 + r() * 10}%)`; c.fillRect(x, y, w, h); });
      // a dusting of snow-light on the bricks
      c.fillStyle = 'rgba(255,255,255,0.04)'; c.fillRect(0, 0, 512, 512);
    },
    bump(c) { c.fillStyle = '#222'; c.fillRect(0, 0, 512, 512); layout((x, y, w, h) => { c.fillStyle = '#bbb'; c.fillRect(x, y, w, h); }); },
    rough(c) { c.fillStyle = '#e8e8e8'; c.fillRect(0, 0, 512, 512); },
  });
}

// ---------- Fabric: soft weave, matte ----------
const fabricCache = {};
export function fabric(hex, scale = 1) {
  const key = hex + ':' + scale;
  if (fabricCache[key]) return fabricCache[key];
  const col = new THREE.Color(hex);
  const css = `#${col.getHexString()}`;
  const m = pbr({
    w: 128, h: 128, rx: 3 * scale, ry: 3 * scale, bumpScale: 0.8,
    color(g, s) {
      g.fillStyle = css; g.fillRect(0, 0, s, s);
      for (let i = 0; i < s; i += 4) {
        g.fillStyle = 'rgba(255,255,255,0.05)'; g.fillRect(i, 0, 2, s);
        g.fillStyle = 'rgba(0,0,0,0.08)'; g.fillRect(0, i, s, 2);
      }
    },
    bump(g, s) {
      g.fillStyle = '#808080'; g.fillRect(0, 0, s, s);
      for (let y = 0; y < s; y += 4) for (let x = 0; x < s; x += 4) {
        g.fillStyle = (x + y) % 8 ? '#a0a0a0' : '#606060';
        g.fillRect(x, y, 4, 4);
      }
    },
    rough(g, s) { g.fillStyle = '#e6e6e6'; g.fillRect(0, 0, s, s); },
  });
  fabricCache[key] = m;
  return m;
}

// ---------- Woven rug with a border ----------
export function rug() {
  return pbr({
    w: 512, h: 384, bumpScale: 1,
    color(g, w, h) {
      g.fillStyle = '#7a1f22'; g.fillRect(0, 0, w, h);
      g.strokeStyle = '#d9a75a'; g.lineWidth = 10; g.strokeRect(18, 18, w - 36, h - 36);
      g.strokeStyle = '#1f4a35'; g.lineWidth = 16; g.strokeRect(40, 40, w - 80, h - 80);
      g.strokeStyle = '#d9a75a'; g.lineWidth = 4; g.strokeRect(54, 54, w - 108, h - 108);
      g.fillStyle = '#1f4a35';
      g.beginPath(); g.moveTo(w / 2, 90); g.lineTo(w - 120, h / 2); g.lineTo(w / 2, h - 90); g.lineTo(120, h / 2); g.closePath(); g.fill();
      g.fillStyle = '#d9a75a';
      g.beginPath(); g.moveTo(w / 2, 130); g.lineTo(w - 170, h / 2); g.lineTo(w / 2, h - 130); g.lineTo(170, h / 2); g.closePath(); g.fill();
      g.fillStyle = '#7a1f22';
      g.beginPath(); g.arc(w / 2, h / 2, 34, 0, Math.PI * 2); g.fill();
      for (let i = 0; i < w; i += 3) { g.fillStyle = 'rgba(0,0,0,0.06)'; g.fillRect(i, 0, 1, h); }
    },
    bump(g, w, h) {
      g.fillStyle = '#808080'; g.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 3) for (let x = 0; x < w; x += 3) if ((x + y) % 6 === 0) { g.fillStyle = '#9a9a9a'; g.fillRect(x, y, 2, 2); }
    },
    rough(g, w, h) { g.fillStyle = '#f0f0f0'; g.fillRect(0, 0, w, h); },
  });
}

// ---------- Small painted canvases for picture frames ----------
export function painting(kind) {
  const c = canvas(256, 192, (g, w, h) => {
    if (kind === 0) { // winter landscape
      const sky = g.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#2c4a6e'); sky.addColorStop(1, '#a9bdd3');
      g.fillStyle = sky; g.fillRect(0, 0, w, h);
      g.fillStyle = '#eef2f7'; g.beginPath(); g.moveTo(0, h * 0.7); g.quadraticCurveTo(w / 2, h * 0.5, w, h * 0.72); g.lineTo(w, h); g.lineTo(0, h); g.fill();
      g.fillStyle = '#1f3d2c';
      for (let i = 0; i < 6; i++) { const x = 30 + i * 40; g.beginPath(); g.moveTo(x, h * 0.35); g.lineTo(x + 16, h * 0.72); g.lineTo(x - 16, h * 0.72); g.fill(); }
    } else if (kind === 1) { // portrait
      g.fillStyle = '#3b2a20'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#6b1f22'; g.beginPath(); g.ellipse(w / 2, h, 70, 70, 0, Math.PI, 0); g.fill();
      g.fillStyle = '#d9b08a'; g.beginPath(); g.arc(w / 2, h * 0.45, 34, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#4a2c1a'; g.beginPath(); g.arc(w / 2, h * 0.38, 36, Math.PI, 0); g.fill();
    } else { // still life
      g.fillStyle = '#2a3b2c'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#5a3420'; g.fillRect(0, h * 0.72, w, h);
      g.fillStyle = '#b3262c'; g.beginPath(); g.arc(w * 0.4, h * 0.62, 26, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#d9a75a'; g.beginPath(); g.arc(w * 0.62, h * 0.65, 20, 0, Math.PI * 2); g.fill();
    }
    g.fillStyle = 'rgba(255, 230, 180, 0.08)'; g.fillRect(0, 0, w, h);
  });
  return new THREE.MeshStandardMaterial({ map: tex(c, true), roughness: 0.55 });
}

// ---------- Level 4: polished marble (the hotel lobby) and a deep red hotel carpet ----------
export function marble(w, d) {
  return pbr({
    w: 256, h: 256, rx: w / 3, ry: d / 3, bumpScale: 0.6,
    color(g, s) {
      const q = s / 2;
      for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) {
        g.fillStyle = (x + y) % 2 ? '#3d6a5c' : '#efe8da';
        g.fillRect(x * q, y * q, q, q);
      }
      // soft veins
      const r = rng(7);
      for (let i = 0; i < 18; i++) {
        g.strokeStyle = `rgba(${r() < 0.5 ? '160,150,130' : '90,120,110'}, 0.35)`;
        g.lineWidth = 1 + r() * 2;
        g.beginPath();
        let x = r() * s, y = r() * s;
        g.moveTo(x, y);
        for (let k = 0; k < 5; k++) { x += (r() - 0.5) * 80; y += (r() - 0.3) * 60; g.lineTo(x, y); }
        g.stroke();
      }
      // a thin brass inlay between the tiles
      g.strokeStyle = '#b8893a'; g.lineWidth = 3;
      for (let i = 0; i <= 2; i++) { g.beginPath(); g.moveTo(i * q, 0); g.lineTo(i * q, s); g.moveTo(0, i * q); g.lineTo(s, i * q); g.stroke(); }
    },
    bump(g, s) {
      g.fillStyle = '#aaa'; g.fillRect(0, 0, s, s);
      g.strokeStyle = '#555'; g.lineWidth = 3;
      for (let i = 0; i <= 2; i++) { g.beginPath(); g.moveTo(i * s / 2, 0); g.lineTo(i * s / 2, s); g.moveTo(0, i * s / 2); g.lineTo(s, i * s / 2); g.stroke(); }
    },
    rough(g, s) { g.fillStyle = '#2a2a2a'; g.fillRect(0, 0, s, s); },
  });
}
export function carpet(w, d) {
  return pbr({
    w: 256, h: 256, rx: w / 1.6, ry: d / 1.6, bumpScale: 1,
    color(g, s) {
      g.fillStyle = '#6e1a22'; g.fillRect(0, 0, s, s);
      g.strokeStyle = '#c9a050'; g.lineWidth = 4;
      g.beginPath(); g.moveTo(s / 2, 20); g.lineTo(s - 20, s / 2); g.lineTo(s / 2, s - 20); g.lineTo(20, s / 2); g.closePath(); g.stroke();
      g.fillStyle = '#2a5a48';
      g.beginPath(); g.arc(s / 2, s / 2, 22, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#c9a050';
      for (const [x, y] of [[0, 0], [s, 0], [0, s], [s, s]]) { g.beginPath(); g.arc(x, y, 14, 0, Math.PI * 2); g.fill(); }
    },
    bump(g, s) {
      const r = rng(3);
      g.fillStyle = '#888'; g.fillRect(0, 0, s, s);
      for (let i = 0; i < 2500; i++) { g.fillStyle = r() < 0.5 ? '#999' : '#777'; g.fillRect(r() * s, r() * s, 2, 2); }
    },
    rough(g, s) { g.fillStyle = '#f0f0f0'; g.fillRect(0, 0, s, s); },
  });
}
