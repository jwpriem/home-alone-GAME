import * as THREE from 'three';
import { buildHouse, roomAt } from './house.js';
import { createTrapManager, TRAPS, ICONS, SPOTS } from './traps.js';
import { createNav } from './nav.js';
import { createBurglars } from './burglars.js';
import { createKevin } from './kevin.js';

// ---------- Renderer, scene, camera ----------
const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0d1a2e);

let viewSize = 13; // world units visible vertically
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200);
const CAM_OFFSET = new THREE.Vector3(14, 17, 14);

function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  const a = w / h;
  camera.left = -viewSize * a / 2;
  camera.right = viewSize * a / 2;
  camera.top = viewSize / 2;
  camera.bottom = -viewSize / 2;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

// ---------- Light ----------
scene.add(new THREE.HemisphereLight(0xaac4ff, 0x40301f, 0.9));
const moon = new THREE.DirectionalLight(0xfff1dc, 1.3);
moon.position.set(22, 30, 10);
moon.target.position.set(10, 0, 7);
moon.castShadow = true;
moon.shadow.mapSize.set(2048, 2048);
Object.assign(moon.shadow.camera, { left: -18, right: 18, top: 18, bottom: -18, near: 1, far: 80 });
moon.shadow.bias = -0.0005;
scene.add(moon, moon.target);

// ---------- World ----------
const house = buildHouse(scene);
const kevin = createKevin(scene);

// Falling snow around (not inside) the house.
const SNOW = 1800;
const snowPos = new Float32Array(SNOW * 3);
for (let i = 0; i < SNOW; i++) {
  let x, z;
  do { x = -20 + Math.random() * 60; z = -16 + Math.random() * 50; } while (x > -0.5 && x < 20.5 && z > -0.5 && z < 14.5);
  snowPos.set([x, Math.random() * 14, z], i * 3);
}
const snowGeo = new THREE.BufferGeometry();
snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
const snowflakes = new THREE.Points(snowGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.09, transparent: true, opacity: 0.9 }));
scene.add(snowflakes);

// ---------- Game state ----------
const PREP_TIME = 180; // seconds until the burglars arrive
const traps = createTrapManager(scene, house.colliders);
let phase = 'title'; // title -> prep -> night -> won | lost
const NIGHT_TIME = 120; // seconds until the police arrive
const nav = createNav(house.colliders);
const burglars = createBurglars(scene, nav, house.doors);
let noise = 0;
const hits = [];
let timeLeft = PREP_TIME;
let selected = TRAPS[0].id;

// ---------- Input ----------
const keys = new Set();
addEventListener('keydown', e => {
  keys.add(e.code);
  if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
  if (e.repeat) return;
  if (phase === 'title' && (e.code === 'Space' || e.code === 'Enter')) return start();
  if (phase !== 'prep') return;
  const n = Number(e.key);
  if (n >= 1 && n <= TRAPS.length) select(TRAPS[n - 1].id);
  if (e.code === 'KeyE' || e.code === 'Space' || e.code === 'Enter') placeTrap();
  if (e.code === 'KeyQ' || e.code === 'Backspace') pickUpTrap();
});
addEventListener('keyup', e => keys.delete(e.code));
addEventListener('blur', () => keys.clear());
addEventListener('wheel', e => {
  viewSize = THREE.MathUtils.clamp(viewSize + Math.sign(e.deltaY) * 1.2, 8, 24);
  resize();
}, { passive: true });

function readInput() {
  const ix = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
  const iy = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
  // Tank controls: left/right turn Kevin, up/down walk forward/backward.
  return { turn: ix, move: iy, run: keys.has('ShiftLeft') || keys.has('ShiftRight') };
}

// ---------- HUD ----------
const $ = id => document.getElementById(id);
let currentRoom = null;
let toastTimer = 0;

$('trap-bar').innerHTML = TRAPS.map((t, i) => `
  <button type="button" class="slot" data-id="${t.id}" title="${t.name}">
    <span class="key">${i + 1}</span>${ICONS[t.id]}<span class="count"></span>
  </button>`).join('');
$('trap-bar').addEventListener('click', e => {
  const b = e.target.closest('.slot');
  if (b) select(b.dataset.id);
});

function toast(text, good = false) {
  const t = $('toast');
  t.textContent = text;
  t.classList.toggle('good', good);
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (t.hidden = true), 2400);
}

function select(id) {
  selected = id;
  refreshTraps();
}

