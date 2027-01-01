import * as T from 'three';
import { Spatial } from '@webspatial/core-sdk';
import { OrbitControls } from 'three/addons/OrbitControls.js';
import { PRESETS, createState, cycle, evaluate, move, reset } from './core/waveEngine.js';
import { workbenchScene } from './scene/workbenchScene.js';
import { harmonicAudio } from './audio/harmonicAudio.js';
import { xrRig } from './xr/xrRig.js';
import { webSpatialBridge } from './xr/webSpatialBridge.js';

// Hold the live nodes. Spatial panels move some of them to another document.
const nodes = Object.fromEntries(Array.from(document.querySelectorAll('[id]'), node => [node.id, node]));
const el = id => nodes[id];
const canvas = el('lab');
const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setClearColor(0x000000, 0);
const bench = workbenchScene();
const camera = new T.PerspectiveCamera(33, 1, 0.025, 100);
const orbit = new OrbitControls(camera, canvas);
orbit.enablePan = false;
orbit.minDistance = 6;
orbit.maxDistance = 19;
orbit.minPolarAngle = 0.09;
orbit.maxPolarAngle = 1.37;
orbit.rotateSpeed = 0.64;
const audio = harmonicAudio();
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const ui = { selected: 0, paused: reduced.matches, sound: false, xr: null };
const grabs = new Map();
let state = createState();
let result = evaluate(state);
let time = 0, last = 0, frameNumber = 0, notice;
const now = () => performance.now() / 1000;

function message(text) {
  el('message').textContent = text;
  clearTimeout(notice);
  notice = setTimeout(() => { el('message').textContent = ''; }, 4000);
}

// Fit both the near apron and the raised rear dial between live toolbars.
// Queries here find the stand-ins when the toolbars float as spatial panels.
function fit() {
  if (ui.xr || renderer.xr.isPresenting) return;
  const w = canvas.clientWidth, h = canvas.clientHeight;
  const portrait = w <= 850 && h >= w;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.zoom = 1;
  camera.clearViewOffset();
  orbit.target.set(0, 0.28, 0);
  camera.position.setFromSphericalCoords(11.9, portrait ? 0.63 : 0.945, portrait ? 0.075 : 0.21);
  camera.position.add(orbit.target);
  orbit.update();
  camera.updateMatrixWorld();
  const bounds = new T.Box2();
  const extend = (x, y, z) => bounds.expandByPoint(new T.Vector2().copy(new T.Vector3(x, y, z).project(camera)));
  for (const sign of [-1, 1]) {
    extend(3.43 * sign, -0.5, 2.26);
    extend(3.43 * sign, 0, -2.29);
    extend(1.95 * sign, 1.59, -2.52);
  }
  const plaque = document.querySelector('#status').getBoundingClientRect();
  const framed = plaque.height > 1;
  const top = framed ? plaque.bottom + 8 : h * 0.111;
  const bottom = document.querySelector('main').getBoundingClientRect().top + (framed ? -9 : h * 0.01);
  const a = bounds.getSize(new T.Vector2()), center = bounds.getCenter(new T.Vector2());
  camera.zoom = 2 * Math.min((portrait ? 0.902 : 0.818) / a.x, (bottom - top) / (h * a.y));
  const dx = camera.zoom * center.x * w / 2;
  const dy = (h - top - bottom - camera.zoom * center.y * h) / 2;
  camera.setViewOffset(w, h, dx, dy, w, h);
  camera.updateProjectionMatrix();
}

