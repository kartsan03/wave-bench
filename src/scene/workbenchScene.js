import * as T from 'three';
import { FIELD } from '../core/waveEngine.js';
import { materials, haloMap, flat, paint } from './materials.js';
import { laboratory } from './lab.js';
import { waveSurface } from './surface.js';
import { statusBoard } from './board.js';

const TAU = Math.PI * 2;
function place(parent, obj, x, y, z) {
  obj.position.set(x, y, z);
  parent.add(obj);
  return obj;
}
function mesh(parent, geo, mat, ...xyz) {
  return place(parent, new T.Mesh(geo, mat), ...xyz);
}
const box = (p, w, h, d, m, ...pos) => mesh(p, new T.BoxGeometry(w, h, d), m, ...pos);
const panel = (p, w, h, m, ...pos) => mesh(p, new T.PlaneGeometry(w, h), m, ...pos);
const rod = (p, r, h, m, ...pos) => mesh(p, new T.CylinderGeometry(r, r, h, 56), m, ...pos);
function ring(p, r, thickness, mat, y, arc = TAU) {
  const part = mesh(p, new T.TorusGeometry(r, thickness, 8, 80, arc), mat, 0, y, 0);
  part.rotation.x = -Math.PI / 2;
  return part;
}
function slab(p, w, h, depth, r, mat, x, y, z, horizontal = true) {
  const a = w / 2 - r, b = h / 2 - r;
  const path = new T.Shape();
  path.moveTo(-a, -h / 2);
  path.lineTo(a, -h / 2);
  path.quadraticCurveTo(w / 2, -h / 2, w / 2, -b);
  path.lineTo(w / 2, b);
  path.quadraticCurveTo(w / 2, h / 2, a, h / 2);
  path.lineTo(-a, h / 2);
  path.quadraticCurveTo(-w / 2, h / 2, -w / 2, b);
  path.lineTo(-w / 2, -b);
  path.quadraticCurveTo(-w / 2, -h / 2, -a, -h / 2);
  const bevel = Math.min(0.026, depth * 0.26);
  const geo = new T.ExtrudeGeometry(path, {
    depth: depth - 2 * bevel, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 6
  });
  geo.translate(0, 0, bevel - depth / 2);
  if (horizontal) geo.rotateX(-Math.PI / 2);
  return mesh(p, geo, mat, x, y, z);
}

function scales() {
  return paint(3072, 2048, (c, w, h) => {
    c.fillStyle = '#e6b16b';
    c.textAlign = 'center';
    c.font = 'bold 43px monospace';
    for (let i = 0; i <= 120; i++) {
      const x = 119 + i * (w - 238) / 120;
      const len = i % 10 === 0 ? 46 : i % 5 === 0 ? 31 : 16;
      c.fillRect(x, h - 109, 4, len);
      c.fillRect(x, 109, 3, -len);
    }
    for (const [j, value] of ['1×', '1.5×', '2×', '3×'].entries()) {
      c.fillText(value, 119 + (j + 0.5) * (w - 238) / 4, h - 11);
    }
    for (let j = 0; j <= 74; j++) {
      const y = 134 + j * (h - 268) / 74;
      const len = j % 5 === 0 ? 46 : 20;
      c.fillRect(88, y, -len, 3);
      c.fillRect(w - 88, y, len, 3);
    }
    c.strokeStyle = '#82968b';
    c.lineWidth = 2;
    c.globalAlpha = 0.37;
    c.beginPath();
    for (let j = 0; j <= 12; j++) {
      c.moveTo(119 + j * (w - 238) / 12, 134); c.lineTo(119 + j * (w - 238) / 12, h - 134);
    }
    for (let j = 0; j <= 8; j++) {
      c.moveTo(119, 134 + j * (h - 268) / 8); c.lineTo(w - 119, 134 + j * (h - 268) / 8);
    }
    c.stroke();
  });
}

