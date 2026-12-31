import * as T from 'three';
import { PRESETS } from '../core/waveEngine.js';
import { flat, paint } from './materials.js';

export function statusBoard(world, m, slab, rod, panel) {
  const group = new T.Group();
  world.add(group);
  group.position.set(0, 1.24, -2.32);
  group.rotation.x = -0.51;
  const W = 3.78, H = 0.66;
  slab(group, W + 0.15, H + 0.15, 0.12, 0.075, m.black, 0, 0, -0.04, false);
  slab(group, W + 0.085, H + 0.085, 0.04, 0.056, m.brass, 0, 0, 0.023, false);
  slab(group, W + 0.054, H + 0.054, 0.04, 0.05, m.enamel, 0, 0, 0.041, false);
  for (const x of [-1.52, 1.52]) {
    rod(world, 0.048, 0.99, m.brass, x, 0.49, -2.16);
    rod(world, 0.09, 0.11, m.bronze, x, 0.053, -2.16);
  }
  const screen = paint(1512, 264, () => {});
  const face = panel(group, W, H, flat(0xffffff, {map: screen}), 0, 0, 0.064);
  const controls = paint(2000, 390, () => {});
  const buttons = panel(group, 5.3, 1.034, flat(0xffffff, {map: controls}), 0, 0.995, 0.05);
  buttons.visible = false;
  const zones = ['prev', 'next', 'emitter', 'ratio', 'phase',
    'baffles', 'pause', 'sound', 'reset', 'exit'];
  const actionAt = uv => zones[(uv.y > 0.5 ? 0 : 5) + Math.min(Math.floor(uv.x * 5), 4)];
  // Moving a knob can produce many ray events per frame. Only upload new
  // textures if a displayed value changes.
  let previous;
  function refresh(state, result, ui) {
    const count = result.sensors.filter(s => s.locked).length;
    const values = [state.index, count, state.baffles, ui.xr, ui.selected, ui.paused, ui.sound];
    for (const e of state.emitters) values.push(e.ratio, e.phase);
    const stamp = values.join('/');
    if (previous === stamp) return;
    previous = stamp;
    const preset = PRESETS[state.index];
    const c = screen.image.getContext('2d');
    const ink = result.locked ? '#60ffd0' : '#f8db9f';
    c.fillStyle = '#0c181b';
    c.fillRect(0, 0, 1512, 264);
    c.textAlign = 'left';
    c.fillStyle = ink;
    c.font = 'bold 53px monospace';
    c.fillText(result.locked ? 'HARMONIC LOCK' : preset.name.toUpperCase(), 62, 100);
    c.font = '50px sans-serif';
    c.fillStyle = '#d1e4df';
    const goal = result.sensors[0].kind === 'node' ? 'nulls' : 'crests';
    c.fillText(result.locked ? preset.name : preset.hint, 60, 193);
    c.strokeStyle = '#344f4d';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(848, 47); c.lineTo(848, 217);
    c.stroke();
    c.strokeStyle = result.locked ? ink : '#64dace';
    c.lineWidth = 6;
    c.beginPath();
    for (let i = 0; i < 287; i++) {
      let y = 0;
      for (const e of state.emitters) y += Math.sin(i * 0.067 * e.ratio + e.phase * Math.PI / 180);
      c.lineTo(907 + i, 132 + y * Math.sin(i / 286 * Math.PI) * 67 / state.emitters.length);
    }
    c.stroke();
    c.textAlign = 'center';
    c.fillStyle = ink;
    c.font = 'bold 74px monospace';
    c.fillText(count + '/' + result.sensors.length, 1337, 132);
    c.font = '40px monospace';
    c.fillStyle = '#bdd5cc';
    c.fillText(goal.toUpperCase(), 1337, 193);
    screen.needsUpdate = true;

    buttons.visible = Boolean(ui.xr);
    if (!ui.xr) return;
    const b = controls.image.getContext('2d');
    const e = state.emitters[ui.selected];
    b.fillStyle = '#775b3c';
    b.fillRect(0, 0, 2000, 390);
    b.textAlign = 'center';
    b.font = 'bold 56px sans-serif';
    ['< Back', 'Next >', 'Emitter ' + 'ABCD'[ui.selected], e.ratio + '×', e.phase + '°',
      state.baffles ? 'Walls on' : 'Walls off', ui.paused ? 'Play' : 'Pause',
      ui.sound ? 'Sound on' : 'Sound off', 'Reset', 'Exit XR'].forEach((label, n) => {
      const x = n % 5 * 400, y = Math.floor(n / 5) * 195;
      b.fillStyle = '#15252a'; b.fillRect(x + 4, y + 4, 392, 187);
      b.fillStyle = '#ffe0ac'; b.fillText(label, x + 200, y + 118);
    });
    controls.needsUpdate = true;
  }
  return { refresh, buttons, actionAt, face };
}