function refresh() {
  const {selected, paused, sound} = ui;
  const e = state.emitters[selected];
  const preset = PRESETS[state.index];
  el('number').textContent = 'Preset 0' + (state.index + 1) + ' / 06';
  el('name').textContent = preset.name;
  for (const [id, label] of Object.entries({
    emitter: 'ABCD'[selected], ratio: e.ratio + '×', phase: e.phase + '°',
    pause: paused ? 'Play' : 'Pause', sound: sound ? 'Sound on' : 'Sound off'
  })) el(id).querySelector('span').textContent = label;
  el('emitter').ariaLabel = 'Emitter ' + 'ABCD'[selected] + ', select next';
  el('pause').ariaLabel = paused ? 'Play' : 'Pause';
  el('pause').ariaPressed = String(paused);
  el('baffles').ariaPressed = String(state.baffles);
  el('sound').ariaPressed = String(sound);
  Array.from(el('choices').children).forEach((btn, i) => { btn.ariaCurrent = String(i === state.index); });
  el('status').classList.toggle('lock', result.locked);
  const count = result.sensors.filter(s => s.locked).length;
  const goal = result.sensors[0].kind === 'node' ? 'nulls' : 'crests';
  el('score').textContent = result.locked ? 'Harmonic lock' : count + ' / ' + result.sensors.length + ' ' + goal;
  el('hint').textContent = result.locked ? preset.name : preset.hint;
  bench.refresh(state, result, ui, now());
}

function change() {
  const wasLocked = result.locked;
  result = evaluate(state);
  bench.rebuild(state);
  if (!wasLocked && result.locked) audio.lock();
  refresh();
}
function menu(show) {
  el('choices').hidden = !show;
  el('preset').ariaExpanded = String(show);
}
function loadPreset(index) {
  grabs.clear();
  if (index === state.index) reset(state);
  else state = createState(index);
  ui.selected = 0;
  time = 0;
  menu(false);
  change();
  fit();
}
function action(key, id = ui.selected) {
  switch (key) {
    case 'prev': return loadPreset((state.index + PRESETS.length - 1) % PRESETS.length);
    case 'next': return loadPreset((state.index + 1) % PRESETS.length);
    case 'reset': return loadPreset(state.index);
    case 'emitter': ui.selected = (ui.selected + 1) % state.emitters.length; break;
    case 'ratio':
    case 'phase':
      ui.selected = id;
      cycle(state, id, key);
      audio.pluck(state.emitters[id].ratio);
      return change();
    case 'baffles': state.baffles = !state.baffles; return change();
    case 'pause': ui.paused = !ui.paused; break;
    case 'sound':
      try { ui.sound = audio.toggle(); }
      catch { message('Audio unavailable in this browser.'); }
      break;
    case 'exit': return rig.exit();
  }
  refresh();
}

// Pointer and XR grips use the intersection height at the start of the drag.
// This preserves the offset from the knob center even under oblique rays.
const input = {
  action,
  start(owner, ray) {
    const hit = bench.pick(ray);
    if (!hit) return false;
    if (hit.action) {
      action(hit.action);
      return true;
    }
    const { id } = hit;
    if (Array.from(grabs.values()).some(g => g.id === id)) return true;
    const point = bench.world.worldToLocal(ray.ray.at(hit.distance, new T.Vector3()));
    const { x, z } = state.emitters[id];
    grabs.set(owner, {id, point, x, z, moved: false});
    ui.selected = id;
    refresh();
    return true;
  },
  drag(owner, ray) {
    const g = grabs.get(owner);
    if (!g) return;
    const p = bench.project(ray, g.point.y);
    if (!p) return;
    const dx = p.x - g.point.x, dz = p.z - g.point.z;
    if (!g.moved && Math.hypot(dx, dz) < (ui.xr ? 0.11 : 0.052)) return;
    g.moved = true;
    const knob = state.emitters[g.id];
    const {x, z} = knob;
    move(state, g.id, g.x + dx, g.z + dz);
    if (knob.x === x && knob.z === z) return;
    if (state.emitters.some(e => e !== knob && Math.hypot(e.x - knob.x, e.z - knob.z) < 0.76)) {
      move(state, g.id, x, z);
      return;
    }
    change();
  },
  end(owner, ray) {
    const g = grabs.get(owner);
    if (!g) return;
    input.drag(owner, ray);
    grabs.delete(owner);
    if (!g.moved) action('ratio', g.id);
  },
  cancel(owner) { grabs.delete(owner); }
};

const panels = webSpatialBridge(new Spatial(), { onPanel: listen, onChange: fit });
const rig = xrRig(renderer, bench, input, mode => {
  ui.xr = mode;
  grabs.clear();
  orbit.enabled = !mode;
  if (mode) camera.clearViewOffset();
  else fit();
  refresh();
}, message, panels);

