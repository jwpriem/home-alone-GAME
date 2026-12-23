import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { LEVEL, MAX_LEVEL } from './level.js?v=20261223134635';
import * as account from './account.js?v=20261223134635';
import { buildHouse, roomAt, WALL_H, S, FLOOR_Y, floorY, RAMPS } from './house.js?v=20261223134635';
import { createTrapManager, TRAPS, ICONS, SPOTS } from './traps.js?v=20261223134635';
import { createNav } from './nav.js?v=20261223134635';
import { createBurglars } from './burglars.js?v=20261223134635';
import { createKevin } from './kevin.js?v=20261223134635';
import { createSnowballs } from './snow.js?v=20261223134635';
import { createStreet } from './street.js?v=20261223134635';
import { createIntro } from './intro.js?v=20261223134635';
import { createIntro4 } from './intro4.js?v=20261223134635';
import { createIntro5 } from './intro5.js?v=20261223134635';
import { createCity } from './city.js?v=20261223134635';
import { setupTouch } from './touch.js?v=20261223134635';
import { initAudio, sfx, setMusic, setTension, toggleMute, isMuted, pauseAudio, setOwnSong, loadOwnSong, clearOwnSong, cachedSharedSong, setSharedSong, sharedSongName } from './audio.js?v=20261223134635';

// ---------- Renderer, scene, camera ----------
const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;

if (LEVEL >= 2) document.body.classList.add('level2');
if (LEVEL === 3) document.body.classList.add('level3');
if (LEVEL === 4) document.body.classList.add('level4');
if (LEVEL === 5) document.body.classList.add('level5');
if (LEVEL === 1) document.body.classList.add('level1');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0d1a2e);
scene.fog = new THREE.FogExp2(0x0d1a2e, 0.012);

let viewSize = 13; // world units visible vertically
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200);
// Third and first person use a perspective camera, like Roblox or Fortnite.
const pcam = new THREE.PerspectiveCamera(70, 1, 0.05, 200);
let cam = camera;
const CAM_MODES = ['top', 'third', 'first'];
const CAM_NAMES = LEVEL >= 4 ? { third: 'Camera achter je', first: 'Door je eigen ogen', top: 'Bovenaanzicht' } : { third: 'Camera achter Kevin', first: 'Door Kevins ogen', top: 'Bovenaanzicht' };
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
const hemi = new THREE.HemisphereLight(0x7d95c9, 0x6a4528, 0.55);
scene.add(hemi);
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
if (LEVEL === 3) Object.assign(kevin.state, { x: 9.3 * S, z: 19 * S, facing: 0 }); // level 3: out on the front path
if (LEVEL === 4) Object.assign(kevin.state, { x: 7.0 * S, z: 11.8 * S, facing: Math.PI }); // level 4: in the hotel lobby
if (LEVEL === 5) Object.assign(kevin.state, { x: 9.3 * S, z: 17.4 * S, facing: 0 }); // level 5: just outside the hotel's revolving door
const KEVIN_START = { x: kevin.state.x, z: kevin.state.z, y: 0, floor: 0, facing: kevin.state.facing };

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
const PREP_TIME = LEVEL === 5 ? 30 : LEVEL >= 2 ? 150 : 180; // seconds until the burglars arrive
const traps = createTrapManager(scene, house.colliders);
let phase = 'title'; // title -> prep -> night -> won | lost
const NIGHT_TIME = LEVEL === 5 ? 70 : LEVEL === 2 ? 210 : LEVEL >= 3 ? 180 : 120;
const TAXI_WAIT = 60; // level 5: after NIGHT_TIME the taxi arrives and waits this long
let nightTotal = NIGHT_TIME; // level 1: until the police arrive; level 2: to get them in the pit
const nav = createNav(house.colliders);
const burglars = createBurglars(scene, nav, house.doors);
const street = LEVEL === 3 ? createStreet(scene, house, nav) : null;
const city = LEVEL === 5 ? createCity(scene, house) : null;
// level 3: where they try to break in, and which way they face there
const GOALS = { front: { x: 10 * S, z: 33.0 * S, fx: 0, fz: 1 }, garage: { x: 16.0 * S, z: 39.5 * S, fx: -1, fz: 0 } };
let breakIn = 0; // level 3: how far they got with breaking in, 0..100
let noise = 0;
const hits = [];
// Score: the same sum as the server's submit_score (which checks it again).
let combos = 0, spotted = 0, prepLeft = 0;
const lastHitAt = new Map();
function addHit(b, type) {
  hits.push({ who: b.name, type });
  // two hits on the same burglar within 5 seconds is a combo
  const prev = lastHitAt.get(b);
  if (prev !== undefined && nightTime - prev <= 5) { combos++; lastHitAt.delete(b); toast('Combo! +50', true); }
  else lastHitAt.set(b, nightTime);
}
const STAR_AT = LEVEL === 2 || LEVEL === 4 ? [900, 1600, 2300] : LEVEL === 3 || LEVEL === 5 ? [900, 1500, 2100] : [800, 1400, 2000];
function scoreOf(st) {
  const hitsN = Math.min(st.hits, LEVEL === 2 ? 50 : LEVEL >= 3 ? 40 : 11);
  let total = hitsN * 100 + Math.min(st.combos, Math.floor(hitsN / 2)) * 50 + st.prep_left * 2;
  if (st.won) total += 500 + Math.max(0, 300 - 50 * st.spotted) + (LEVEL === 2 || LEVEL >= 4 ? st.night_left * 3 : 0);
  return total;
}
let paused = false;
let nightTime = 0; // seconds survived
let shake = 0;
let lastTick = -1;
let timeLeft = PREP_TIME;
let selected = TRAPS[0].id;

