import { create, steer, boost, tick } from './core/run.js';
import { createScene } from './render/scene.js';
import { drawHud, turnKey } from './ui/hud.js';
import { Mixer } from './audio/mixer.js';

const $ = (id) => document.getElementById(id);
const audio = new Mixer();
let mode = 'cover',
  free = true,
  run = create(free),
  chase = true,
  previous = 0,
  clock = 0,
  render,
  accumulator = 0,
  best = 0;
try {
  best = Number(localStorage.getItem('caspian-3d-best')) || 0;
} catch {}
const brakeKeys = new Set();
function handbrake(key, pressed) {
  if (pressed) brakeKeys.add(key);
  else brakeKeys.delete(key);
  run.brake = brakeKeys.size > 0;
}
function visibility(playing) {
  $('screen').hidden = playing;
  $('drive').hidden = playing || mode === 'pause';
  for (const id of ['hud', 'pause', 'cam']) $(id).hidden = !playing;
}
function start() {
  if (!render) return;
  if (mode !== 'pause') run = create(free);
  previous = performance.now();
  accumulator = 0;
  mode = 'play';
  visibility(true);
  audio.unlock();
  audio.event('start');
  document.activeElement?.blur();
}
function overlay(state) {
  if (mode !== 'play') return;
  mode = state;
  audio.stop();
  brakeKeys.clear();
  run.brake = false;
  run.input.fill(false);
  visibility(false);
  const won = state === 'won',
    paused = state === 'pause';
  if (won && (!best || run.elapsed < best)) {
    best = run.elapsed;
    try {
      localStorage.setItem('caspian-3d-best', String(best));
    } catch {}
  }
  $('top').textContent = paused ? 'ON' : won ? 'SHIFT' : 'RUN';
  $('bottom').textContent = paused ? 'HOLD' : won ? 'DONE' : 'OVER';
  $('copy').textContent = paused
    ? free
      ? 'At speed, hold W and steer with A or D. Tap Space to slide, then release and straighten out.'
      : 'Tap a turn before the junction. Boost to push patrols aside. Deliveries refill your nitro.'
    : won
      ? 'Five drops in ' + run.elapsed.toFixed(1) + 's. Personal best: ' + best.toFixed(1) + 's.'
      : (run.hp ? 'Time ran out. ' : 'Caught by patrols. ') +
        run.score +
        ' of 5 delivered. Try changing bridges on your next run.';
  $('go').textContent = paused ? 'Resume' : 'Run again';
}
function turn(d) {
  if (mode !== 'play') return;
  if (free) run.input[d] = true;
  else steer(run, turnKey(d, run.p.d, chase));
}
function camera() {
  if (mode !== 'play') return;
  chase = !chase;
  run.queued = null;
  run.notice = free
    ? chase
      ? 'CHASE CAMERA'
      : 'PORT CAMERA'
    : chase
      ? 'CHASE  /  ← → TURN RELATIVE TO CAR'
      : 'PORT  /  FOLLOW MAP DIRECTIONS';
  run.noteTime = 2;
}
$('go').onclick = start;
$('drive').onclick = () => {
  free = !free;
  $('drive').textContent = free ? 'Drive: Free' : 'Drive: Assisted';
  $('help').innerHTML =
    (free
      ? 'W / S &middot; Gas / Reverse &nbsp; A / D &middot; Steer &nbsp; Space / B &middot; Handbrake'
      : 'WASD / Arrows &middot; Queue turn &nbsp; Space / B &middot; Brake') +
    '<br>Shift &middot; Boost &nbsp; C &middot; Camera &nbsp; P &middot; Pause';
  $('brake').textContent = free ? 'Handbrake' : 'Brake';
  $('drive').blur();
};
$('pause').onclick = () => overlay('pause');
$('cam').onclick = camera;
$('sound').onclick = () => {
  audio.enabled = !audio.enabled;
  if (!audio.enabled) audio.stop();
  else audio.unlock();
  $('sound').textContent = audio.enabled ? 'Audio on' : 'Audio off';
  $('sound').blur();
};
const arrows = {
  ArrowRight: 0,
  ArrowDown: 1,
  ArrowLeft: 2,
  ArrowUp: 3,
  KeyD: 0,
  KeyS: 1,
  KeyA: 2,
  KeyW: 3,
};
addEventListener('keydown', (e) => {
  if (e.altKey || e.ctrlKey || e.metaKey || e.repeat) return;
  const k = e.code;
  if ((k === 'Space' || k === 'Enter') && e.target.tagName === 'BUTTON') return;
  if (k in arrows || k === 'Space') e.preventDefault();
  if (k === 'KeyP' || k === 'Escape') {
    if (mode === 'pause') start();
    else overlay('pause');
  } else if (mode !== 'play') {
    if (k === 'Enter' || k === 'Space') start();
  } else if (k in arrows) turn(arrows[k]);
  else if (k === 'KeyC') camera();
  else if (k === 'KeyB' || k === 'Space') handbrake(k, true);
  else if (k === 'ShiftLeft' || k === 'ShiftRight') boost(run);
});
addEventListener('keyup', (e) => {
  if (e.code in arrows) run.input[arrows[e.code]] = false;
  if (e.code === 'KeyB' || e.code === 'Space') handbrake(e.code, false);
});
addEventListener('blur', () => overlay('pause'));
document.addEventListener('visibilitychange', () => {
  if (document.hidden) overlay('pause');
});
document.querySelectorAll('[data-dir]').forEach((btn) => {
  const d = Number(btn.dataset.dir);
  btn.onpointerdown = (e) => {
    e.preventDefault();
    btn.setPointerCapture(e.pointerId);
    turn(d);
  };
  btn.onlostpointercapture = () => {
    run.input[d] = false;
  };
});
$('boost').onpointerdown = (e) => {
  e.preventDefault();
  boost(run);
};
$('brake').onpointerdown = (e) => {
  e.preventDefault();
  e.target.setPointerCapture(e.pointerId);
  handbrake(e.pointerId, true);
};
$('brake').onlostpointercapture = (e) => handbrake(e.pointerId, false);
$('cam').addEventListener('click', () => $('cam').blur());
function loop(now) {
  const delta = Math.max(0, Math.min((now - previous) / 1000, 0.1));
  previous = now;
  if (mode === 'play' || mode === 'cover') clock += delta;
  if (mode === 'play') {
    accumulator += delta;
    while (accumulator >= 1 / 120) {
      tick(run, 1 / 120);
      accumulator -= 1 / 120;
    }
    for (const event of run.events.splice(0)) audio.event(event);
    audio.update(run.speed, run.skid);
    drawHud(run, chase);
    if (run.status !== 'playing') overlay(run.status);
  }
  render(run, clock, mode === 'cover', chase, mode === 'play' ? accumulator * 120 : 1);
  requestAnimationFrame(loop);
}
function fail(error) {
  $('error').hidden = false;
  $('error').textContent = error.message;
  $('go').disabled = true;
  audio.stop();
}
$('world').addEventListener('webglcontextlost', () =>
  fail(Error('Graphics context lost. Reload the game.')),
);
try {
  render = createScene($('world'));
  $('go').textContent = 'Start run';
  $('go').disabled = false;
  requestAnimationFrame(loop);
} catch (error) {
  fail(error);
}
