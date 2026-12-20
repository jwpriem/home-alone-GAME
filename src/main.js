import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { buildHouse, roomAt, WALL_H, S, FLOOR_Y } from './house.js?v=20261220143840';
import { createTrapManager, TRAPS, ICONS, SPOTS } from './traps.js?v=20261220143840';
import { createNav } from './nav.js?v=20261220143840';
import { createBurglars } from './burglars.js?v=20261220143840';
import { createKevin } from './kevin.js?v=20261220143840';
import { setupTouch } from './touch.js?v=20261220143840';
import { initAudio, sfx, setMusic, setTension, toggleMute, isMuted, pauseAudio, setOwnSong, loadOwnSong, clearOwnSong } from './audio.js?v=20261220143840';

// ---------- Renderer, scene, camera ----------
const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0d1a2e);
scene.fog = new THREE.FogExp2(0x0d1a2e, 0.012);

let viewSize = 13; // world units visible vertically
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200);
// Third and first person use a perspective camera, like Roblox or Fortnite.
const pcam = new THREE.PerspectiveCamera(70, 1, 0.05, 200);
let cam = camera;
const CAM_MODES = ['top', 'third', 'first'];
const CAM_NAMES = { third: 'Camera achter Kevin', first: 'Door Kevins ogen', top: 'Bovenaanzicht' };
let camMode = 'top';
let yaw = Math.PI, pitch = 0.34; // yaw: direction the camera looks, same convention as Kevin's facing

// ---------- Quality tiers ----------
// 2 = sharp + bloom + live shadows, 1 = lighter, 0 = for slow laptops.
// The game starts high and steps down by itself when the frame rate drops.
const QUALITY = [
  { ratio: 0.8, bloom: false, shadowEvery: 4, pointShadows: false, msaa: 0 },
  { ratio: 1, bloom: true, shadowEvery: 3, pointShadows: false, msaa: 2 },
  { ratio: Math.min(devicePixelRatio, 1.5), bloom: true, shadowEvery: 2, pointShadows: true, msaa: 4 },
];
const forced = new URLSearchParams(location.search).get('q');
let tier = forced != null ? THREE.MathUtils.clamp(Number(forced) | 0, 0, 2) : 2;
renderer.shadowMap.autoUpdate = false;
let shadowDirty = true;
const shadowsDirty = () => { shadowDirty = true; };

const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }));
const renderPass = new RenderPass(scene, camera);
// High threshold, low strength: only Christmas lights, fire and lamps glow.
const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.35, 0.4, 0.88);
composer.addPass(renderPass);
composer.addPass(bloom);
composer.addPass(new OutputPass());

// Only the camera, no buffers: cheap enough to call every frame while zooming.
function fitCameras() {
  const a = innerWidth / innerHeight;
  camera.left = -viewSize * a / 2;
  camera.right = viewSize * a / 2;
  camera.top = viewSize / 2;
  camera.bottom = -viewSize / 2;
  camera.updateProjectionMatrix();
  pcam.aspect = a;
  pcam.updateProjectionMatrix();
}
function resize() {
  const w = innerWidth, h = innerHeight;
  const q = QUALITY[tier];
  renderer.setPixelRatio(q.ratio);
  renderer.setSize(w, h, false);
  if (composer.renderTarget1.samples !== q.msaa) {
    composer.renderTarget1.samples = composer.renderTarget2.samples = q.msaa;
    composer.renderTarget1.dispose(); composer.renderTarget2.dispose();
  }
  composer.setPixelRatio(q.ratio);
  composer.setSize(w, h);
  // bloom at half resolution is cheaper and looks just as soft
  bloom.setSize(Math.round(w * q.ratio / 2), Math.round(h * q.ratio / 2));
  bloom.enabled = q.bloom;
  fitCameras();
}
addEventListener('resize', resize);
resize();

// ---------- Light ----------
// Cold winter night from above, warm wood bouncing light from below.
scene.add(new THREE.HemisphereLight(0x7d95c9, 0x6a4528, 0.55));
// Cool moonlight falling low through the north-west windows: the window
// frames and muntins cast their shadows across the floors.
const moon = new THREE.DirectionalLight(0xa8c0ff, 1.5);
moon.position.set(-1, 13, -6);
moon.target.position.set(10 * S, 0, 7 * S);
moon.castShadow = true;
moon.shadow.mapSize.set(2048, 2048);
Object.assign(moon.shadow.camera, { left: -19, right: 19, top: 19, bottom: -19, near: 1, far: 60 });
moon.shadow.bias = -0.0006;
moon.shadow.normalBias = 0.02;
scene.add(moon, moon.target);

// ---------- World ----------
const house = buildHouse(scene);
const kevin = createKevin(scene);