// ---------- Input ----------
const keys = new Set();
addEventListener('keydown', e => {
  if (e.target.closest?.('input, textarea')) return;
  keys.add(e.code);
  if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
  if (e.repeat) return;
  if (phase === 'title' && (e.code === 'Space' || e.code === 'Enter')) return start();
  if (phase === 'intro' && (e.code === 'Space' || e.code === 'Enter' || e.code === 'Escape')) return endIntro();
  if (e.code === 'KeyM') return setMute(toggleMute());
  if ((e.code === 'Escape' || e.code === 'KeyP') && (phase === 'prep' || phase === 'night')) return setPaused(!paused);
  if (e.code === 'KeyH') return $('keys-panel').classList.toggle('closed');
  if (e.code === 'KeyV' && (phase === 'prep' || phase === 'night')) return setCamMode(CAM_MODES[(CAM_MODES.indexOf(camMode) + 1) % 3]);
  if (paused || (phase !== 'prep' && phase !== 'night')) return;
  const n = Number(e.key);
  if (n >= 1 && n <= TRAPS.length) select(TRAPS[n - 1].id);
  if (e.code === 'KeyE' || e.code === 'Space' || e.code === 'Enter') action();
  if (e.code === 'KeyQ' || e.code === 'Backspace') pickUpTrap();
  if (e.code === 'KeyF') whistle();
  if (e.code === 'KeyR') toggleLamp();
  if (e.code === 'KeyG') throwSnow();
  if (e.code === 'KeyT') slamGarage();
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
    if (act === 'place') action();
    else if (act === 'lamp') toggleLamp();
    else if (act === 'pickup') pickUpTrap();
    else if (act === 'whistle') whistle();
    else if (act === 'snow') throwSnow();
    else if (act === 'garage') slamGarage();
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
  const total = phase === 'prep' ? PREP_TIME : nightTotal;
  $('timer-fill').style.width = `${(1 - timeLeft / total) * 100}%`;
  $('timer-panel').classList.toggle('hurry', secs <= 10);
  if (secs <= 10 && secs !== lastTick && secs > 0) { lastTick = secs; sfx.tick(); }
  if (timeLeft <= 0 && phase === 'night' && city && !taxiCalled) return taxiArrives();
  if (timeLeft <= 0) phase === 'prep' ? arrive() : LEVEL === 2 || LEVEL >= 4 ? end(false, 'time') : end(true);
}

function start() {
  if (phase !== 'title' || !$('auth').hidden || !$('board').hidden || !$('admin').hidden || LEVEL > account.state.maxLevel) return;
  initAudio();
  setMusic('calm');
  document.body.classList.remove('title');
  $('start').hidden = true;
  // level 1 opens with the family leaving in a taxi
  if (LEVEL === 1 || LEVEL === 4 || LEVEL === 5) {
    phase = 'intro';
    intro = LEVEL === 5 ? createIntro5(scene, { kevin, burglars }) : LEVEL === 4 ? createIntro4(scene, { kevin, burglars }) : createIntro(scene);
    $('intro').hidden = false;
    document.body.classList.add('cinema');
    return;
  }
  beginPrep();
}
let intro = null, camLow = 0;
const bubbles = [];
function endIntro() {
  if (phase !== 'intro') return;
  intro.dispose();
  intro = null;
  $('intro').hidden = true;
  for (const el of bubbles) el.hidden = true;
  kevin.state.react = 0;
  // skipped halfway (for example still at the station): put him back where the level starts
  Object.assign(kevin.state, KEVIN_START);
  camTarget.set(kevin.state.x, 0.6, kevin.state.z);
  camLow = 0;
  document.body.classList.remove('cinema');
  beginPrep();
}
function updateIntro(dt) {
  if (phase !== 'intro') return null;
  const r = intro.update(dt, kevin.state, camAngle);
  if ($('intro-caption').textContent !== r.caption) {
    $('intro-caption').textContent = r.caption;
    $('intro-caption').classList.remove('show'); void $('intro-caption').offsetWidth; $('intro-caption').classList.add('show');
  }
  $('intro-caption').hidden = !r.caption;
  kevin.state.react = r.react || 0;
  if (city) city.jam.visible = !!r.jam;
  if (r.close) kevin.state.facing = camAngle; // look straight into the camera
  if (r.done) { endIntro(); return null; }
  return r;
}
function beginPrep() {
  phase = 'prep';
  $('hud').hidden = false;
  refreshTraps();
  setCamMode('top'); // the angled view from above is the default; V switches
  if (LEVEL === 2) $('goal-text').textContent = 'Zet je vallen in huis, in de kelder en in de tuin. Leg een ijsbaan voor de sneeuwkuil!';
  if (LEVEL === 4) $('goal-text').textContent = 'Zet je vallen in het hotel. Zeepsop bij de draaideur of de keuken, verfblikken boven aan de grote trap!';
  if (LEVEL === 5) $('goal-text').textContent = 'Ze zitten nog even vast in de draaideur. Leg snel vallen voor de deur! Daarna: rennen naar de taxi.';
  if (LEVEL === 3) $('goal-text').textContent = 'Zet je vallen op straat, op de weg naar het huis van de buren (overkant). Leg ijs voor hun voordeur en garage!';
  banner(LEVEL >= 2 ? `Level ${LEVEL}` : 'Fase 1', 'Zet je vallen!');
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
  prepLeft = Math.ceil(timeLeft);
  phase = 'night';
  timeLeft = NIGHT_TIME;
  lastTick = -1;
  document.body.classList.add('night');
  $('keys-panel').classList.add('closed');
  $('phase-name').textContent = 'Fase 2 · Overleven';
  $('timer-label').textContent = 'Politie komt over';
  $('goal-text').textContent = LEVEL === 2
    ? 'Lok Harry en Marv in de sneeuwkuil in de tuin. Fluit (F) om ze te lokken. Ontsnap met de zipline op het dak!'
    : 'Blijf uit hun lichtkegel tot de politie er is. Zoek cadeautjes voor nieuwe vallen en lok ze erin!';
  if (LEVEL === 2) $('timer-label').textContent = 'Tijd over';
  if (LEVEL === 3) {
    $('goal-text').textContent = 'Houd Harry en Marv weg van het buurhuis tot middernacht. Sneeuwballen (G), de garagedeur (T) en de buurman met de schep helpen je!';
    $('timer-label').textContent = 'Middernacht over';
  }
  if (LEVEL === 4) {
    $('goal-text').textContent = 'Pak hun plan uit kamer 13 (boven) en ontsnap door de draaideur! Lift: E in de goederenlift. Draaideur: T.';
    $('timer-label').textContent = 'Tijd over';
    spawnPlan();
  }
  if (LEVEL === 5) {
    $('goal-text').textContent = 'Rennen! Gooi dingen om (E bij een gele ring), spring op een bagagekar (E) en gooi sneeuwballen (G). Over een minuut komt de taxi naar het taxiplein achter het park!';
    $('timer-label').textContent = 'Taxi komt over';
    $('phase-name').textContent = 'Fase 2 · De achtervolging';
    pop(9.3 * S, 2.4, 14.4 * S, 'KRAK!');
    shake = 0.4;
  }
  spawnGift(); spawnGift();
  setMusic('night');
  banner(LEVEL === 3 ? '23:57' : LEVEL === 4 ? '22:00' : LEVEL === 5 ? 'De deur is los!' : '21:00', LEVEL === 2 ? 'Ze komen via de kelder!' : LEVEL === 3 ? 'Ze komen de straat in!' : LEVEL === 4 ? 'Ze zijn terug in het hotel!' : LEVEL === 5 ? 'Rennen!' : 'Daar zijn ze!');
}

const STAR = on => `<svg viewBox="0 0 24 24"><path d="M12 2l3 6.6 7.2.8-5.4 4.9 1.5 7.1L12 17.8 5.7 21.4l1.5-7.1L1.8 9.4 9 8.6z" fill="${on ? '#f2a93b' : 'rgba(246,239,226,0.18)'}" stroke="${on ? '#7a4a10' : 'none'}" stroke-width="1"/></svg>`;
const STREET_HITS = { tip: 'kreeg iets op zijn hoofd dat je omgooide', rink: 'gleed uit op de ijsbaan', cart: 'werd omvergereden door de bagagekar', spin: 'werd rondgeslingerd door de draaideur', garage: 'kreeg de garagedeur op zijn hoofd', shovel: 'kreeg een klap met de schep van de buurman', plow: 'werd omvergeduwd door de sneeuwschuiver' };
const PIT_ICON = '<svg viewBox="0 0 40 40"><ellipse cx="20" cy="26" rx="16" ry="8" fill="#2a3442"/><ellipse cx="20" cy="26" rx="16" ry="8" fill="none" stroke="#f1f5fb" stroke-width="3"/><circle cx="20" cy="17" r="6" fill="#e9b894"/></svg>';
function end(won, why) {
  phase = won ? 'won' : 'lost';
  keys.clear();
  document.exitPointerLock?.();
  setMusic(null);
  setTension(0);
  $('danger').style.opacity = 0;
  if (won && LEVEL >= 4) sfx.win();
  else if (won) { sfx.siren(); setTimeout(sfx.win, 900); startPolice(); } else sfx.lose();
  $('next-btn').hidden = !(won && LEVEL < MAX_LEVEL);
  $('next-btn').textContent = `Naar level ${LEVEL + 1}`;
  $('saved-msg').hidden = true;
  if (won && LEVEL < MAX_LEVEL) account.levelWon(LEVEL).then(opened => {
    if (!opened) return;
    $('saved-msg').textContent = account.state.user
      ? `Level ${LEVEL + 1} is vrijgespeeld en bewaard in je account!`
      : `Level ${LEVEL + 1} is vrijgespeeld! Log in op het startscherm om dit te bewaren.`;
    $('saved-msg').hidden = false;
  });
  const stats = { won, hits: hits.length, combos, prep_left: prepLeft, spotted, night_left: won && (LEVEL === 2 || LEVEL === 4 || (LEVEL === 5 && taxiCalled)) ? Math.floor(timeLeft) : 0 };
  const score = scoreOf(stats);
  const stars = STAR_AT.filter(n => score >= n).length;
  $('score').textContent = score;
  $('record').hidden = true;
  showBoard($('end-board'), account.state.user ? 'Je score wordt bewaard...' : 'Log in op het startscherm om mee te doen op de ranglijst.', !account.state.user);
  if (account.state.user) {
    account.submitScore(LEVEL, stats).then(r => {
      if (r) { $('score').textContent = r.score; $('record').hidden = !r.record; }
      showBoard($('end-board'), r?.record ? '' : `Je beste score: ${r?.best ?? score}`);
    }).catch(e => { console.warn('score', e); showBoard($('end-board'), 'Je score kon niet bewaard worden.'); });
  }
  $('stars').innerHTML = [0, 1, 2].map(i => STAR(i < stars)).join('');
  $('end-title').textContent = won ? (LEVEL === 2 ? 'Gevangen!' : LEVEL === 3 ? 'Vrolijk kerstfeest!' : LEVEL >= 4 ? 'Ontsnapt!' : 'Gered!') : why === 'time' ? 'Te laat!' : why === 'break' ? 'Ingebroken!' : 'Gepakt!';
  $('end-sub').textContent = won
    ? (LEVEL === 5 ? 'De taxi rijdt weg, op naar het Stadstheater! Daar willen Sjaak en Dirk op kerstavond de kerstpot leeghalen... maar jij kent hun plan.' : LEVEL === 4 ? 'Je hebt hun plan en bent het hotel uit! Nu weet je precies wat ze met kerst van plan zijn bij het theater...' : LEVEL === 2 ? 'Harry en Marv zitten vast in de sneeuwkuil. De politie haalt ze er zo uit.' : LEVEL === 3 ? 'Middernacht! De politie is er, het buurhuis is veilig en de kerkklok luidt.' : 'De politie is er. Harry en Marv worden afgevoerd.')
    : why === 'break' ? 'Harry en Marv zijn het huis van de buren binnengekomen. Houd ze de volgende keer weg van de deuren!'
    : why === 'time' && LEVEL === 5 ? 'Te laat: de taxi is zonder jou vertrokken. Ren de volgende keer meteen naar het taxiplein als hij er is!'
    : why === 'time' && LEVEL === 4 ? 'Te laat: de boeven hebben hun plan weer opgehaald. Wees de volgende keer sneller bij kamer 13!'
    : why === 'time' ? 'De boeven zijn ervandoor gegaan. Lok ze sneller in de sneeuwkuil!' : 'Oei, de inbrekers hebben je te pakken. Probeer het nog eens!';
  $('stat-time').textContent = fmt(Math.floor(nightTime));
  $('stat-hits').textContent = hits.length;
  $('stat-traps').textContent = TRAPS.reduce((s, t) => s + t.count - traps.stock[t.id], 0);
  $('summary').innerHTML = hits.length
    ? hits.map(h => h.type === 'pit' ? `<li>${PIT_ICON}<span>${h.who} viel in de sneeuwkuil</span></li>`
      : h.type === 'blind' ? `<li>${ICONS.blind}<span>${h.who} werd verblind door de zaklamp</span></li>`
      : STREET_HITS[h.type] ? `<li>${ICONS[h.type]}<span>${h.who} ${STREET_HITS[h.type]}</span></li>`
      : `<li>${ICONS[h.type]}<span>${h.who} trapte in: ${TRAPS.find(t => t.id === h.type).name.toLowerCase()}</span></li>`).join('')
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
const POW = { cart: 'KARRR!', soap: 'GLIBBER!', cars: 'SLIP!', balls: 'AUW!', ice: 'GLAD!', torch: 'WOESJ!', paint: 'BONK!', slide: 'WIEE!', lights: 'STRUIKEL!', sled: 'WIEE!' };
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
// Snowballs: as many as you like, but only outside.
const snow = createSnowballs(scene, house.colliders, { baubles: LEVEL === 1 });
let snowCool = 0, snowHits = 0;
// level 1: Christmas baubles to throw indoors at night, a handful only (gifts bring more), so the traps stay the main thing
let baubles = 8;
const showBaubles = () => { $('bauble-count').textContent = baubles; };
const OUTSIDE = ['garden', 'treehouse', 'roof', 'street', 'yard'];
function isOutside() {
  const k = kevin.state;
  if (LEVEL < 2) return false;
  if (k.floor === 2) return true;
  if (LEVEL === 4) return k.floor === 0 && !roomAt(k.x, k.z, 0);
  if (LEVEL === 5) return true;
  const r = roomAt(k.x, k.z, k.floor);
  return !!r && (r.outside || OUTSIDE.includes(r.id));
}
function throwSnow() {
  if (paused || (phase !== 'prep' && phase !== 'night')) return;
  if (LEVEL === 1) {
    if (phase !== 'night') { toast('Kerstballen gooien kan als de boeven er zijn'); return; }
    if (baubles <= 0) { toast('Je kerstballen zijn op. Cadeautjes geven er nieuwe!'); return sfx.nope(); }
    if (snowCool > 0) return;
    snowCool = 0.5;
    baubles--; showBaubles();
    snow.toss(kevin.state, burglars.list);
    sfx.throw?.();
    return;
  }
  if (!isOutside()) { toast('Sneeuwballen gooien kan alleen buiten'); return; }
  if (snowCool > 0) return;
  snowCool = 0.3;
  snow.toss(kevin.state, phase === 'night' ? burglars.list : []);
  sfx.throw?.();
}
function updateSnow(dt) {
  snowCool = Math.max(0, snowCool - dt);
  $(LEVEL === 1 ? 'bauble-btn' : 'snow-btn').classList.toggle('lit', LEVEL === 1 ? phase === 'night' && baubles > 0 : isOutside());
  snow.update(dt, phase === 'night' ? burglars.list : [], b => {
    if (!burglars.snowball(b, kevin.state, LEVEL === 1 ? 'bauble' : 'snow')) return;
    snowHits++;
    sfx.trap('balls');
    pop(b.x, b.y + 2.2, b.z, LEVEL === 1 ? 'RINKEL!' : 'PATS!');
  }, floorY);
}

// Level 3: the street (snowplow, the neighbour, the garage door) and the break-in meter.
function onStreetKnock(b, kind, word) {
  addHit(b, kind);
  sfx.trap(kind === 'garage' || kind === 'shovel' ? 'paint' : 'cars');
  pop(b.x, b.y + 2.2, b.z, word);
  shake = 0.3;
}
function updateStreet(dt, t) {
  if (!street || (phase !== 'prep' && phase !== 'night')) return;
  const breaking = phase === 'night' && burglars.list.some(b => b.state === 'break');
  street.update(dt, t, {
    kevin: kevin.state, burglars, night: phase === 'night',
    onKnock: onStreetKnock,
    onHelp: b => toast(`De buurman komt je helpen! Hij gaat achter ${b.name} aan.`, true),
    say: text => toast(text),
  });
  if (phase !== 'night') return;
  if (!breaking) breakIn = Math.max(0, breakIn - dt * 2);
  $('break-fill').style.width = Math.min(100, breakIn) + '%';
  $('break-panel').classList.toggle('loud', breaking);
  $('break-word').textContent = breaking ? 'ze breken in!' : breakIn > 0 ? 'deur beschadigd' : 'veilig';
  const under = street.underDoor(burglars).length > 0;
  $('garage-btn').classList.toggle('lit', under && street.garageReady);
  $('garage-btn').classList.toggle('cool', !street.garageReady);
  if (breakIn >= 100) end(false, 'break');
}
function slamGarage() {
  if (LEVEL === 4) return spinDoor();
  if (!street || paused || phase !== 'night') { if (street && phase === 'prep') toast('De afstandsbediening werkt pas als de boeven er zijn'); return; }
  const n = street.slamGarage(burglars, onStreetKnock);
  if (n < 0) return sfx.nope();
  sfx.trap('paint');
  if (!n) toast('De garagedeur gaat dicht... maar er stond niemand onder.');
}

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


// ================= Level 4: the goods lift, the revolving door and the burglars' plan =================
let liftRide = null, spinCool = 0, spinV = 0.8, planMesh = null, hasPlan = false, outsideHint = 0;
const nearLift = () => !!house.hotel && Math.hypot(kevin.state.x - house.hotel.lift.x, kevin.state.z - house.hotel.lift.z) < 0.75;
function startLift() {
  liftRide = { t: 0, to: kevin.state.floor === 0 ? 1 : 0, switched: false };
  sfx.click();
  toast(liftRide.to === 1 ? 'De lift gaat omhoog...' : 'De lift gaat omlaag...');
}
function updateLift(dt) {
  if (!liftRide) return false;
  const k = kevin.state, L = house.hotel.lift;
  liftRide.t += dt;
  Object.assign(k, { x: L.x, z: L.z, facing: Math.PI });
  if (!liftRide.switched && liftRide.t > 0.6) {
    liftRide.switched = true;
    Object.assign(k, { floor: liftRide.to, y: floorY(liftRide.to) });
    // whoever was after him loses track
    for (const b of burglars.list) if (b.state === 'chase') { b.memory = 0; b.lastSeen = { x: L.x, z: L.z, floor: 1 - liftRide.to }; }
  }
  if (liftRide.t > 1.1) {
    liftRide = null;
    sfx.pickup();
    pop(k.x, k.y + 2, k.z, 'DING!', 'small');
    // step out of the cage
    k.z += 0.9;
  }
  return true;
}
function spinDoor() {
  if (paused || phase !== 'night') { if (phase === 'prep') toast('De draaideur draait pas hard als de boeven er zijn'); return; }
  const R = house.hotel.revolve, k = kevin.state;
  if (k.floor !== 0 || Math.hypot(k.x - R.x, k.z - R.z) > 3) { toast('Ga dicht bij de draaideur staan om hem te laten tollen'); return sfx.nope(); }
  if (spinCool > 0) return sfx.nope();
  spinCool = 10;
  spinV = 16;
  sfx.whistle?.();
  let n = 0;
  for (const b of burglars.list) {
    if (b.floor !== 0 || Math.hypot(b.x - R.x, b.z - R.z) > 2.4) continue;
    if (burglars.knock(b, 'spin')) { n++; addHit(b, 'spin'); pop(b.x, b.y + 2.2, b.z, 'ZWIEEER!'); sfx.trap('cars'); shake = 0.3; }
  }
  if (!n) toast('De draaideur tolt rond... maar er stond niemand in.');
  else toast(n > 1 ? 'Allebei de straat op geslingerd!' : 'Rondgeslingerd, de straat op!', true);
}
function spawnPlan() {
  const P = house.hotel.plan;
  const g = new THREE.Group();
  const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.55, 12), new THREE.MeshStandardMaterial({ color: 0x3b6fb8, emissive: 0x1d3a70, emissiveIntensity: 0.6, roughness: 0.6 }));
  roll.rotation.z = Math.PI / 2;
  roll.position.y = 0.12;
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.012, 6, 14), new THREE.MeshBasicMaterial({ color: 0xff4040 }));
  band.rotation.y = Math.PI / 2; band.position.y = 0.12;
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 3, 20, 1, true), new THREE.MeshBasicMaterial({ color: 0xffd34d, transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false }));
  beam.position.y = 1.3;
  g.add(roll, band, beam);
  g.position.set(P.x, P.y, P.z);
  scene.add(g);
  planMesh = { g, roll, beam };
}
function updateHotel(dt, t) {
  if (!house.hotel) return;
  const R = house.hotel.revolve;
  house.hotel.canopy.visible = LEVEL === 5 || phase === 'title' || (kevin.state.floor === 0 && kevin.state.z > 13.6 * S);
  spinV += ((LEVEL === 5 && phase !== 'night' && phase !== 'title' ? 0 : 0.8) - spinV) * Math.min(1, dt * 1.2); // level 5: the cart jams it
  R.wings.rotation.y += spinV * dt;
  if (spinCool > 0) spinCool = Math.max(0, spinCool - dt);
  $('spin-btn').classList.toggle('cool', spinCool > 0);
  $('spin-btn').classList.toggle('lit', phase === 'night' && spinCool <= 0 && burglars.list.some(b => b.floor === 0 && b.body.visible && Math.hypot(b.x - R.x, b.z - R.z) < 2.4));
  if (phase !== 'night' || LEVEL !== 4) return;
  const k = kevin.state;
  if (planMesh) {
    planMesh.g.visible = shown(1, 0, 0);
    planMesh.roll.rotation.x += dt * 2;
    planMesh.beam.material.opacity = 0.14 + 0.08 * Math.sin(t * 5);
    const P = house.hotel.plan;
    if (k.floor === 1 && Math.hypot(k.x - P.x, k.z - P.z) < 1.15) {
      scene.remove(planMesh.g);
      planMesh = null;
      hasPlan = true;
      sfx.pickup(); sfx.place();
      banner('Je hebt het plan!', 'Ren naar de draaideur!');
      $('goal-text').textContent = 'Je hebt hun plan! Ren naar buiten door de draaideur. Ze weten het en zitten achter je aan!';
      // they notice: both come looking for him
      for (const b of burglars.list) {
        if (b.state === 'waiting' || b.state === 'enter' || b.state === 'stunned' || b.state === 'chase') continue;
        Object.assign(b, { state: 'listen', path: [], lastSeen: { x: k.x, z: k.z, floor: k.floor }, focus: { x: k.x, z: k.z, floor: k.floor, r: 6, t: 15 }, bubble: 'Hé! Ons plan!', bubbleT: 2 });
      }
    }
  }
  const out = k.floor === 0 && k.z > 14 * S + 1.0;
  if (out && hasPlan) { banner('Ontsnapt!', 'Met het plan!'); end(true); }
  else if (out && (outsideHint -= dt) <= 0) { toast('Eerst hun plan pakken: het ligt in kamer 13, boven!'); outsideHint = 6; }
}