function refreshTraps() {
  for (const b of $('trap-bar').children) {
    const left = traps.stock[b.dataset.id];
    b.classList.toggle('on', b.dataset.id === selected);
    b.classList.toggle('empty', left === 0);
    b.querySelector('.count').textContent = `×${left}`;
  }
  const def = TRAPS.find(t => t.id === selected);
  $('trap-name').textContent = def.name;
  $('trap-tip').textContent = def.tip;
  const total = TRAPS.reduce((s, t) => s + t.count, 0);
  $('trap-progress').textContent = `${traps.placed.length} van ${total} vallen gezet`;
}

function placeTrap() {
  const r = traps.place(selected, kevin.state.x, kevin.state.z, kevin.state.facing);
  if (!r.ok) return toast(r.why);
  toast(`${TRAPS.find(t => t.id === selected).name} geplaatst!`, true);
  // jump to the next trap that is still in stock
  if (traps.stock[selected] === 0) {
    const next = TRAPS.find(t => traps.stock[t.id] > 0);
    if (next) selected = next.id;
  }
  refreshTraps();
}

function pickUpTrap() {
  const p = traps.pickUp(kevin.state.x, kevin.state.z);
  if (!p) return toast('Er ligt geen val dichtbij om op te pakken.');
  selected = p.type;
  toast(`${TRAPS.find(t => t.id === p.type).name} opgepakt.`, true);
  refreshTraps();
}

function updateRoom() {
  const r = roomAt(kevin.state.x, kevin.state.z);
  if (!r || r.id === currentRoom) return;
  currentRoom = r.id;
  $('room-name').textContent = r.name;
}

const fmt = s => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
function updateTimer(dt) {
  if (phase !== 'prep' && phase !== 'night') return;
  timeLeft = Math.max(0, timeLeft - dt);
  $('timer').textContent = fmt(Math.ceil(timeLeft));
  $('timer-panel').classList.toggle('hurry', phase === 'prep' && timeLeft < 30);
  if (timeLeft <= 0) phase === 'prep' ? arrive() : end(true);
}

function start() {
  if (phase !== 'title') return;
  phase = 'prep';
  $('start').hidden = true;
  $('hud').hidden = false;
  refreshTraps();
}

// The burglars arrive: the night phase starts.
function arrive() {
  phase = 'night';
  timeLeft = NIGHT_TIME;
  document.body.classList.add('night');
  $('timer-label').textContent = 'Politie komt over';
  $('goal-text').textContent = 'Blijf uit handen van Harry en Marv tot de politie er is. Lok ze in je vallen!';
  toast('21:00. Daar zijn ze!');
}

function end(won) {
  phase = won ? 'won' : 'lost';
  keys.clear();
  $('end-title').textContent = won ? 'Gered!' : 'Gepakt!';
  $('end-sub').textContent = won
    ? 'De politie is er. Harry en Marv worden afgevoerd.'
    : 'Oei, de inbrekers hebben je te pakken. Probeer het nog eens!';
  $('summary').innerHTML = hits.length
    ? hits.map(h => `<li>${ICONS[h.type]}<span>${h.who} trapte in: ${TRAPS.find(t => t.id === h.type).name.toLowerCase()}</span></li>`).join('')
    : '<li class="none">Niemand is in een val gelopen.</li>';
  $('hud').hidden = true;
  $('end').hidden = false;
}

function updateNight(dt, t, input) {
  if (phase !== 'night') return;
  const moving = input.move !== 0;
  noise += (moving ? (input.run ? 45 : 6) : -30) * dt;
  noise = Math.min(100, Math.max(0, noise));
  $('noise-fill').style.width = noise + '%';
  $('noise-panel').classList.toggle('loud', noise > 60);
  burglars.update(dt, t, {
    kevin: kevin.state,
    noise,
    traps,
    onTrap(b, p) {
      traps.consume(p);
      hits.push({ who: b.name, type: p.type });
      toast(`${b.name} trapt in de val!`, true);
    },
    onCatch() { end(false); },
  });
}

$('start-btn').addEventListener('click', start);
$('ready-btn').addEventListener('click', () => phase === 'prep' && arrive());
$('again-btn').addEventListener('click', () => location.reload());

// ---------- Labels that float above the house ----------
const labelBox = $('labels');
labelBox.innerHTML = SPOTS.map(s => `<div class="spot-label" data-id="${s.id}"><b>${s.label}</b><span>${s.fits}</span></div>`).join('') +
  '<div class="press-e" id="press-e"><kbd>E</kbd> zetten</div>' +
  burglars.list.map(b => `<div class="tag"><p class="bubble"></p><b>${b.name}</b></div>`).join('');