// Falling snow around (not inside) the house.
const SNOW = 1800;
const snowPos = new Float32Array(SNOW * 3);
for (let i = 0; i < SNOW; i++) {
  let x, z;
  do { x = -20 + Math.random() * 60; z = -16 + Math.random() * 50; } while (x > -0.5 && x < 20 * S + 0.5 && z > -0.5 && z < 14 * S + 0.5);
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
let paused = false;
let nightTime = 0; // seconds survived
let shake = 0;
let lastTick = -1;
let timeLeft = PREP_TIME;
let selected = TRAPS[0].id;

// ---------- Input ----------
const keys = new Set();
addEventListener('keydown', e => {
  keys.add(e.code);
  if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
  if (e.repeat) return;
  if (phase === 'title' && (e.code === 'Space' || e.code === 'Enter')) return start();
  if (e.code === 'KeyM') return setMute(toggleMute());
  if ((e.code === 'Escape' || e.code === 'KeyP') && (phase === 'prep' || phase === 'night')) return setPaused(!paused);
  if (e.code === 'KeyH') return $('keys-panel').classList.toggle('closed');
  if (e.code === 'KeyV' && (phase === 'prep' || phase === 'night')) return setCamMode(CAM_MODES[(CAM_MODES.indexOf(camMode) + 1) % 3]);
  if (paused || (phase !== 'prep' && phase !== 'night')) return;
  const n = Number(e.key);
  if (n >= 1 && n <= TRAPS.length) select(TRAPS[n - 1].id);
  if (e.code === 'KeyE' || e.code === 'Space' || e.code === 'Enter') placeTrap();
  if (e.code === 'KeyQ' || e.code === 'Backspace') pickUpTrap();
  if (e.code === 'KeyF') whistle();
});
addEventListener('keyup', e => keys.delete(e.code));
addEventListener('blur', () => keys.clear());
addEventListener('wheel', e => {
  if (phase === 'title') return;
  zoomed = true;
  viewSize = THREE.MathUtils.clamp(viewSize + Math.sign(e.deltaY) * 1.2, 8, 24);
  fitCameras();
}, { passive: true });

function readInput(dt) {
  // The touch joystick counts as the keys; pushed all the way it runs.
  const sx = Math.abs(touch.x) > 0.2 ? touch.x : 0, sy = Math.abs(touch.y) > 0.2 ? -touch.y : 0;
  const run = keys.has('ShiftLeft') || keys.has('ShiftRight') || Math.hypot(touch.x, touch.y) > 0.92;
  const iy = THREE.MathUtils.clamp((keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) + sy, -1, 1);
  if (camMode === 'top' && (sx || sy)) {
    // Touch joystick: Kevin walks where you push it, as seen on screen.
    const fx = -Math.sin(camAngle), fz = -Math.cos(camAngle); // screen up, on the floor
    let dx = -fz * sx + fx * sy, dz = fx * sx + fz * sy;
    const len = Math.hypot(dx, dz);
    dx /= len; dz /= len;
    return { world: { dx, dz }, face: null, move: 1, run };
  }
  if (camMode === 'top') {
    // Tank controls: left/right turn Kevin, up/down walk forward/backward.
    const ix = THREE.MathUtils.clamp((keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0) + sx, -1, 1);
    return { turn: ix, move: iy, run };
  }
  // Fortnite-style: A/D step sideways, arrow keys turn the camera, mouse looks around.
  const strafe = THREE.MathUtils.clamp((keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0) + sx, -1, 1);
  yaw -= ((keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0)) * 2.4 * dt;
  const fx = Math.sin(yaw), fz = Math.cos(yaw);
  let dx = fx * iy - fz * strafe, dz = fz * iy + fx * strafe;
  const len = Math.hypot(dx, dz);
  if (len > 0) { dx /= len; dz /= len; }
  return { world: { dx, dz }, face: camMode === 'first' ? yaw : null, move: len > 0 ? 1 : 0, run };
}

// Mouse look with pointer lock (click the game to capture the mouse).
canvas.addEventListener('click', () => {
  if ((phase === 'prep' || phase === 'night') && !paused && camMode !== 'top' && !touch.active) canvas.requestPointerLock?.();
});
// Touch: joystick, drag to look and action buttons.
const touch = setupTouch({
  onLook(dx, dy) {
    if (camMode === 'top' || paused) return;
    yaw -= dx * 0.006;
    pitch = THREE.MathUtils.clamp(pitch + dy * 0.004, camMode === 'first' ? -1.2 : -0.35, 1.2);
  },
  onButton(act) {
    if (paused || (phase !== 'prep' && phase !== 'night')) return;
    if (act === 'place') placeTrap();
    else if (act === 'pickup') pickUpTrap();
    else if (act === 'whistle') whistle();
    else if (act === 'cam') setCamMode(CAM_MODES[(CAM_MODES.indexOf(camMode) + 1) % 3]);
  },
});
addEventListener('mousemove', e => {
  if (document.pointerLockElement !== canvas) return;
  yaw -= e.movementX * 0.0028;
  pitch = THREE.MathUtils.clamp(pitch + e.movementY * 0.0022, camMode === 'first' ? -1.2 : -0.35, 1.2);
});
document.addEventListener('pointerlockchange', () => {
  $('look-hint').hidden = document.pointerLockElement === canvas || camMode === 'top';
  // losing the mouse (Esc) pauses, like in most games
  if (document.pointerLockElement !== canvas && (phase === 'prep' || phase === 'night') && !paused && camMode !== 'top' && lockedOnce) setPaused(true);
  if (document.pointerLockElement === canvas) lockedOnce = true;
});
let lockedOnce = false;

function setCamMode(m) {
  camMode = m;
  if (m !== 'top') { yaw = kevin.state.facing; pitch = m === 'first' ? 0 : 0.34; }
  else document.exitPointerLock?.();
  kevin.group.visible = m !== 'first';
  document.body.dataset.cam = m;
  $('cam-name').textContent = CAM_NAMES[m];
  $('look-hint').hidden = m === 'top' || document.pointerLockElement === canvas;
  toast(`${CAM_NAMES[m]} (V om te wisselen)`, true);
}

// ---------- HUD ----------
const $ = id => document.getElementById(id);
let currentRoom = null;
let toastTimer = 0;

$('trap-bar').innerHTML = TRAPS.map((t, i) => `
  <button type="button" class="slot" data-id="${t.id}" title="${t.name}">
    <span class="key">${i + 1}</span>${ICONS[t.id]}<span class="count"></span>
  </button>`).join('');
// Buttons in the HUD react the moment a finger touches them, so they also work
// while another finger is on the joystick (a 'click' only comes with one finger).
function tap(el, fn) {
  el.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse') return;
    e.preventDefault();
    el.dataset.tapped = '1';
    fn(e);
  });
  el.addEventListener('click', e => {
    if (el.dataset.tapped) { delete el.dataset.tapped; return; } // already handled on touch
    fn(e);
  });
}
tap($('trap-bar'), e => {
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
  if (selected !== id) sfx.click();
  selected = id;
  refreshTraps();
}

function refreshTraps() {
  shadowDirty = true;
  for (const b of $('trap-bar').children) {
    const left = traps.stock[b.dataset.id];
    b.classList.toggle('on', b.dataset.id === selected);
    b.classList.toggle('empty', left === 0);
    b.querySelector('.count').textContent = `×${left}`;
  }
  const def = TRAPS.find(t => t.id === selected);
  $('trap-name').textContent = def.name;
  $('trap-tip').textContent = def.tip;
  $('trap-icon').innerHTML = ICONS[def.id];
  const total = TRAPS.reduce((s, t) => s + t.count, 0);
  $('trap-progress').textContent = `${traps.placed.length} van ${total} vallen gezet`;
  $('trap-fill').style.width = `${traps.placed.length / total * 100}%`;
}

function placeTrap() {
  const r = traps.place(selected, kevin.state.x, kevin.state.z, kevin.state.facing, kevin.state.floor);
  if (!r.ok) { sfx.nope(); return toast(r.why); }
  sfx.place();
  pop(r.x, kevin.state.y + 0.5, r.z, 'Klaar!', 'small');
  toast(`${TRAPS.find(t => t.id === selected).name} geplaatst!`, true);
  // jump to the next trap that is still in stock
  if (traps.stock[selected] === 0) {
    const next = TRAPS.find(t => traps.stock[t.id] > 0);
    if (next) selected = next.id;
  }
  refreshTraps();
}

function pickUpTrap() {
  const p = traps.pickUp(kevin.state.x, kevin.state.z, kevin.state.floor);
  if (!p) { sfx.nope(); return toast('Er ligt geen val dichtbij om op te pakken.'); }
  sfx.pickup();
  selected = p.type;
  toast(`${TRAPS.find(t => t.id === p.type).name} opgepakt.`, true);
  refreshTraps();
}

function updateRoom() {
  const r = roomAt(kevin.state.x, kevin.state.z, kevin.state.floor);
  if (!r || r.id === currentRoom) return;
  currentRoom = r.id;
  $('room-name').textContent = r.name;
}

const fmt = s => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
function updateTimer(dt) {
  if (phase !== 'prep' && phase !== 'night') return;
  timeLeft = Math.max(0, timeLeft - dt);
  const secs = Math.ceil(timeLeft);
  $('timer').textContent = fmt(secs);
  const total = phase === 'prep' ? PREP_TIME : NIGHT_TIME;
  $('timer-fill').style.width = `${(1 - timeLeft / total) * 100}%`;
  $('timer-panel').classList.toggle('hurry', secs <= 10);
  if (secs <= 10 && secs !== lastTick && secs > 0) { lastTick = secs; sfx.tick(); }
  if (timeLeft <= 0) phase === 'prep' ? arrive() : end(true);
}

function start() {
  if (phase !== 'title') return;
  initAudio();
  setMusic('calm');
  phase = 'prep';
  document.body.classList.remove('title');
  $('start').hidden = true;
  $('hud').hidden = false;
  refreshTraps();
  setCamMode('top'); // the angled view from above is the default; V switches
  banner('Fase 1', 'Zet je vallen!');
}

function banner(small, big) {
  const el = $('banner');
  $('banner-small').textContent = small;
  $('banner-big').textContent = big;
  el.hidden = true;
  void el.offsetWidth; // restart the animation
  el.hidden = false;
  sfx.banner();
}

// The burglars arrive: the night phase starts.
function arrive() {
  phase = 'night';
  timeLeft = NIGHT_TIME;
  lastTick = -1;
  document.body.classList.add('night');
  $('keys-panel').classList.add('closed');
  $('phase-name').textContent = 'Fase 2 · Overleven';
  $('timer-label').textContent = 'Politie komt over';
  $('goal-text').textContent = 'Blijf uit hun lichtkegel tot de politie er is. Zoek cadeautjes voor nieuwe vallen en lok ze erin!';
  spawnGift(); spawnGift();
  setMusic('night');
  banner('21:00', 'Daar zijn ze!');
}

const STAR = on => `<svg viewBox="0 0 24 24"><path d="M12 2l3 6.6 7.2.8-5.4 4.9 1.5 7.1L12 17.8 5.7 21.4l1.5-7.1L1.8 9.4 9 8.6z" fill="${on ? '#f2a93b' : 'rgba(246,239,226,0.18)'}" stroke="${on ? '#7a4a10' : 'none'}" stroke-width="1"/></svg>`;
function end(won) {
  phase = won ? 'won' : 'lost';
  keys.clear();
  document.exitPointerLock?.();
  setMusic(null);
  setTension(0);
  $('danger').style.opacity = 0;
  if (won) { sfx.siren(); setTimeout(sfx.win, 900); startPolice(); } else sfx.lose();
  const stars = won ? 1 + (hits.length >= 2) + (hits.length >= 4) : hits.length >= 3 ? 1 : 0;
  $('stars').innerHTML = [0, 1, 2].map(i => STAR(i < stars)).join('');
  $('end-title').textContent = won ? 'Gered!' : 'Gepakt!';
  $('end-sub').textContent = won
    ? 'De politie is er. Harry en Marv worden afgevoerd.'
    : 'Oei, de inbrekers hebben je te pakken. Probeer het nog eens!';
  $('stat-time').textContent = fmt(Math.floor(nightTime));
  $('stat-hits').textContent = hits.length;
  $('stat-traps').textContent = TRAPS.reduce((s, t) => s + t.count - traps.stock[t.id], 0);
  $('summary').innerHTML = hits.length
    ? hits.map(h => `<li>${ICONS[h.type]}<span>${h.who} trapte in: ${TRAPS.find(t => t.id === h.type).name.toLowerCase()}</span></li>`).join('')
    : '<li class="none">Niemand is in een val gelopen.</li>';
  // let the moment land before the results appear
  setTimeout(() => { $('hud').hidden = true; $('end').hidden = false; }, won ? 1600 : 1100);
}

function setPaused(p) {
  paused = p;
  keys.clear();
  $('pause').hidden = !p;
  pauseAudio(p);
  if (p) document.exitPointerLock?.();
  else if (camMode !== 'top' && !touch.active) canvas.requestPointerLock?.();
}

function setMute(m) {
  $('mute-btn').innerHTML = m
    ? '<svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16 9l5 6M21 9l-5 6" stroke="currentColor" stroke-width="2" fill="none"/></svg>'
    : '<svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" stroke="currentColor" stroke-width="2" fill="none"/></svg>';
  $('sound-btn').textContent = m ? 'Geluid: uit' : 'Geluid: aan';
}
setMute(isMuted());

// Comic text that pops up at a spot in the world.
const POW = { cars: 'SLIP!', balls: 'AUW!', ice: 'GLAD!', torch: 'WOESJ!', paint: 'BONK!' };
function pop(x, y, z, text, size) {
  const el = document.createElement('div');
  el.className = 'pow';
  if (size === 'small') el.style.fontSize = '26px';
  el.textContent = text;
  v3.set(x, y, z).project(cam);
  el.style.left = `${(v3.x + 1) / 2 * innerWidth}px`;
  el.style.top = `${(1 - v3.y) / 2 * innerHeight}px`;
  el.style.transform = 'translate(-50%, -100%)';
  $('pops').append(el);
  setTimeout(() => el.remove(), 1300);
}

// Whistle (F): lures every burglar who is not chasing you to where you stand.
let whistleAt = null, whistleCool = 0;
const WHISTLE_COOL = 5;
function whistle() {
  if (paused || phase !== 'night') { if (phase === 'prep') toast('Fluiten werkt pas als de boeven er zijn'); return; }
  if (whistleCool > 0) return sfx.nope();
  const k = kevin.state;
  whistleAt = { x: k.x, z: k.z, floor: k.floor };
  whistleCool = WHISTLE_COOL;
  noise = Math.max(noise, 70);
  sfx.whistle();
  pop(k.x, k.y + 1.9, k.z, '♪ FIEW-FIEUW!', 'small');
}

const NOISE_WORDS = [[25, 'stil'], [60, 'hoorbaar'], [101, 'luid!']];
function updateNight(dt, t, input) {
  if (phase !== 'night') return;
  nightTime += dt;
  const moving = input.move !== 0;
  noise += (moving ? (input.run ? 45 : 6) : -30) * dt;
  noise = Math.min(100, Math.max(0, noise));
  $('noise-fill').style.width = noise + '%';
  $('noise-panel').classList.toggle('loud', noise > 60);
  $('noise-word').textContent = NOISE_WORDS.find(([max]) => noise < max)[1];
  if (whistleCool > 0) whistleCool = Math.max(0, whistleCool - dt);
  $('whistle-btn').classList.toggle('cool', whistleCool > 0);
  const whistled = whistleAt;
  whistleAt = null;
  burglars.update(dt, t, {
    kevin: kevin.state,
    noise,
    whistle: whistled,
    traps,
    onTrap(b, p) {
      traps.consume(p);
      hits.push({ who: b.name, type: p.type });
      sfx.trap(p.type);
      pop(b.x, b.y + 2.2, b.z, POW[p.type]);
      shake = 0.35;
      toast(`${b.name} trapt in de val!`, true);
    },
    onSpot() { sfx.spotted(); },
    onCatch() { if (phase === 'night') end(false); },
    shadowsDirty,
  });
  // someone upstairs is not drawn floating above the hall while Kevin is downstairs
  for (const b of burglars.list) {
    b.g.visible = house.upper.visible || b.y < FLOOR_Y * 0.4;
    if (!b.g.visible) b.cone.visible = false;
  }
  // Danger: how close is a burglar who is after Kevin?
  let danger = 0;
  for (const b of burglars.list) {
    if (b.state !== 'chase') continue;
    const d = Math.hypot(b.x - kevin.state.x, b.z - kevin.state.z) + Math.abs(b.y - kevin.state.y);
    danger = Math.max(danger, 1 - d / 8);
  }
  $('danger').style.opacity = danger.toFixed(2);
  setTension(danger);
}

// ---------- Gifts: new traps to find during the night ----------
const gifts = [];
let giftTimer = 0;
const GIFT_TRAPS = ['cars', 'cars', 'balls', 'balls', 'ice', 'paint'];
function spawnGift() {
  if (gifts.length >= 3) return;
  let p;
  for (let i = 0; i < 30; i++) {
    p = nav.randomPoint();
    if (roomAt(p.x, p.z, p.floor) && Math.hypot(p.x - kevin.state.x, p.z - kevin.state.z) > 4 && !gifts.some(g => Math.hypot(g.x - p.x, g.z - p.z) < 3)) break;
  }
  const g = new THREE.Group();
  const colors = [[0xb3262c, 0xf2a93b], [0x1f6a45, 0xf6efe2], [0x2f6fb3, 0xffd34d]][gifts.length % 3];
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.36, 0.42), new THREE.MeshStandardMaterial({ color: colors[0], emissive: colors[0], emissiveIntensity: 0.35 }));
  box.position.y = 0.3;
  const rib1 = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.38, 0.08), new THREE.MeshStandardMaterial({ color: colors[1] }));
  const rib2 = rib1.clone(); rib2.rotation.y = Math.PI / 2;
  rib1.position.y = rib2.position.y = 0.3;
  const glow = new THREE.Mesh(new THREE.CircleGeometry(0.55, 24), new THREE.MeshBasicMaterial({ color: 0xffd34d, transparent: true, opacity: 0.35, depthWrite: false }));
  glow.rotation.x = -Math.PI / 2; glow.position.y = 0.03;
  g.add(box, rib1, rib2, glow);
  g.position.set(p.x, p.floor * FLOOR_Y, p.z);
  scene.add(g);
  gifts.push({ x: p.x, z: p.z, floor: p.floor, mesh: g, box: [box, rib1, rib2] });
}
function updateGifts(dt, t) {
  if (phase !== 'night') return;
  if ((giftTimer += dt) > 12) { giftTimer = 0; spawnGift(); }
  for (const g of [...gifts]) {
    g.box.forEach(m => { m.rotation.y += dt * 1.5; m.position.y = 0.3 + Math.sin(t * 3 + g.x) * 0.06; });
    g.mesh.visible = house.upper.visible || g.floor === 0;
    if (g.floor === kevin.state.floor && Math.hypot(g.x - kevin.state.x, g.z - kevin.state.z) < 0.7) {
      scene.remove(g.mesh);
      gifts.splice(gifts.indexOf(g), 1);
      const type = GIFT_TRAPS[Math.floor(Math.random() * GIFT_TRAPS.length)];
      traps.stock[type]++;
      selected = type;
      refreshTraps();
      sfx.pickup(); sfx.place();
      pop(g.x, 1, g.z, '+1', 'small');
      toast(`Cadeautje! Nieuwe val: ${TRAPS.find(d => d.id === type).name.toLowerCase()}`, true);
    }
  }
}

