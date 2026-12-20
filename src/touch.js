// Touch controls for tablets: a joystick on the left to walk, drag anywhere
// else to look around, and big buttons on the right for the actions.

export const isTouch = () => matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 1;

export function setupTouch({ onLook, onButton }) {
  const state = { active: false, x: 0, y: 0 }; // joystick, -1..1 (y up = negative)
  const enable = () => {
    if (state.active) return;
    state.active = true;
    document.body.classList.add('touch');
  };
  if (isTouch()) enable();
  addEventListener('touchstart', enable, { passive: true, once: true });

  // iOS: no pinch zoom or double-tap zoom while playing
  for (const ev of ['gesturestart', 'gesturechange', 'dblclick']) document.addEventListener(ev, e => e.preventDefault(), { passive: false });

  // ---- joystick ----
  const pad = document.getElementById('stick');
  const knob = document.getElementById('stick-knob');
  let stickId = null, cx = 0, cy = 0;
  const R = 56; // pixels the knob can travel
  function moveStick(e) {
    let dx = e.clientX - cx, dy = e.clientY - cy;
    const d = Math.hypot(dx, dy);
    if (d > R) { dx *= R / d; dy *= R / d; }
    state.x = dx / R; state.y = dy / R;
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
  }
  pad.addEventListener('pointerdown', e => {
    if (stickId !== null) return;
    stickId = e.pointerId;
    pad.setPointerCapture(e.pointerId);
    const r = pad.getBoundingClientRect();
    cx = r.left + r.width / 2; cy = r.top + r.height / 2;
    pad.classList.add('on');
    moveStick(e);
  });
  pad.addEventListener('pointermove', e => { if (e.pointerId === stickId) moveStick(e); });
  const releaseStick = e => {
    if (e.pointerId !== stickId) return;
    stickId = null;
    state.x = state.y = 0;
    knob.style.transform = '';
    pad.classList.remove('on');
  };
  pad.addEventListener('pointerup', releaseStick);
  pad.addEventListener('pointercancel', releaseStick);

  // ---- drag to look (any finger on the game itself) ----
  const canvas = document.getElementById('scene');
  const looks = new Map();
  canvas.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse') return;
    looks.set(e.pointerId, { x: e.clientX, y: e.clientY });
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', e => {
    const p = looks.get(e.pointerId);
    if (!p) return;
    onLook(e.clientX - p.x, e.clientY - p.y);
    p.x = e.clientX; p.y = e.clientY;
  });
  const endLook = e => looks.delete(e.pointerId);
  canvas.addEventListener('pointerup', endLook);
  canvas.addEventListener('pointercancel', endLook);

  // ---- action buttons ----
  for (const b of document.querySelectorAll('#touch-buttons [data-act]')) {
    b.addEventListener('pointerdown', e => { e.preventDefault(); b.classList.add('down'); onButton(b.dataset.act); });
    const up = () => b.classList.remove('down');
    b.addEventListener('pointerup', up);
    b.addEventListener('pointercancel', up);
    b.addEventListener('pointerleave', up);
  }

  return state;
}