// ================= Level 5: the chase through the city =================
let taxiCalled = false, fenceHint = 0;
function cityAction() {
  if (paused || (phase !== 'prep' && phase !== 'night')) return false;
  const k = kevin.state, r = city.action(k, phase === 'night');
  if (!r) return false;
  if (r === 'wait') { toast('Omgooien bewaar je voor als ze achter je aan zitten!'); return true; }
  if (r === 'cart') { sfx.zip(); pop(k.x, k.y + 2, k.z, 'ZOEF!', 'small'); toast('Op de bagagekar! Ram ze omver!', true); return true; }
  sfx.trap('paint');
  pop(k.x, k.y + 2, k.z, r === 'chain' ? 'DOMINO!' : 'DUW!', 'small');
  return true;
}
function onCityKnock(b, kind, word) {
  addHit(b, kind);
  sfx.trap(kind === 'tip' ? 'paint' : 'cars');
  pop(b.x, b.y + 2.2, b.z, word);
  shake = 0.3;
}
function taxiArrives() {
  taxiCalled = true;
  city.callTaxi();
  timeLeft = TAXI_WAIT; nightTotal = TAXI_WAIT; lastTick = -1;
  $('timer-label').textContent = 'Taxi vertrekt over';
  $('goal-text').textContent = 'De taxi staat op het taxiplein (achter het park, links)! Ren erheen en stap in!';
  banner('TOET TOET!', 'De taxi is er!');
}
function updateCity(dt, t) {
  if (!city || (phase !== 'prep' && phase !== 'night')) return;
  const k = kevin.state;
  // before the chase: stay near the hotel
  if (phase === 'prep' && k.z > 29.4 * S) {
    k.z = 29.4 * S;
    if ((fenceHint -= dt) <= 0) { toast('Nog niet weglopen! Zet eerst je vallen, of druk op "Ik ben klaar".'); fenceHint = 4; }
  }
  city.update(dt, t, {
    kevin: k, burglars, night: phase === 'night', prep: phase === 'prep',
    onKnock: onCityKnock,
    onTaxi: () => { if (phase === 'night') { banner('Ingestapt!', 'Rijden, meneer!'); end(true); } },
  });
}