// ---------- Police at the end ----------
const police = new THREE.Group();
function startPolice() {
  document.body.classList.add('police');
  const car = new THREE.Group();
  const m = c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.4 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.8, 1.8), m(0xf6efe2));
  body.position.y = 0.6;
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(4.22, 0.2, 1.82), m(0x1d2b4a));
  stripe.position.y = 0.6;
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.6, 1.6), m(0x2b3a55));
  cabin.position.set(-0.2, 1.3, 0);
  car.add(body, stripe, cabin);
  const red = new THREE.PointLight(0xff2020, 0, 14, 1.2), blue = new THREE.PointLight(0x2060ff, 0, 14, 1.2);
  red.position.set(-0.4, 1.9, 0); blue.position.set(0.4, 1.9, 0);
  [[-0.4, 0xff2020], [0.4, 0x2060ff]].forEach(([x, c]) => {
    const l = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.2, 0.5), new THREE.MeshBasicMaterial({ color: c }));
    l.position.set(x, 1.7, 0);
    car.add(l);
  });
  car.add(red, blue);
  [-1.4, 1.4].forEach(x => [-0.9, 0.9].forEach(z => {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.25, 14), m(0x151515));
    w.rotation.x = Math.PI / 2;
    w.position.set(x, 0.35, z);
    car.add(w);
  }));
  car.position.set(-14, 0, 26.5 * S);
  police.add(car);
  police.userData = { car, red, blue };
  scene.add(police);
}
function updatePolice(dt, t) {
  const u = police.userData;
  if (!u.car) return;
  if (u.car.position.x < 9.3 * S) u.car.position.x = Math.min(9.3 * S, u.car.position.x + dt * 14);
  const on = Math.sin(t * 12) > 0;
  u.red.intensity = on ? 12 : 0;
  u.blue.intensity = on ? 0 : 12;
}