function plinth(world, m) {
  slab(world, 6.62, 4.38, 0.18, 0.28, m.black, 0, -0.47, 0);
  slab(world, 6.85, 4.6, 0.045, 0.29, m.brass, 0, -0.384, 0);
  slab(world, 6.92, 4.64, 0.289, 0.31, m.walnut, 0, -0.224, 0);
  slab(world, 6.89, 4.61, 0.043, 0.305, m.gold, 0, -0.073, 0).renderOrder = -1;
  slab(world, 6.83, 4.55, 0.072, 0.285, m.enamel, 0, -0.037, 0).renderOrder = -2;
  slab(world, 6.1, 3.86, 0.03, 0.09, m.brass, 0, 0, 0);
  slab(world, 6.045, 3.805, 0.038, 0.065, m.slate, 0, 0, 0).renderOrder = -3;
  const ticks = panel(world, 6.5, 4.33, flat(0xffffff, {
    map: scales(), transparent: true, depthWrite: false
  }), 0, 0.022, 0);
  ticks.rotation.x = -Math.PI / 2;
  for (const x of [-3.23, 3.23]) {
    for (const z of [-2.065, 2.065]) {
      rod(world, 0.077, 0.032, m.bronze, x, 0.01, z);
      rod(world, 0.053, 0.028, m.brass, x, 0.022, z);
      box(world, 0.076, 0.004, 0.013, m.black, x, 0.037, z).rotation.y = x * z * 0.11;
    }
  }
  for (const x of [-2.85, 2.85]) {
    box(world, 0.1, 0.275, 0.045, m.brass, x, -0.22, 2.33);
    box(world, 0.055, 0.25, 0.05, m.gold, x, -0.22, 2.333);
  }
  const plate = paint(768, 96, c => {
    c.fillStyle = '#d9ac71';
    c.fillRect(0, 0, 768, 96);
    c.fillStyle = '#342111';
    c.font = 'bold 55px monospace';
    c.textAlign = 'center';
    c.fillText('W A V E   B E N C H', 384, 68);
    for (const x of [30, 738]) {
      c.beginPath(); c.arc(x, 48, 9, 0, TAU); c.fill();
    }
  });
  panel(world, 1.24, 0.155, flat(0xffffff, {map: plate}), 0, -0.218, 2.35);
}

function baffles(world, m) {
  const walls = place(world, new T.Group(), 0, 0, 0);
  for (const x of [-FIELD.x, FIELD.x]) {
    const pane = box(walls, 0.045, 1.08, 3.76, m.glass, x, 0.55, 0);
    pane.renderOrder = 3;
    box(walls, 0.055, 0.023, 3.77, m.mint, x, 1.09, 0);
    for (const z of [-1.84, 1.84]) {
      box(walls, 0.093, 1.12, 0.064, m.brass, x, 0.56, z);
      box(walls, 0.169, 0.26, 0.21, m.bronze, x, 0.13, z);
      box(walls, 0.14, 0.052, 0.18, m.gold, x, 1.11, z);
    }
  }
  return walls;
}

function glow(group, halo, color, size, y, opacity) {
  const sprite = new T.Sprite(new T.SpriteMaterial({
    map: halo, color, opacity, depthWrite: false, blending: T.AdditiveBlending
  }));
  sprite.scale.set(size, size, 1);
  sprite.renderOrder = 6;
  return place(group, sprite, 0, y, 0);
}

function emitter(world, m, halo, id) {
  const body = place(world, new T.Group(), 0, 0, 0);
  // Turned collars, a luminous core and a knurled grip.
  for (const [r, h, y, mat] of [
    [0.39, 0.105, 0.08, m.black], [0.365, 0.058, 0.155, m.brass],
    [0.295, 0.58, 0.47, m.turned], [0.304, 0.17, 0.635, m.turned],
    [0.307, 0.04, 0.73, m.black], [0.3, 0.09, 0.798, m.lamp],
    [0.338, 0.055, 0.873, m.gold], [0.315, 0.18, 0.979, m.turned],
    [0.333, 0.033, 1.083, m.gold], [0.284, 0.023, 1.104, m.bronze],
    [0.25, 0.018, 1.121, m.enamel]
  ]) rod(body, r, h, mat, 0, y, 0);
  const pool = panel(body, 2.45, 2.45, flat(0x020306, {
    map: halo, transparent: true, depthWrite: false
  }), 0.05, 0.028, 0.03);
  pool.rotation.x = -Math.PI / 2;
  pool.renderOrder = 1;
  const knurls = new T.InstancedMesh(new T.BoxGeometry(0.013, 0.156, 0.012), m.bronze, 64);
  const matrix = new T.Matrix4();
  for (let j = 0; j < knurls.count; j++) {
    const a = TAU * j / knurls.count;
    matrix.makeRotationY(a).setPosition(0.317 * Math.sin(a), 0.981, 0.317 * Math.cos(a));
    knurls.setMatrixAt(j, matrix);
  }
  body.add(knurls);
  const label = paint(256, 256, () => {});
  const cap = panel(body, 0.456, 0.456, flat(0xffffff, {
    map: label, transparent: true, depthWrite: false
  }), 0, 1.134, 0);
  cap.rotation.x = -Math.PI / 2;
  const selected = ring(body, 0.271, 0.015, m.lamp, 1.126);
  ring(body, 0.37, 0.018, m.lamp, 0.18);
  glow(body, halo, 0xff8a19, 1.86, 0.79, 0.74);
  const gleam = glow(body, halo, 0xff9f40, 0.94, 0.8, 0.62);
  gleam.position.z = 0.32;
  gleam.scale.y = 0.29;
  const hit = rod(body, 0.38, 1.19, flat(0xffffff, {visible: false}), 0, 0.597, 0);
  hit.userData.emitter = id;
  let previous;
  function refresh(e, active) {
    body.visible = Boolean(e);
    if (!e) return;
    body.position.set(e.x, 0, e.z);
    selected.visible = active;
    const stamp = e.ratio + '/' + e.phase;
    if (previous === stamp) return;
    previous = stamp;
    const c = label.image.getContext('2d');
    c.clearRect(0, 0, 256, 256);
    c.fillStyle = '#ffeac5'; c.textAlign = 'center';
    c.font = 'bold 109px sans-serif'; c.fillText('ABCD'[id], 128, 132);
    c.font = 'bold 59px sans-serif'; c.fillText(e.ratio + '×', 128, 199);
    c.save();
    c.translate(128, 128); c.rotate(e.phase * Math.PI / 180);
    c.fillRect(-6, -122, 12, 24);
    c.restore();
    label.needsUpdate = true;
  }
  return { hit, refresh };
}