// ================= Level 2: the zipline, the flashlight, power cuts and the snow pit =================
// Which floor is drawn: the one Kevin is on (in the basement the rest of the house is hidden).
function viewFloor() {
  if (phase === 'title') return 0;
  const y = kevin.state.y;
  return y < -FLOOR_Y * 0.4 ? 3 : y > FLOOR_Y * 1.4 ? 2 : y > FLOOR_Y * 0.4 ? 1 : 0;
}
const inHouse = (x, z) => x > 0 && x < 20 * S && z > 0 && z < 14 * S;
function shown(f, x, z) {
  const v = viewFloor();
  if (v === 3) return f === 3;
  if (f === 3) return false;
  if (v >= 1) return true;
  return f === 0 || (f === 1 && !inHouse(x, z)); // the treehouse is always in view
}

// Zipline: from the pole on the roof down to the treehouse.
let zipRide = null;
const zipHandle = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.03, 6, 14), new THREE.MeshStandardMaterial({ color: 0xd23b3b, roughness: 0.4 }));
zipHandle.visible = false;
scene.add(zipHandle);
const nearZip = () => !!house.zip && kevin.state.floor === 2 && Math.hypot(kevin.state.x - house.zip.start.x, kevin.state.z - house.zip.start.z) < 1.5;
function action() {
  if (zipRide || liftRide) return;
  if (nearZip()) return startZip();
  if (nearLift()) return startLift();
  if (city && cityAction()) return;
  placeTrap();
}
function startZip() {
  zipRide = { t: 0, dur: 2.3 };
  sfx.zip();
  noise = Math.max(noise, 40);
  pop(kevin.state.x, kevin.state.y + 2, kevin.state.z, 'ZOEEEF!', 'small');
}
function updateZip(dt) {
  if (!zipRide) return false;
  const z = house.zip, k = kevin.state;
  zipRide.t += dt;
  const u = Math.min(1, zipRide.t / zipRide.dur);
  const p = z.top.clone().lerp(z.end, u * (0.45 + 0.55 * u)); // speeds up on the way down
  k.x = p.x; k.z = p.z; k.y = p.y - 1.65;
  k.facing = Math.atan2(z.end.x - z.top.x, z.end.z - z.top.z);
  zipHandle.visible = true;
  zipHandle.position.copy(p);
  zipHandle.rotation.y = k.facing;
  if (u >= 1) {
    zipRide = null;
    zipHandle.visible = false;
    Object.assign(k, { x: z.land.x, z: z.land.z, y: FLOOR_Y, floor: 1 });
    toast('Veilig in de boomhut!', true);
  }
  return true;
}

// Flashlight (R): switch it on right in a burglar's face to blind him.
let lampOn = false, blindCool = 0;
const lamp = LEVEL >= 2 ? new THREE.SpotLight(0xfff0c8, 0, 15, 0.45, 0.55, 1.1) : null;
if (lamp) {
  lamp.position.set(0, 1.05, 0.25);
  lamp.target.position.set(0, 0.4, 4);
  kevin.group.add(lamp, lamp.target);
}
const lampBeam = (b) => {
  const k = kevin.state;
  const d = Math.hypot(b.x - k.x, b.z - k.z);
  if (b.floor !== k.floor || d > 9) return false;
  let a = Math.atan2(b.x - k.x, b.z - k.z) - k.facing;
  a = Math.atan2(Math.sin(a), Math.cos(a));
  return Math.abs(a) < 0.5 && nav.sightClear(k.x, k.z, b.x, b.z, k.floor);
};
function toggleLamp() {
  if (!lamp || paused || (phase !== 'prep' && phase !== 'night')) return;
  lampOn = !lampOn;
  sfx.click();
  $('lamp-btn').classList.toggle('lit', lampOn);
  if (!lampOn || phase !== 'night') return;
  if (blindCool > 0) return;
  for (const b of burglars.list) {
    if (!b.body.visible || Math.hypot(b.x - kevin.state.x, b.z - kevin.state.z) > 7 || !lampBeam(b)) continue;
    if (burglars.blind(b)) {
      blindCool = 6;
      addHit(b, 'blind');
      sfx.trap('torch');
      pop(b.x, b.y + 2.2, b.z, 'FLITS!');
      toast(`${b.name} is verblind!`, true);
    }
  }
}