$('start-btn').addEventListener('click', start);
tap($('ready-btn'), () => phase === 'prep' && arrive());
$('again-btn').addEventListener('click', () => location.reload());
$('restart-btn').addEventListener('click', () => location.reload());
$('resume-btn').addEventListener('click', () => setPaused(false));
tap($('pause-btn'), () => setPaused(true));
tap($('mute-btn'), () => setMute(toggleMute()));
$('sound-btn').addEventListener('click', () => setMute(toggleMute()));

// Your own music: a song file from your computer, kept in this browser only.
function showSong(name) {
  $('song-name').hidden = !name;
  $('song-name').textContent = name ? `Speelt: ${name}` : '';
  $('song-clear').hidden = !name;
  $('song-btn').textContent = name ? 'Ander liedje kiezen' : 'Eigen muziek kiezen';
  $('song-btn2').textContent = name ? `Eigen muziek: ${name}` : 'Eigen muziek kiezen';
}
const pickSong = () => $('song-file').click();
$('song-btn').addEventListener('click', pickSong);
$('song-btn2').addEventListener('click', pickSong);
$('song-file').addEventListener('change', async e => {
  const f = e.target.files[0];
  if (!f) return;
  await setOwnSong(f);
  showSong(f.name);
  e.target.value = '';
});
$('song-clear').addEventListener('click', async () => {
  await clearOwnSong();
  showSong(null);
  if (phase === 'prep') setMusic('calm'); else if (phase === 'night') setMusic('night');
});
loadOwnSong().then(showSong);
tap($('keys-toggle'), () => $('keys-panel').classList.toggle('closed'));
addEventListener('blur', () => (phase === 'prep' || phase === 'night') && setPaused(true));
tap($('cam-btn'), () => setCamMode(CAM_MODES[(CAM_MODES.indexOf(camMode) + 1) % 3]));