function sensor(world, m, halo) {
  const group = place(world, new T.Group(), 0, 0.95, 0);
  const trim = flat(0xffefd1);
  ring(group, 0.25, 0.029, m.black, -0.024);
  ring(group, 0.25, 0.017, trim, 0.003);
  const arc = ring(group, 0.306, 0.015, trim, 0, TAU * 0.999);
  const total = arc.geometry.index.count;
  const core = rod(group, 0.048, 0.025, trim, 0, 0, 0);
  const minus = box(group, 0.184, 0.022, 0.048, trim, 0, 0, 0);
  const pulse = ring(group, 0.26, 0.014, flat(0x5dffbb, {
    transparent: true, depthWrite: false
  }), 0);
  pulse.renderOrder = 5;
  const aura = glow(group, halo, 0xffbc56, 1.15, 0, 0.5);
  for (const d of [-1, 1]) {
    box(group, 0.083, 0.019, 0.022, trim, 0.346 * d, 0, 0);
    box(group, 0.022, 0.019, 0.083, trim, 0, 0, 0.346 * d);
  }
  let since = -10, locked = false;
  function refresh(s, now) {
    group.visible = Boolean(s);
    if (s) {
      group.position.set(s.x, 0.95, s.z);
      trim.color.set(s.locked ? 0x33ffb8 : 0xffe6af);
      aura.material.color.set(s.locked ? 0x04ffa7 : 0xffb941);
      aura.material.opacity = s.locked ? 0.87 : 0.32;
      arc.geometry.setDrawRange(0, Math.round(total * s.progress / 6) * 6);
      core.visible = s.kind === 'crest';
      minus.visible = !core.visible;
      if (s.locked && !locked) since = now;
    }
    locked = !!s?.locked;
  }
  function tick(now) {
    const t = now - since;
    pulse.visible = locked && t >= 0 && t < 1;
    if (pulse.visible) {
      pulse.scale.setScalar(1 + 2.1 * (1 - (1 - t) ** 2));
      pulse.material.opacity = 1 - t;
    }
  }
  return { refresh, tick };
}

export function workbenchScene() {
  const scene = new T.Scene();
  const world = place(scene, new T.Group(), 0, 0, 0);
  const m = materials(), halo = haloMap();
  const {room, motes} = laboratory(scene, world, halo);
  plinth(world, m);
  const walls = baffles(world, m);
  const surface = waveSurface(world);
  const board = statusBoard(world, m, slab, rod, panel);
  const knobs = Array.from({length: 4}, (_, i) => emitter(world, m, halo, i));
  const sensors = Array.from({length: 3}, () => sensor(world, m, halo));
  const plane = new T.Plane(), up = new T.Vector3(0, 1, 0);
  let picks = [];
  function refresh(state, result, ui, now) {
    walls.visible = state.baffles;
    knobs.forEach((k, i) => k.refresh(state.emitters[i], ui.selected === i));
    sensors.forEach((s, i) => s.refresh(result.sensors[i], now));
    board.refresh(state, result, ui);
    picks = knobs.slice(0, state.emitters.length).map(k => k.hit);
    if (ui.xr) picks.push(board.buttons);
    if (state.baffles) picks.push(...walls.children.filter(obj => obj.material === m.glass));
    world.updateMatrixWorld(true);
  }
  function pick(ray) {
    const hit = ray.intersectObjects(picks, false)[0];
    if (!hit) return null;
    const { object, distance, uv } = hit;
    if (object === board.buttons) return { action: board.actionAt(uv), distance };
    if (object.material === m.glass) return { action: 'baffles', distance };
    return { id: object.userData.emitter, distance };
  }
  function project(ray, y = 0) {
    plane.set(up, -y).applyMatrix4(world.matrixWorld);
    const hit = ray.ray.intersectPlane(plane, new T.Vector3());
    return hit && world.worldToLocal(hit);
  }
  function update(time, now) {
    surface.update(time);
    motes.rotation.y = 0.027 * Math.sin(time * 0.22);
    sensors.forEach(s => s.tick(now));
  }
  return { scene, world, room, refresh, update, pick, project, rebuild: surface.rebuild };
}