// Power cuts: now and then all the lights go out. You only hear the burglars then.
let outT = 30, dark = false, darkT = 0;
function updateOutage(dt) {
  if (LEVEL !== 2 || phase !== 'night') return;
  if (!dark && (outT -= dt) <= 0) {
    dark = true; darkT = 13;
    document.body.classList.add('dark');
    sfx.power(false);
    banner('Stroomstoring!', 'Het licht valt uit');
  } else if (dark && (darkT -= dt) <= 0) {
    dark = false; outT = 28 + Math.random() * 14;
    document.body.classList.remove('dark');
    sfx.power(true);
    toast('Het licht is weer aan.', true);
  }
}
// footsteps in the dark, louder when they are close
const stepT = new Map();
function footsteps(dt) {
  if (!dark) return;
  for (const b of burglars.list) {
    if (!b.body.visible || b.state === 'stunned' || b.state === 'pit' || b.state === 'look' || b.state === 'waiting') continue;
    const t = (stepT.get(b) || 0) - dt;
    if (t > 0) { stepT.set(b, t); continue; }
    stepT.set(b, b.state === 'chase' ? 0.3 : 0.45);
    const d = Math.hypot(b.x - kevin.state.x, b.z - kevin.state.z) + Math.abs(b.y - kevin.state.y);
    if (d < 18) sfx.step(1 - d / 18);
  }
}
function onPit(b) {
  addHit(b, 'pit');
  sfx.trap('paint');
  pop(b.x, 1.5, b.z, 'PLOF!');
  shake = 0.35;
  const left = burglars.list.filter(q => q.state !== 'pit').length;
  toast(left ? `${b.name} zit in de sneeuwkuil! Nog één...` : 'Allebei in de kuil!', true);
  if (!left) setTimeout(() => phase === 'night' && end(true), 900);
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
    pit: house.pit,
    onPit,
    dark,
    lamp: lampOn,
    onTrap(b, p) {
      traps.consume(p);
      addHit(b, p.type);
      sfx.trap(p.type);
      pop(b.x, b.y + 2.2, b.z, POW[p.type]);
      shake = 0.35;
      toast(`${b.name} trapt in de val!`, true);
    },
    onSpot() { spotted++; sfx.spotted(); },
    goals: GOALS,
    blocker: street?.blocker,
    onBreak(b, dt) { breakIn += dt * 100 / 12; },
    onCatch() { if (phase === 'night') end(false); },
    shadowsDirty,
  });
  // only burglars on the floor that is drawn; in the dark only close by or in the flashlight
  if (blindCool > 0) blindCool -= dt;
  footsteps(dt);
  for (const b of burglars.list) {
    b.hiddenInDark = dark && b.state !== 'pit' && Math.hypot(b.x - kevin.state.x, b.z - kevin.state.z) > 3 && !(lampOn && lampBeam(b));
    b.g.visible = shown(b.floor, b.x, b.z) && !b.hiddenInDark;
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
const GIFT_TRAPS = ['cars', 'cars', 'balls', 'balls', 'ice', 'paint', 'cart'].filter(id => TRAPS.some(t => t.id === id));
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
  g.position.set(p.x, floorY(p.floor), p.z);
  scene.add(g);
  gifts.push({ x: p.x, z: p.z, floor: p.floor, mesh: g, box: [box, rib1, rib2] });
}
function updateGifts(dt, t) {
  if (phase !== 'night') return;
  if ((giftTimer += dt) > 12) { giftTimer = 0; spawnGift(); }
  for (const g of [...gifts]) {
    g.box.forEach(m => { m.rotation.y += dt * 1.5; m.position.y = 0.3 + Math.sin(t * 3 + g.x) * 0.06; });
    g.mesh.visible = shown(g.floor, g.x, g.z);
    if (g.floor === kevin.state.floor && Math.hypot(g.x - kevin.state.x, g.z - kevin.state.z) < 0.7) {
      scene.remove(g.mesh);
      gifts.splice(gifts.indexOf(g), 1);
      const type = GIFT_TRAPS[Math.floor(Math.random() * GIFT_TRAPS.length)];
      traps.stock[type]++;
      selected = type;
      refreshTraps();
      sfx.pickup(); sfx.place();
      pop(g.x, floorY(g.floor) + 1, g.z, '+1', 'small');
      if (LEVEL === 1) { baubles += 2; showBaubles(); }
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

// The start screen: pick a level (it reloads the page with ?level=...).
// The leaderboard (top 10 of this level, and your own best below it).
async function showBoard(root, note = '', load = true) {
  root.querySelectorAll('.board-level').forEach(e => (e.textContent = `· Level ${LEVEL}`));
  const list = root.querySelector('.board-list');
  const noteEl = root.querySelector('.board-note');
  noteEl.textContent = note;
  list.innerHTML = '<li class="gap">Laden...</li>';
  if (!load) return;
  try {
    const rows = await account.leaderboard(LEVEL);
    list.textContent = '';
    if (!rows.length) list.innerHTML = '<li class="gap">Nog geen scores. Wees de eerste!</li>';
    let prev = 0;
    for (const r of rows) {
      if (r.rank > prev + 1 && prev >= 10) list.insertAdjacentHTML('beforeend', '<li class="gap">...</li>');
      prev = r.rank;
      const li = document.createElement('li');
      li.classList.toggle('mine', !!r.mine);
      const rank = document.createElement('b'); rank.textContent = r.rank + '.';
      const name = document.createElement('span'); name.textContent = r.name + (r.mine ? ' (jij)' : '');
      const pts = document.createElement('b'); pts.textContent = r.score;
      li.append(rank, name, pts);
      list.append(li);
    }
  } catch (e) {
    console.warn('leaderboard', e);
    list.innerHTML = '<li class="gap">De ranglijst kon niet geladen worden.</li>';
  }
}
$('board-btn').addEventListener('click', () => { $('board').hidden = false; showBoard($('board')); });
$('board-close').addEventListener('click', () => { $('board').hidden = true; });

// Accounts: who is logged in, and which levels are open.
function refreshAccount() {
  const st = account.state;
  $('play-area').dataset.who = !st.ready ? 'loading' : st.user ? 'user' : 'guest';
  $('account-name').textContent = st.user ? st.user.name || st.user.email : '';
  $('admin-link').hidden = true;
  if (st.user) account.amAdmin().then(yes => { $('admin-link').hidden = !yes; });
  for (const a of document.querySelectorAll('#start .levels a')) {
    const locked = Number(a.dataset.level) > st.maxLevel;
    a.classList.toggle('locked', locked);
    a.textContent = a.textContent.replace(/^🔒 /, '');
    if (locked) a.textContent = '🔒 ' + a.textContent;
  }
  const blocked = LEVEL > st.maxLevel;
  $('start-btn').hidden = blocked;
  $('guest-btn').hidden = blocked;
  $('locked-msg').hidden = !blocked;
  $('locked-text').textContent = `Level ${LEVEL} gaat open als je level ${LEVEL - 1} hebt uitgespeeld.`;
  $('locked-link').textContent = `Speel level ${st.maxLevel}`;
  $('locked-link').href = `?level=${st.maxLevel}`;
}
document.querySelector('#start .levels').addEventListener('click', e => {
  const a = e.target.closest('a');
  if (a?.classList.contains('locked')) { e.preventDefault(); $('locked-text').textContent = `${a.textContent.replace(/^🔒 /, '').split(' ·')[0]} gaat open als je het level ervoor hebt uitgespeeld.`; $('locked-msg').hidden = false; }
});
refreshAccount();
account.init().then(refreshAccount);
// if the account server is slow, show the guest buttons anyway
setTimeout(() => { if (!account.state.ready) { $('play-area').dataset.who = 'guest'; } }, 2500);

let authTab = 'in';
function setAuthTab(tab) {
  authTab = tab;
  for (const a of document.querySelectorAll('.auth-tabs a')) a.classList.toggle('on', a.dataset.tab === tab);
  $('auth-title').textContent = tab === 'up' ? 'Registreren' : 'Inloggen';
  $('auth-submit').textContent = tab === 'up' ? 'Account maken' : 'Inloggen';
  document.querySelector('#auth .up-only').hidden = tab !== 'up';
  $('auth-pass').autocomplete = tab === 'up' ? 'new-password' : 'current-password';
  $('auth-error').hidden = true;
}
for (const a of document.querySelectorAll('.auth-tabs a')) a.addEventListener('click', e => { e.preventDefault(); setAuthTab(a.dataset.tab); });
function openAuth(tab) {
  setAuthTab(tab);
  $('auth').hidden = false;
  (tab === 'up' ? $('auth-name') : $('auth-email')).focus();
}
$('login-btn').addEventListener('click', () => openAuth('in'));
$('signup-btn').addEventListener('click', () => openAuth('up'));
$('guest-btn').addEventListener('click', start);
$('logout-btn').addEventListener('click', async () => {
  await account.signOut();
  refreshAccount();
});
$('auth-close').addEventListener('click', () => { $('auth').hidden = true; });
$('auth-form').addEventListener('submit', async e => {
  e.preventDefault();
  const name = $('auth-name').value.trim(), email = $('auth-email').value.trim(), pass = $('auth-pass').value;
  const fail = m => { $('auth-error').textContent = m; $('auth-error').hidden = false; };
  if (authTab === 'up' && !name) return fail('Vul je naam in.');
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return fail('Vul een geldig e-mailadres in.');
  if (pass.length < 8) return fail('Het wachtwoord moet minstens 8 tekens hebben.');
  $('auth-submit').disabled = true;
  $('auth-error').hidden = true;
  try {
    if (authTab === 'up') await account.signUp(name, email, pass);
    else await account.signIn(email, pass);
    $('auth').hidden = true;
    $('auth-pass').value = '';
    refreshAccount();
  } catch (err) {
    fail(err.message || 'Dat lukte niet. Probeer het nog eens.');
  } finally {
    $('auth-submit').disabled = false;
  }
});
$('next-btn').addEventListener('click', () => {
  const q = new URLSearchParams(location.search);
  q.set('level', String(LEVEL + 1));
  location.search = '?' + q;
});

for (const a of document.querySelectorAll('#start .levels a')) {
  a.classList.toggle('on', Number(a.dataset.level) === LEVEL);
  const q = new URLSearchParams(location.search);
  q.set('level', a.dataset.level);
  a.href = '?' + q;
}
if (LEVEL === 2) {
  document.title = "Kevin's huis – Level 2";
  document.querySelector('#start .kicker').textContent = 'Level 2';
  document.querySelector('#start h1').textContent = 'Kelder, tuin en boomhut';
  document.querySelector('#start .lead').textContent = 'Harry en Marv zijn terug, en nu komen ze via de kelder. Lok ze naar buiten, de achtertuin in, en laat ze in de sneeuwkuil bij de boomhut vallen!';
  const how = document.querySelectorAll('#start .how li');
  how[0].querySelector('span').textContent = '2,5 minuut voor je vallen. Nieuw: de ijsbaan voor in de tuin.';
  how[1].querySelector('b').textContent = 'Lokken';
  how[1].querySelector('span').textContent = 'Fluit (F) om ze te lokken. Valt de stroom uit, dan hoor je ze alleen. Je zaklamp (R) verblindt ze.';
  how[2].querySelector('b').textContent = 'Winnen';
  how[2].querySelector('span').textContent = 'Krijg ze allebei in de kuil. Vlucht via de zolderladder het dak op en zoef met de zipline naar de boomhut.';
}
if (LEVEL === 4) {
  document.title = 'Alleen in het grandhotel – Level 4';
  document.querySelector('#start .kicker').textContent = 'Level 4 · Een jaar later';
  document.querySelector('#start h1').textContent = 'Alleen in het grandhotel';
  document.querySelector('#start .lead').textContent = 'Een jaar later raakt hij zijn familie kwijt in de grote stad. In Grand Hotel Poolster hoort hij twee boeven, Sjaak en Dirk, hun plan smeden. Pak hun plan en ontsnap!';
  const how = document.querySelectorAll('#start .how li');
  how[0].querySelector('span').textContent = '2,5 minuut voor je vallen. Nieuw: de bagagekar en zeepsop.';
  how[1].querySelector('b').textContent = 'Het plan';
  how[1].querySelector('span').textContent = 'Hun plan ligt in kamer 13, boven. De goederenlift in de keuken (E) brengt je snel naar boven of beneden.';
  how[2].querySelector('b').textContent = 'Ontsnappen';
  how[2].querySelector('span').textContent = 'Ren met het plan naar buiten door de draaideur. Laat hem rondtollen (T) als er een boef in staat!';
}
if (LEVEL === 5) {
  document.title = 'De achtervolging – Level 5';
  document.querySelector('#start .kicker').textContent = 'Level 5 · De achtervolging';
  document.querySelector('#start h1').textContent = 'Rennen door de stad';
  document.querySelector('#start .lead').textContent = 'Met het plan van Sjaak en Dirk op zak rent hij Grand Hotel Poolster uit. Zij zitten hem op de hielen! Haal de taxi naar het Stadstheater.';
  const how = document.querySelectorAll('#start .how li');
  how[0].querySelector('span').textContent = 'Een halve minuut voor een paar vallen voor de draaideur. Dan breken ze los.';
  how[1].querySelector('b').textContent = 'Rennen';
  how[1].querySelector('span').textContent = 'Gooi dingen om bij een gele ring (E): een hele rij gaat om als dominostenen. Race weg op een bagagekar (E) en gooi sneeuwballen (G).';
  how[2].querySelector('b').textContent = 'De taxi';
  how[2].querySelector('span').textContent = 'Na een minuut komt de taxi naar het taxiplein achter het park. Stap in voor hij vertrekt! Op de ijsbaan glijd jij... en vallen zij.';
}
if (LEVEL === 3) {
  document.title = "Kevin's huis – Level 3";
  document.querySelector('#start .kicker').textContent = 'Level 3';
  document.querySelector('#start h1').textContent = 'Kerstavond in de straat';
  document.querySelector('#start .lead').textContent = 'Harry en Marv zijn uit de sneeuwkuil ontsnapt en willen nu inbreken bij de buren aan de overkant. Houd ze weg van het buurhuis tot de politie om middernacht komt!';
  const how = document.querySelectorAll('#start .how li');
  how[0].querySelector('span').textContent = '2,5 minuut voor je vallen op straat. Nieuw: kerstlampjes en een slee.';
  how[1].querySelector('b').textContent = 'Verdedigen';
  how[1].querySelector('span').textContent = 'Sneeuwballen (G), de garagedeur dicht (T), en de buurman met de schep helpt je één keer.';
  how[2].querySelector('b').textContent = 'Winnen';
  how[2].querySelector('span').textContent = 'Houd vol tot middernacht. Duik weg achter auto\'s, de sneeuwschuiver of in het kerkje.';
}
$('last-trap-key').textContent = TRAPS.length;
$('start-btn').addEventListener('click', start);
tap($('intro-skip'), endIntro);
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
loadOwnSong().then(showSong).then(loadSharedSong);

// The music an admin uploaded for everyone: downloaded once, then kept in this browser.
async function loadSharedSong() {
  try {
    const info = await account.musicInfo();
    if (!info) { await setSharedSong(null); return; }
    const blob = (await cachedSharedSong(info.id)) || (await account.downloadMusic(info));
    await setSharedSong(info, blob);
  } catch (e) { console.warn('shared music', e); }
}

// Admin: upload the music every player hears.
function showAdminSong() {
  const name = sharedSongName();
  $('admin-current').textContent = name ? `Nu voor iedereen: ${name}` : 'Er is nog geen eigen muziek: iedereen hoort de muziek van de game.';
  $('admin-clear').hidden = !name;
}
$('admin-btn').addEventListener('click', () => { showAdminSong(); $('admin-msg').textContent = ''; $('admin').hidden = false; });
$('admin-close').addEventListener('click', () => { $('admin').hidden = true; });
$('admin-upload').addEventListener('click', () => $('admin-file').click());
$('admin-file').addEventListener('change', async e => {
  const f = e.target.files[0];
  e.target.value = '';
  if (!f) return;
  const busy = on => { $('admin-upload').disabled = on; $('admin-clear').disabled = on; };
  busy(true);
  $('admin-msg').textContent = 'Uploaden... 0%';
  try {
    const id = await account.uploadMusic(f, p => ($('admin-msg').textContent = `Uploaden... ${Math.round(p * 100)}%`));
    await setSharedSong({ id, name: f.name }, f);
    $('admin-msg').textContent = 'Klaar! Iedere speler hoort dit liedje nu (behalve wie zelf eigen muziek heeft gekozen).';
  } catch (err) {
    $('admin-msg').textContent = err.message || 'Uploaden lukte niet.';
  }
  busy(false);
  showAdminSong();
});
$('admin-clear').addEventListener('click', async () => {
  try {
    await account.clearMusic();
    await setSharedSong(null);
    $('admin-msg').textContent = 'Verwijderd. Iedereen hoort weer de muziek van de game.';
  } catch (err) { $('admin-msg').textContent = err.message; }
  showAdminSong();
});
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
    el.hidden = s.floor !== viewFloor(); // only the labels of the floor you are looking at
    toScreen(s.x, s.y + 2.7, s.z, el);
  });
  const pe = $('press-e');
  pe.hidden = !ok;
  // level 5: the same E hops on a cart or pushes something over
  const word = ok && city ? (city.near(kevin.state)?.cart ? 'erop' : city.near(kevin.state)?.tip && phase === 'night' ? 'omgooien' : 'zetten') : 'zetten';
  if (pe.dataset.word !== word) { pe.dataset.word = word; pe.lastChild.textContent = ' ' + word; }
  if (ok) toScreen(kevin.state.x, kevin.state.y + 1.7, kevin.state.z, pe);
}