// ---------- Labels that float above the house ----------
const labelBox = $('labels');
labelBox.innerHTML = SPOTS.map(s => `<div class="spot-label" data-id="${s.id}"><b>${s.label}</b><span>${s.fits}</span></div>`).join('') +
  '<div class="press-e" id="press-e"><kbd class="mouse-only">E</kbd> zetten</div>' +
  burglars.list.map(b => `<div class="tag"><p class="bubble"></p><b>${b.name}</b></div>`).join('');
const tagEls = [...labelBox.querySelectorAll('.tag')];
const spotEls = [...labelBox.querySelectorAll('.spot-label')];
const v3 = new THREE.Vector3();
let lastHint = null;
function toScreen(x, y, z, el) {
  v3.set(x, y, z).project(cam);
  el.style.visibility = v3.z > 1 ? 'hidden' : '';
  el.style.transform = `translate(-50%, -100%) translate(${(v3.x + 1) / 2 * innerWidth}px, ${(1 - v3.y) / 2 * innerHeight}px)`;
}
function updateLabels(ok) {
  labelBox.hidden = phase !== 'prep' && phase !== 'night';
  if (labelBox.hidden) return;
  labelBox.classList.toggle('night', phase === 'night');
  burglars.list.forEach((b, i) => {
    const el = tagEls[i];
    el.hidden = !b.body.visible || !b.g.visible;
    if (el.hidden) return;
    const bub = el.firstChild;
    if (bub.textContent !== b.bubble) bub.textContent = b.bubble;
    bub.hidden = !b.bubble;
    el.classList.toggle('chase', b.state === 'chase');
    el.classList.toggle('stunned', b.state === 'stunned');
    toScreen(b.x, b.y + 2.3 * b.scale, b.z, el);
  });
  const def = TRAPS.find(t => t.id === selected);
  spotEls.forEach((el, i) => {
    const s = SPOTS[i];
    const taken = traps.spotTaken(s.id);
    el.classList.toggle('hot', !!def.spots?.includes(s.id) && !taken && traps.stock[selected] > 0);
    el.classList.toggle('taken', taken);
    el.querySelector('span').textContent = taken ? 'bezet' : s.fits;
    el.hidden = s.floor !== (house.upper.visible ? 1 : 0); // only the labels of the floor you are looking at
    toScreen(s.x, s.y + 2.7, s.z, el);
  });
  const pe = $('press-e');
  pe.hidden = !ok;
  if (ok) toScreen(kevin.state.x, kevin.state.y + 1.7, kevin.state.z, pe);
}