const tagEls = [...labelBox.querySelectorAll('.tag')];
const spotEls = [...labelBox.querySelectorAll('.spot-label')];
const v3 = new THREE.Vector3();
let lastHint = null;
function toScreen(x, y, z, el) {
  v3.set(x, y, z).project(camera);
  el.style.transform = `translate(-50%, -100%) translate(${(v3.x + 1) / 2 * innerWidth}px, ${(1 - v3.y) / 2 * innerHeight}px)`;
}
function updateLabels(ok) {
  labelBox.hidden = phase !== 'prep' && phase !== 'night';
  if (labelBox.hidden) return;
  labelBox.classList.toggle('night', phase === 'night');
  burglars.list.forEach((b, i) => {
    const el = tagEls[i];
    el.hidden = !b.body.visible;
    if (el.hidden) return;
    const bub = el.firstChild;
    if (bub.textContent !== b.bubble) bub.textContent = b.bubble;
    bub.hidden = !b.bubble;
    el.classList.toggle('chase', b.state === 'chase');
    toScreen(b.x, 2.3 * b.scale, b.z, el);
  });
  if (phase === 'night') return;
  const def = TRAPS.find(t => t.id === selected);
  spotEls.forEach((el, i) => {
    const s = SPOTS[i];
    const taken = traps.spotTaken(s.id);
    el.classList.toggle('hot', !!def.spots?.includes(s.id) && !taken && traps.stock[selected] > 0);
    el.classList.toggle('taken', taken);
    el.querySelector('span').textContent = taken ? 'bezet' : s.fits;
    toScreen(s.x, 2.7, s.z, el);
  });
  const pe = $('press-e');
  pe.hidden = !ok;
  if (ok) toScreen(kevin.state.x, 1.7, kevin.state.z, pe);
}

// ---------- Cutaway walls ----------
// Walls between the camera and Kevin sink down so you can always see him.
const LOW = 0.35;
function updateWalls(dt) {
  const { x, z } = kevin.state;
  for (const w of house.walls) {
    const inFront = w.alongX ? w.fixed > z + 0.3 : w.fixed > x + 0.3;
    const target = inFront ? LOW : w.fullH;
    w.h += (target - w.h) * Math.min(1, dt * 8);
    w.mesh.scale.y = w.h;
    w.mesh.position.y = w.h / 2;
    if (w.deco) w.deco.visible = w.h > 1.8;
  }
}

// ---------- Loop ----------
const camTarget = new THREE.Vector3(kevin.state.x, 0, kevin.state.z);
const clock = new THREE.Clock();
function frame() {
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;

  const input = phase === 'prep' || phase === 'night' ? readInput() : { turn: 0, move: 0 };
  kevin.update(dt, input, house.colliders);
  updateNight(dt, t, input);
  updateRoom();
  updateTimer(dt);
  const hint = traps.update(t, selected, kevin.state.x, kevin.state.z, kevin.state.facing, phase === 'prep');
  if (hint.text !== lastHint) { lastHint = hint.text; $('trap-howto').textContent = hint.text; $('trap-howto').classList.toggle('ok', hint.ok); }
  updateLabels(hint.ok);
  updateWalls(dt);

  camTarget.lerp(new THREE.Vector3(kevin.state.x, 0.6, kevin.state.z), Math.min(1, dt * 5));
  camera.position.copy(camTarget).add(CAM_OFFSET);
  camera.lookAt(camTarget);

  for (const l of house.lights) {
    l.light.intensity = l.flicker ? l.base * (0.8 + 0.2 * Math.sin(t * 13) * Math.sin(t * 7.3)) : l.base;
  }
  for (const b of house.twinkles) {
    b.m.color.copy(b.color).multiplyScalar(0.55 + 0.45 * (Math.sin(t * 2.2 + b.phase) > 0 ? 1 : 0.3));
  }
  const p = snowGeo.attributes.position.array;
  for (let i = 0; i < SNOW; i++) {
    p[i * 3 + 1] -= dt * (0.6 + (i % 5) * 0.12);
    p[i * 3] += Math.sin(t + i) * dt * 0.15;
    if (p[i * 3 + 1] < 0) p[i * 3 + 1] = 14;
  }
  snowGeo.attributes.position.needsUpdate = true;

  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Handy for testing in the browser console.
window.game = { kevin, house, traps, burglars, nav, start, arrive, get phase() { return phase; }, get timeLeft() { return timeLeft; }, set timeLeft(v) { timeLeft = v; } };