// ---------- Cutaway walls ----------
// Walls between the camera and Kevin sink down so you can always see him.
const LOW = 0.35;
let lastView = -1;
// Level 5: does this city block stand between the camera (up, to the south-east) and the boy?
function hides(b, h) {
  const { x, z } = kevin.state;
  for (let d = 0; d < 16; d += 0.4) {
    const px = x + d * 0.7071, pz = z + d * 0.7071;
    if (px > b.x0 - 0.4 && px < b.x1 + 0.4 && pz > b.z0 - 0.4 && pz < b.z1 + 0.4) return 0.6 + d * 0.86 < h + 0.5;
  }
  return false;
}
function updateWalls(dt) {
  const { x, z, floor } = kevin.state;
  // Only the floor Kevin is on is drawn (the first floor also while he is on the roof).
  const v = viewFloor();
  if (v !== lastView) { lastView = v; shadowDirty = true; }
  house.upper.visible = phase !== 'title' && (v === 1 || v === 2);
  if (house.roof) house.roof.visible = v === 2;
  if (house.cellar) { house.cellar.visible = v === 3; house.root.visible = v !== 3; snowflakes.visible = v !== 3; }
  for (const w of house.walls) {
    const inFront = w.box ? hides(w.box, w.fullH) : LEVEL === 5 ? false : w.floor === floor && (w.alongX ? w.fixed > z + 0.3 : w.fixed > x + 0.3);
    // on the title screen the whole house is a dollhouse with low walls
    const target = camLow > 0.3 ? Math.min(w.fullH, 0.35) : (phase === 'title' || phase === 'intro') ? Math.min(w.fullH, 1.1) : camMode !== 'top' ? w.fullH : inFront ? LOW : w.fullH;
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
// The minimap shows the house (and in level 2 also the garden) on a 440 x 308 canvas.
const MM = LEVEL === 5 ? { px: 5.1, x0: -6, x1: 32, z0: 14, z1: 75 } : LEVEL === 2 ? { px: 10.4, x0: -1, x1: 21, z0: -15, z1: 14 } : LEVEL === 3 ? { px: 10, x0: -9, x1: 31, z0: 14, z1: 44 } : { px: 22, x0: 0, x1: 20, z0: 0, z1: 14 };
MM.ox = (440 - (MM.x1 - MM.x0) * MM.px) / 2 - MM.x0 * MM.px;
MM.oz = (308 - (MM.z1 - MM.z0) * MM.px) / 2 - MM.z0 * MM.px;
// level 3 is seen from the other side, so its map is turned around too
const FLIP = LEVEL === 3;
const mx = x => FLIP ? 440 - (MM.ox + x / S * MM.px) : MM.ox + x / S * MM.px, mz = z => FLIP ? 308 - (MM.oz + z / S * MM.px) : MM.oz + z / S * MM.px, ms = d => d / S * MM.px;
const mrect = (x0, z0, x1, z1) => { const a = mx(x0), b = mx(x1), c = mz(z0), d = mz(z1); mm.fillRect(Math.min(a, b), Math.min(c, d), Math.abs(b - a), Math.abs(d - c)); };
const TRAP_COLORS = { cart: '#d9a750', soap: '#dff0ff', cars: '#d23b3b', balls: '#2f8fd8', ice: '#bfe6ff', torch: '#ff8a2a', paint: '#f6efe2', slide: '#9fe0ff', lights: '#40d870', sled: '#c0262d' };
function drawStreetMap() {
  const R = (x0, z0, x1, z1, c) => { mm.fillStyle = c; mrect(x0 * S, z0 * S, x1 * S, z1 * S); };
  R(-9, 14, 31, 44, 'rgba(220, 230, 245, 0.2)');
  R(-9, 24, 31, 31, 'rgba(40, 45, 55, 0.8)');
  R(0, 14, 20, 14.6, 'rgba(160, 110, 70, 0.6)');
  R(4, 34, 15, 43, 'rgba(200, 80, 70, 0.75)'); // the neighbours' house
  R(15, 34, 20.5, 43, 'rgba(216, 205, 184, 0.45)'); // garage
  R(-8.5, 33.5, -1.5, 43, 'rgba(255, 200, 120, 0.45)'); // church
  R(23, 35.5, 30, 43.5, 'rgba(160, 110, 70, 0.6)');
  for (const [x, z] of [[2.5, 25.3], [14.5, 25.3], [22, 29.8]]) R(x - 2.1, z - 0.9, x + 2.1, z + 0.9, 'rgba(150, 160, 180, 0.8)');
  const pr = street.blocker;
  if (pr) { mm.fillStyle = '#f28c1b'; mrect(pr.x0, pr.z0, pr.x1, pr.z1); }
  const n = street.neighbour;
  mm.fillStyle = street.neighbourUsed ? '#888' : '#5cff8a';
  mm.beginPath(); mm.arc(mx(n.x), mz(n.z), 6, 0, 7); mm.fill();
}
function drawCityMap(t) {
  const R = (x0, z0, x1, z1, c) => { mm.fillStyle = c; mrect(x0 * S, z0 * S, x1 * S, z1 * S); };
  R(-6, 14, 32, 75, 'rgba(220, 230, 245, 0.18)');
  R(-6, 24, 32, 30, 'rgba(40, 45, 55, 0.8)');
  R(0, 4, 20, 14, 'rgba(160, 110, 70, 0.6)'); // the hotel
  for (const [x0, z0, x1, z1] of [[-6, 30, 22, 44], [10, 62, 32, 74.5]]) R(x0, z0, x1, z1, 'rgba(120, 90, 80, 0.75)');
  mm.fillStyle = 'rgba(191, 230, 255, 0.8)';
  mm.beginPath(); mm.ellipse(mx(city.rink.x), mz(city.rink.z), ms(city.rink.rx), ms(city.rink.rz), 0, 0, 7); mm.fill();
  for (const p of city.tips) { mm.fillStyle = p.state === 'up' ? '#ffd34d' : 'rgba(255, 211, 77, 0.3)'; mm.fillRect(mx(p.x) - 2, mz(p.z) - 2, 4, 4); }
  for (const c of city.carts) { mm.fillStyle = '#d9a750'; mm.fillRect(mx(c.x) - 3, mz(c.z) - 3, 6, 6); }
  const T = city.taxi, pulse = 1 + 0.35 * Math.sin(t * 6);
  mm.fillStyle = taxiCalled ? '#f2c12e' : 'rgba(242, 193, 46, 0.35)';
  mm.fillRect(mx(T.x) - 8, mz(T.z) - 5, 16, 10);
  if (taxiCalled) { mm.strokeStyle = '#5cff8a'; mm.lineWidth = 3; mm.beginPath(); mm.arc(mx(T.x), mz(T.z), 11 * pulse, 0, 7); mm.stroke(); }
}
function drawMinimap(t) {
  if ($('hud').hidden) return;
  mm.clearRect(0, 0, 440, 308);
  const kf = kevin.state.floor;
  if (LEVEL === 2 && kf === 0) { // the snowy garden and the pit
    mm.fillStyle = 'rgba(220, 230, 245, 0.25)';
    mm.fillRect(mx(-1 * S), mz(-15 * S), ms(22 * S), ms(15 * S));
    mm.fillStyle = '#2a3442';
    mm.beginPath(); mm.arc(mx(house.pit.x), mz(house.pit.z), ms(house.pit.r), 0, 7); mm.fill();
    mm.strokeStyle = '#f1f5fb'; mm.lineWidth = 2; mm.stroke();
  }
  if (LEVEL === 2 && kf === 1) { // the treehouse
    mm.fillStyle = 'rgba(160, 110, 70, 0.5)';
    mm.fillRect(mx(1.5 * S), mz(-11.5 * S), ms(3 * S), ms(3 * S));
  }
  if (LEVEL === 3) drawStreetMap();
  if (LEVEL === 5) drawCityMap(t);
  mm.fillStyle = 'rgba(160, 110, 70, 0.35)';
  if (LEVEL === 3 || LEVEL === 5) { /* the street map is drawn above */ } else if (kf === 3) mm.fillRect(mx(12 * S), mz(5 * S), ms(8 * S), ms(9 * S));
  else mm.fillRect(mx(0), mz(0), ms(20 * S), ms(14 * S));
  const room = roomAt(kevin.state.x, kevin.state.z, kf);
  if (room && !(LEVEL === 3 && room.id === 'street') && LEVEL !== 5) {
    mm.fillStyle = 'rgba(242, 169, 59, 0.25)';
    mrect(room.x0 * S, room.z0 * S, room.x1 * S, room.z1 * S);
  }
  for (const w of house.walls) {
    if (w.floor !== kf || LEVEL === 3 || LEVEL === 5) continue;
    mm.strokeStyle = w.door ? (w.mesh.visible ? '#8c4a2a' : '#ff5050') : '#f6efe2';
    mm.lineWidth = w.door ? 6 : MM.px > 15 ? 4 : 3;
    mm.beginPath();
    if (w.alongX) { mm.moveTo(mx(w.min), mz(w.fixed)); mm.lineTo(mx(w.max), mz(w.fixed)); }
    else { mm.moveTo(mx(w.fixed), mz(w.min)); mm.lineTo(mx(w.fixed), mz(w.max)); }
    mm.stroke();
  }
  // stairs and ladders on this floor
  mm.fillStyle = 'rgba(246, 239, 226, 0.3)';
  for (const r of RAMPS) {
    if (r.from !== kf && r.to !== kf) continue;
    const a0 = Math.min(r.lo, r.hi), a1 = Math.max(r.lo, r.hi);
    if (r.axis === 'z') mm.fillRect(mx(r.c0), mz(a0), ms(r.c1 - r.c0), ms(a1 - a0));
    else mm.fillRect(mx(a0), mz(r.c0), ms(a1 - a0), ms(r.c1 - r.c0));
  }
  if (house.zip && kf === 2) { // the zipline pole
    mm.fillStyle = '#d23b3b';
    mm.beginPath(); mm.arc(mx(house.zip.start.x), mz(house.zip.start.z), 6, 0, 7); mm.fill();
  }
  const dot = MM.px > 15 ? 7 : 5;
  for (const p of traps.placed) {
    if (p.floor !== kf) continue;
    mm.fillStyle = TRAP_COLORS[p.type];
    mm.beginPath(); mm.arc(mx(p.x), mz(p.z), dot, 0, 7); mm.fill();
  }
  for (const g of gifts) {
    if (g.floor !== kf) continue;
    mm.fillStyle = '#ffd34d';
    mm.fillRect(mx(g.x) - dot + 1, mz(g.z) - dot + 1, dot * 2 - 2, dot * 2 - 2);
  }
  // level 4: where the plan lies, and once he has it, the way out
  if (house.hotel && phase === 'night') {
    const pulse = 1 + 0.35 * Math.sin(t * 6);
    const P = house.hotel.plan, R = house.hotel.revolve;
    const mark = planMesh ? (kf === 1 ? P : null) : hasPlan && kf === 0 ? R : null;
    if (mark) { mm.strokeStyle = planMesh ? '#ffd34d' : '#5cff8a'; mm.lineWidth = 3; mm.beginPath(); mm.arc(mx(mark.x), mz(mark.z), dot * 1.6 * pulse, 0, 7); mm.stroke(); }
  }
  if (phase === 'night') {
    for (const b of burglars.list) {
      if (!b.body.visible || b.hiddenInDark) continue; // in the dark you only hear them
      mm.globalAlpha = b.floor === kf ? 1 : 0.35; // a burglar on another floor
      const x = Math.min(436, Math.max(4, mx(b.x))), z = Math.min(304, Math.max(4, mz(b.z)));
      // view cone, same shape as on the floor
      if (b.cone.visible && b.floor === kf) {
        const c = b.cone.geometry.attributes.position.array;
        mm.fillStyle = b.state === 'chase' ? 'rgba(255, 60, 60, 0.35)' : 'rgba(255, 243, 176, 0.25)';
        mm.beginPath(); mm.moveTo(mx(c[0]), mz(c[2]));
        for (let i = 3; i < c.length; i += 3) mm.lineTo(mx(c[i]), mz(c[i + 2]));
        mm.closePath(); mm.fill();
      }
      mm.fillStyle = b.state === 'stunned' || b.state === 'pit' ? '#5cff8a' : '#ff4040';
      mm.beginPath(); mm.arc(x, z, 10, 0, 7); mm.fill();
      mm.fillStyle = '#111'; mm.font = '900 13px Nunito, sans-serif'; mm.textAlign = 'center'; mm.textBaseline = 'middle';
      mm.fillText(b.name[0], x, z + 1);
      mm.globalAlpha = 1;
    }
  }
  // Kevin as an arrow
  const k = kevin.state;
  mm.save();
  mm.translate(mx(k.x), mz(k.z));
  mm.rotate(-k.facing + Math.PI + (FLIP ? Math.PI : 0));
  mm.fillStyle = '#ffd34d';
  mm.strokeStyle = '#7a1d10'; mm.lineWidth = 2;
  mm.beginPath(); mm.moveTo(0, -13); mm.lineTo(9, 9); mm.lineTo(0, 4); mm.lineTo(-9, 9); mm.closePath();
  mm.fill(); mm.stroke();
  mm.restore();
}

// ---------- Loop ----------
const camTarget = new THREE.Vector3(10 * S, 0, 7 * S);
// level 3 looks from the other side (from Kevin's house over the street), so the houses across show their fronts
const CAM_BASE = LEVEL === 3 ? Math.PI * 1.25 : Math.PI / 4;
let camAngle = CAM_BASE;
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
  const riding = updateZip(dt) || updateLift(dt);
  updateHotel(dt, t);
  const input = playing && !paused && !riding ? readInput(dt) : { turn: 0, move: 0 };
  kevin.update(dt, input, house.colliders);
  updateOutage(dt);
  updateNight(dt, t, input);
  updateSnow(dt);
  updateStreet(dt, t);
  updateCity(dt, t);
  updateRoom();
  updateTimer(dt);
  updatePolice(dt, t);
  updateGifts(dt, t);
  let hint = traps.update(t, selected, kevin.state.x, kevin.state.z, kevin.state.facing, phase === 'prep' || phase === 'night', kevin.state.y, kevin.state.floor, shown);
  if (playing && nearLift() && !liftRide) hint = { text: `Je staat in de goederenlift! ${touch.active ? 'Tik op Zet val' : 'Druk op E'} om naar ${kevin.state.floor === 0 ? 'boven' : 'beneden'} te gaan.`, ok: true };
  if (playing && city) { const n = city.near(kevin.state); if (n) hint = n.cart ? { text: `Een bagagekar! ${touch.active ? 'Tik op Zet val' : 'Druk op E'} om erop te springen en weg te racen.`, ok: true } : phase === 'night' ? { text: `${touch.active ? 'Tik op Zet val' : 'Druk op E'} om dit om te gooien${n.tip.chain ? ': de hele rij gaat om!' : '!'}`, ok: true } : hint; }
  if (playing && nearZip()) hint = { text: `Je staat bij de zipline! ${touch.active ? 'Tik op Zet val' : 'Druk op E'} om naar de boomhut te zoeven.`, ok: true };
  if (hint.text !== lastHint) { lastHint = hint.text; $('trap-howto').textContent = hint.text; $('trap-howto').classList.toggle('ok', hint.ok); }
  updateWalls(rawDt);

  // Camera: a slow sweep over the house on the title screen, then follows Kevin.
  const cine = updateIntro(rawDt);
  const title = phase === 'title' || phase === 'intro';
  if (title || camMode === 'top') {
    cam = camera;
    const want = cine ? (cine.close ? 1.6 : cine.zoom || 11) : title ? 19 * S : 13;
    if (Math.abs(viewSize - want) > 0.01 && !zoomed) { viewSize += (want - viewSize) * Math.min(1, rawDt * 2); fitCameras(); }
    const focus = cine ? (cine.focus || new THREE.Vector3(kevin.state.x, cine.close ? 1.15 : 0.6, kevin.state.z)) : title ? new THREE.Vector3(10 * S, 0, (LEVEL === 3 ? 30 : LEVEL === 5 ? 21 : 7) * S) : new THREE.Vector3(kevin.state.x, kevin.state.y + 0.6, kevin.state.z);
    camTarget.lerp(focus, Math.min(1, rawDt * (cine ? (cine.close ? 3 : 1.5) : title ? 1 : 5)));
    const ang = CAM_BASE + (title ? Math.sin(t * 0.12) * 0.35 : 0);
    camAngle += (ang - camAngle) * Math.min(1, rawDt * 2);
    camLow += ((cine && cine.close ? 1 : 0) - camLow) * Math.min(1, rawDt * 2);
    camera.position.set(camTarget.x + Math.sin(camAngle) * 19.8, camTarget.y + 17 - camLow * 12, camTarget.z + Math.cos(camAngle) * 19.8);
    camera.lookAt(camTarget);
    if (cine) {
      if (cine.snap) { camTarget.copy(focus); camera.position.set(camTarget.x + Math.sin(camAngle) * 19.8, camTarget.y + 17 - camLow * 12, camTarget.z + Math.cos(camAngle) * 19.8); camera.lookAt(camTarget); }
      // speech bubbles above whoever is talking
      (cine.speech || []).forEach((sp, i) => {
        let b = bubbles[i];
        if (!b) { b = document.createElement('p'); b.className = 'intro-bubble'; $('intro').append(b); bubbles.push(b); }
        if (b.textContent !== sp.text || b.hidden) { b.textContent = sp.text; b.hidden = false; b.classList.remove('show'); void b.offsetWidth; b.classList.add('show'); }
        const p = new THREE.Vector3(sp.x, sp.y, sp.z).project(camera);
        b.style.left = `${(p.x * 0.5 + 0.5) * innerWidth}px`;
        b.style.top = `${(-p.y * 0.5 + 0.5) * innerHeight}px`;
      });
      for (let i = (cine.speech || []).length; i < bubbles.length; i++) bubbles[i].hidden = true;
    }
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

  // power cut: every lamp goes out (fires keep burning); the basement has no moonlight
  const vf = viewFloor();
  for (const l of house.lights) {
    const k = dark && !l.flicker ? 0.02 : 1;
    l.light.intensity = k * (l.flicker ? l.base * (0.8 + 0.2 * Math.sin(t * 13) * Math.sin(t * 7.3)) : l.base);
  }
  hemi.intensity = dark ? 0.1 : vf === 3 ? 0.3 : 0.55;
  moon.intensity = dark ? 0.3 : vf === 3 ? 0.15 : 1.5;
  if (lamp) lamp.intensity = lampOn ? (dark ? 60 : 30) : 0;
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
window.game = { street, city, get taxiCalled() { return taxiCalled; }, GOALS, throwSnow, get hasPlan() { return hasPlan; }, spinDoor, action, get breakIn() { return breakIn; },  get tier() { return tier; }, set tier(v) { tier = v; applyTier(); }, renderer, setCamMode, get yaw() { return yaw; }, set yaw(v) { yaw = v; }, kevin, house, traps, burglars, nav, start, arrive, end, get phase() { return phase; }, get timeLeft() { return timeLeft; }, set timeLeft(v) { timeLeft = v; } };