// ---------- Cutaway walls ----------
// Walls between the camera and Kevin sink down so you can always see him.
const LOW = 0.35;
function updateWalls(dt) {
  const { x, z, floor } = kevin.state;
  // The first floor is only drawn when Kevin is up there (or high on the stairs).
  house.upper.visible = phase !== 'title' && kevin.state.y > FLOOR_Y * 0.4;
  for (const w of house.walls) {
    const inFront = w.floor === floor && (w.alongX ? w.fixed > z + 0.3 : w.fixed > x + 0.3);
    // on the title screen the whole house is a dollhouse with low walls
    const target = phase === 'title' ? Math.min(w.fullH, 1.1) : camMode !== 'top' ? w.fullH : inFront ? LOW : w.fullH;
    const before = w.h;
    w.h += (target - w.h) * Math.min(1, dt * 8);
    if (Math.abs(w.h - target) < 0.005) w.h = target;
    if (w.h !== before) shadowDirty = true;
    w.mesh.scale.y = w.h / WALL_H;
    if (w.deco) w.deco.visible = w.h > 1.8;
  }
}

// ---------- Minimap ----------
const mm = $('minimap').getContext('2d');
const MS = 22 / S; // pixels per metre on the 440 x 308 canvas (the house is S x the floor plan)
const TRAP_COLORS = { cars: '#d23b3b', balls: '#2f8fd8', ice: '#bfe6ff', torch: '#ff8a2a', paint: '#f6efe2' };
function drawMinimap(t) {
  if ($('hud').hidden) return;
  mm.clearRect(0, 0, 440, 308);
  mm.fillStyle = 'rgba(160, 110, 70, 0.35)';
  mm.fillRect(0, 0, 440, 308);
  const kf = kevin.state.floor;
  const room = roomAt(kevin.state.x, kevin.state.z, kf);
  if (room) {
    mm.fillStyle = 'rgba(242, 169, 59, 0.25)';
    mm.fillRect(room.x0 * 22, room.z0 * 22, (room.x1 - room.x0) * 22, (room.z1 - room.z0) * 22);
  }
  for (const w of house.walls) {
    if (w.floor !== kf) continue;
    mm.strokeStyle = w.door ? (w.mesh.visible ? '#8c4a2a' : '#ff5050') : '#f6efe2';
    mm.lineWidth = w.door ? 6 : 4;
    mm.beginPath();
    if (w.alongX) { mm.moveTo(w.min * MS, w.fixed * MS); mm.lineTo(w.max * MS, w.fixed * MS); }
    else { mm.moveTo(w.fixed * MS, w.min * MS); mm.lineTo(w.fixed * MS, w.max * MS); }
    mm.stroke();
  }
  // the staircase
  mm.fillStyle = 'rgba(246, 239, 226, 0.25)';
  mm.fillRect(10.6 * 22, 7.03 * 22, 1.2 * 22, 5.6 * 22);
  for (const p of traps.placed) {
    if (p.floor !== kf) continue;
    mm.fillStyle = TRAP_COLORS[p.type];
    mm.beginPath(); mm.arc(p.x * MS, p.z * MS, 7, 0, 7); mm.fill();
  }
  for (const g of gifts) {
    if (g.floor !== kf) continue;
    mm.fillStyle = '#ffd34d';
    mm.fillRect(g.x * MS - 6, g.z * MS - 6, 12, 12);
  }
  if (phase === 'night') {
    for (const b of burglars.list) {
      if (!b.body.visible) continue;
      mm.globalAlpha = b.floor === kf ? 1 : 0.35; // a burglar on the other floor
      const x = Math.min(436, Math.max(4, b.x * MS)), z = Math.min(304, Math.max(4, b.z * MS));
      // view cone, same shape as on the floor
      if (b.cone.visible) {
        const c = b.cone.geometry.attributes.position.array;
        mm.fillStyle = b.state === 'chase' ? 'rgba(255, 60, 60, 0.35)' : 'rgba(255, 243, 176, 0.25)';
        mm.beginPath(); mm.moveTo(c[0] * MS, c[2] * MS);
        for (let i = 3; i < c.length; i += 3) mm.lineTo(c[i] * MS, c[i + 2] * MS);
        mm.closePath(); mm.fill();
      }
      mm.fillStyle = b.state === 'stunned' ? '#5cff8a' : '#ff4040';
      mm.beginPath(); mm.arc(x, z, 10, 0, 7); mm.fill();
      mm.fillStyle = '#111'; mm.font = '900 13px Nunito, sans-serif'; mm.textAlign = 'center'; mm.textBaseline = 'middle';
      mm.fillText(b.name[0], x, z + 1);
      mm.globalAlpha = 1;
    }
  }
  // Kevin as an arrow
  const k = kevin.state;
  mm.save();
  mm.translate(k.x * MS, k.z * MS);
  mm.rotate(-k.facing + Math.PI);
  mm.fillStyle = '#ffd34d';
  mm.strokeStyle = '#7a1d10'; mm.lineWidth = 2;
  mm.beginPath(); mm.moveTo(0, -13); mm.lineTo(9, 9); mm.lineTo(0, 4); mm.lineTo(-9, 9); mm.closePath();
  mm.fill(); mm.stroke();
  mm.restore();
}

