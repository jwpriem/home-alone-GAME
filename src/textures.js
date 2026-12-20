// Procedural canvas textures, so the game needs no image files.
import * as THREE from 'three';

function canvasTexture(size, draw, repeatX = 1, repeatY = 1) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeatX, repeatY);
  t.anisotropy = 4;
  return t;
}

// Seeded random so the house looks the same every time.
function rng(seed) {
  return () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
}

export function planks(w, d) {
  return canvasTexture(256, (g, s) => {
    const r = rng(7);
    const rows = 8;
    const h = s / rows;
    for (let y = 0; y < rows; y++) {
      let x = -r() * s;
      while (x < s) {
        const len = s * (0.45 + r() * 0.5);
        const l = 30 + r() * 10;
        g.fillStyle = `hsl(${24 + r() * 6}, ${48 + r() * 10}%, ${l}%)`;
        g.fillRect(x, y * h, len, h);
        g.fillStyle = 'rgba(0,0,0,0.35)';
        g.fillRect(x, y * h, 2, h);
        x += len;
      }
      g.fillStyle = 'rgba(0,0,0,0.4)';
      g.fillRect(0, y * h, s, 2);
    }
    // grain
    g.globalAlpha = 0.08;
    for (let i = 0; i < 400; i++) {
      g.fillStyle = r() > 0.5 ? '#000' : '#fff';
      g.fillRect(r() * s, r() * s, 20 + r() * 40, 1);
    }
  }, w / 3, d / 3);
}

export function tiles(w, d) {
  return canvasTexture(128, (g, s) => {
    const n = 4;
    const q = s / n;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      g.fillStyle = (x + y) % 2 ? '#2b2b2e' : '#ece6d8';
      g.fillRect(x * q, y * q, q, q);
    }
  }, w / 2.4, d / 2.4);
}

export function carpet(w, d) {
  return canvasTexture(128, (g, s) => {
    g.fillStyle = '#7a2a2c';
    g.fillRect(0, 0, s, s);
    g.strokeStyle = '#d9a75a';
    g.lineWidth = 4;
    g.strokeRect(8, 8, s - 16, s - 16);
    g.strokeStyle = '#2f5a45';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(s / 2, 24); g.lineTo(s - 24, s / 2); g.lineTo(s / 2, s - 24); g.lineTo(24, s / 2); g.closePath();
    g.stroke();
  }, 1, 1);
}

export function wallpaper(hue) {
  return canvasTexture(128, (g, s) => {
    g.fillStyle = `hsl(${hue}, 35%, 80%)`;
    g.fillRect(0, 0, s, s);
    g.fillStyle = `hsla(${hue}, 30%, 60%, 0.35)`;
    for (let x = 0; x < s; x += 16) g.fillRect(x, 0, 5, s);
  }, 2, 1);
}

export function brick() {
  return canvasTexture(128, (g, s) => {
    g.fillStyle = '#d9cfc2';
    g.fillRect(0, 0, s, s);
    const r = rng(3);
    const h = s / 8;
    for (let y = 0; y < 8; y++) {
      const off = y % 2 ? s / 8 : 0;
      for (let x = -1; x < 4; x++) {
        g.fillStyle = `hsl(${4 + r() * 8}, ${45 + r() * 15}%, ${30 + r() * 8}%)`;
        g.fillRect(x * s / 4 + off + 2, y * h + 2, s / 4 - 4, h - 4);
      }
    }
  }, 3, 1);
}