const pointer = new T.Raycaster();
function rayFor(event) {
  pointer.setFromCamera({
    x: 2 * event.clientX / canvas.clientWidth - 1,
    y: 1 - 2 * event.clientY / canvas.clientHeight
  }, camera);
  return pointer;
}
canvas.addEventListener('pointerdown', event => {
  if (ui.xr) return;
  document.activeElement?.blur();
  if (event.button === 0 && input.start(event.pointerId, rayFor(event))) {
    event.stopImmediatePropagation();
    canvas.setPointerCapture(event.pointerId);
    canvas.style.cursor = 'grabbing';
  }
}, true);
canvas.addEventListener('pointermove', event => {
  if (ui.xr) return;
  const ray = rayFor(event);
  if (grabs.has(event.pointerId)) input.drag(event.pointerId, ray);
  else canvas.style.cursor = bench.pick(ray) ? 'pointer' : event.buttons ? 'grabbing' : 'grab';
});
canvas.addEventListener('pointerup', event => {
  input.end(event.pointerId, rayFor(event));
  canvas.style.cursor = 'grab';
});
for (const name of ['pointercancel', 'lostpointercapture']) {
  canvas.addEventListener(name, e => input.cancel(e.pointerId));
}
for (const key of ['prev', 'next', 'emitter', 'ratio', 'phase', 'baffles', 'reset', 'sound', 'pause']) {
  el(key).addEventListener('click', () => action(key));
}
el('enter').addEventListener('click', rig.enter);
el('preset').addEventListener('click', () => menu(el('choices').hidden));
PRESETS.forEach(({name}, i) => {
  const button = document.createElement('button');
  button.textContent = '0' + (i + 1) + '   ' + name;
  button.addEventListener('click', () => {
    loadPreset(i);
    el('preset').focus({preventScroll: true});
  });
  el('choices').append(button);
});
// The page and every spatial panel are separate windows with the same shortcuts.
function listen(view) {
  view.document.addEventListener('pointerdown', e => {
    if (!e.target.closest('.presets')) menu(false);
  });
  view.addEventListener('keydown', e => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.repeat) return;
    if (e.code === 'Escape') return menu(false);
    if (/^[1-6]$/.test(e.key)) return loadPreset(Number(e.key) - 1);
    if (e.code === 'Space' && e.target.matches('button:focus-visible')) return;
    const key = {KeyR: 'reset', KeyM: 'sound', Space: 'pause'}[e.code];
    if (key) { e.preventDefault(); action(key); }
  });
}
listen(window);
window.addEventListener('resize', fit);
reduced.addEventListener('change', () => { ui.paused = reduced.matches; refresh(); });
change();
fit();
panels.start();
renderer.setAnimationLoop((ms, frame) => {
  if (last && !ui.paused) time += Math.max(0, Math.min(0.1, (ms - last) / 1000));
  last = ms;
  rig.tick(frame);
  if (!ui.xr) orbit.update();
  bench.update(time, reduced.matches ? 1e9 : now());
  renderer.render(bench.scene, camera);
  frameNumber++;
});

// Read-only snapshots. Verification drives the same buttons and rays as a player.
window.__waveBench = {
  snapshot: () => structuredClone({state, result, ui, time, frameNumber, spatial: panels.snapshot()}),
  project(x, y, z) {
    const p = bench.world.localToWorld(new T.Vector3(x, y, z)).project(camera);
    return { x: (1 + p.x) * canvas.clientWidth / 2, y: (1 - p.y) * canvas.clientHeight / 2 };
  },
  pixelVariance() {
    if (ui.xr) return null;
    const sample = document.createElement('canvas');
    sample.width = 96; sample.height = 64;
    const ctx = sample.getContext('2d');
    renderer.render(bench.scene, camera);
    ctx.drawImage(canvas, 0, 0, 96, 64);
    const data = ctx.getImageData(0, 0, 96, 64).data;
    let sum = 0, squares = 0;
    for (let i = 0; i < data.length; i += 4) {
      const v = (data[i] + data[i+1] + data[i+2]) / 3;
      sum += v; squares += v * v;
    }
    const n = data.length / 4;
    return squares / n - (sum / n) ** 2;
  }
};