// ---------- Loop ----------
const camTarget = new THREE.Vector3(10 * S, 0, 7 * S);
let camAngle = Math.PI / 4;
let zoomed = false;
const clock = new THREE.Clock();
let frameNo = 0;

// Watch the frame rate for a few seconds at a time and step quality down
// when it is too low. Never steps back up, so it does not keep flipping.
let fpsStart = performance.now(), fpsFrames = 0, slowWindows = 0;
function applyTier() {
  const q = QUALITY[tier];
  for (const l of house.lights) if (l.light.userData.shadow) l.light.castShadow = q.pointShadows;
  // the far street lamps are the first to go on slow machines
  for (const l of house.lights) if (l.light.userData.minor) l.light.visible = tier > 0;
  shadowDirty = true;
  resize();
}
function watchFps() {
  const now = performance.now();
  if (forced != null || document.hidden || paused) { fpsStart = now; fpsFrames = 0; return; }
  fpsFrames++;
  if (now - fpsStart < 2000) return;
  const fps = fpsFrames * 1000 / (now - fpsStart);
  fpsStart = now; fpsFrames = 0;
  slowWindows = fps < 45 ? slowWindows + 1 : 0;
  if (slowWindows >= 2 && tier > 0) { tier--; slowWindows = 0; applyTier(); fpsStart = performance.now(); }
}
function frame() {
  const rawDt = Math.min(clock.getDelta(), 0.05);
  const dt = paused ? 0 : rawDt;
  const t = clock.elapsedTime;

  const playing = phase === 'prep' || phase === 'night';
  const input = playing && !paused ? readInput(dt) : { turn: 0, move: 0 };
  kevin.update(dt, input, house.colliders);
  updateNight(dt, t, input);
  updateRoom();
  updateTimer(dt);
  updatePolice(dt, t);
  updateGifts(dt, t);
  const hint = traps.update(t, selected, kevin.state.x, kevin.state.z, kevin.state.facing, phase === 'prep' || phase === 'night', kevin.state.y, kevin.state.floor, house.upper.visible);
  if (hint.text !== lastHint) { lastHint = hint.text; $('trap-howto').textContent = hint.text; $('trap-howto').classList.toggle('ok', hint.ok); }
  updateWalls(rawDt);

  // Camera: a slow sweep over the house on the title screen, then follows Kevin.
  const title = phase === 'title';
  if (title || camMode === 'top') {
    cam = camera;
    const want = title ? 19 * S : 13;
    if (Math.abs(viewSize - want) > 0.01 && !zoomed) { viewSize += (want - viewSize) * Math.min(1, rawDt * 2); fitCameras(); }
    const focus = title ? new THREE.Vector3(10 * S, 0, 7 * S) : new THREE.Vector3(kevin.state.x, kevin.state.y + 0.6, kevin.state.z);
    camTarget.lerp(focus, Math.min(1, rawDt * (title ? 1 : 5)));
    const ang = Math.PI / 4 + (title ? Math.sin(t * 0.12) * 0.35 : 0);
    camAngle += (ang - camAngle) * Math.min(1, rawDt * 2);
    camera.position.set(camTarget.x + Math.sin(camAngle) * 19.8, camTarget.y + 17, camTarget.z + Math.cos(camAngle) * 19.8);
    camera.lookAt(camTarget);
  } else {
    cam = pcam;
    const k = kevin.state;
    if (camMode === 'first') {
      pcam.position.set(k.x + Math.sin(k.facing) * 0.12, k.y + 1.2, k.z + Math.cos(k.facing) * 0.12);
      pcam.lookAt(pcam.position.x + Math.sin(yaw) * Math.cos(pitch), k.y + 1.2 - Math.sin(pitch), pcam.position.z + Math.cos(yaw) * Math.cos(pitch));
    } else {
      // behind and above Kevin; pulled in when a wall is in the way
      const want = 4.3;
      const back = yaw + Math.PI;
      const room = nav.sightDist(k.x, k.z, back, want + 0.4, k.floor) - 0.35;
      const dist = Math.max(0.6, Math.min(want, room) * Math.cos(pitch));
      pcam.position.set(k.x + Math.sin(back) * dist, k.y + 1.25 + Math.sin(pitch) * want, k.z + Math.cos(back) * dist);
      pcam.lookAt(k.x, k.y + 1.0, k.z);
    }
  }
  if (shake > 0) {
    shake -= rawDt;
    cam.position.x += (Math.random() - 0.5) * shake;
    cam.position.y += (Math.random() - 0.5) * shake;
  }
  updateLabels(hint.ok);
  drawMinimap(t);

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

  for (const f of house.flames) {
    const k = 0.8 + 0.25 * Math.sin(t * 11 + f.phase) * Math.sin(t * 6.1 + f.phase * 2);
    f.m.scale.set(1 - (k - 1) * 0.5, k, 1 - (k - 1) * 0.5);
  }

  // Shadows are static (characters use soft blob shadows), so the shadow maps
  // are only redrawn when something that casts one changes: a wall sinking,
  // a door opening or a trap being placed.
  if (shadowDirty && frameNo % QUALITY[tier].shadowEvery === 0) { renderer.shadowMap.needsUpdate = true; shadowDirty = false; }
  frameNo++;
  renderPass.camera = cam;
  if (QUALITY[tier].bloom) composer.render(); else renderer.render(scene, cam);
  watchFps();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Handy for testing in the browser console.
applyTier();
// Compile every shader up front (burglars included, though still hidden), so
// the game does not hitch the first time something new appears on screen.
for (const b of burglars.list) b.body.visible = true;
renderer.compile(scene, pcam);
for (const b of burglars.list) b.body.visible = false;
window.game = { get tier() { return tier; }, set tier(v) { tier = v; applyTier(); }, renderer, setCamMode, get yaw() { return yaw; }, set yaw(v) { yaw = v; }, kevin, house, traps, burglars, nav, start, arrive, end, get phase() { return phase; }, get timeLeft() { return timeLeft; }, set timeLeft(v) { timeLeft = v; } };
