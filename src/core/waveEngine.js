// Distances are in bench units. Positive z points towards the player.
export const RATIOS = [1, 1.5, 2, 3];
export const PHASES = [0, 90, 180];
export const LIMIT = { x: 2.64, z: 1.54 };
export const FIELD = { x: 3, z: 1.88 };
export const GRID = 48;
const TAU = 2 * Math.PI;
const K = TAU / 1.76;
const REFLECT = 0.72;
const emitter = (x, z, ratio = 1, phase = 0) => ({ x, z, ratio, phase });
const crest = (x, z, threshold = 0.94) => ({ x, z, kind: 'crest', threshold });
const node = (x, z, threshold = 0.14) => ({ x, z, kind: 'node', threshold });

export const PRESETS = [
  {
    name: 'Dual Beat', hint: 'Match the two frequencies', baffles: false,
    emitters: [emitter(-1.64, 0, 1), emitter(1.64, 0, 1.5)],
    targets: [crest(0, -0.89), crest(0, 0.89)]
  },
  {
    name: 'Standing Corridor', hint: 'Mirror A across the center', baffles: true,
    emitters: [emitter(-2, 0), emitter(1.25, 0.93)],
    targets: [crest(0, -1.12), crest(0, 0), crest(0, 1.12)]
  },
  {
    name: 'Phase Cancel', hint: 'Turn B half a cycle', baffles: false,
    emitters: [emitter(-1.6, 0), emitter(1.6, 0)],
    targets: [node(0, -0.78), node(0, 0.78)]
  },
  {
    name: 'Triad Node', hint: 'Bring C down to 1×', baffles: false,
    emitters: [emitter(-1.6, -0.9), emitter(1.6, -0.9), emitter(0, 1.38, 2)],
    targets: [node(-1.14, 1.32, 0.16), node(1.14, 1.32, 0.16)]
  },
  {
    name: 'Baffle Mirror', hint: 'Reflect the side waves', baffles: false,
    emitters: [emitter(-2.38, 0, 1.5), emitter(2.38, 0, 1.5)],
    targets: [crest(-1.18, -0.96, 1.3), crest(1.18, 0.96, 1.3)]
  },
  {
    name: 'Quiet Center', hint: 'Balance both diagonal pairs', baffles: true,
    emitters: [emitter(-1.6, -0.94), emitter(1.6, -0.94, 1, 180),
      emitter(-1.6, 0.94, 1, 180), emitter(1.14, 0.36)],
    targets: [node(-0.83, 0), node(0, 0), node(0.83, 0)]
  }
];

export function createState(index = 0) {
  const { emitters, baffles } = PRESETS[index];
  return { index, emitters: emitters.map(e => ({ ...e })), baffles };
}

export function reset(state) {
  return Object.assign(state, createState(state.index));
}

export function move(state, id, x, z) {
  const e = state.emitters[id];
  const clamp = (n, limit) => Math.min(limit, Math.max(-limit, n));
  if (Number.isFinite(x) && Number.isFinite(z)) {
    e.x = clamp(x, LIMIT.x);
    e.z = clamp(z, LIMIT.z);
  }
}

export function cycle(state, id, key) {
  const e = state.emitters[id];
  const steps = key === 'phase' ? PHASES : RATIOS;
  e[key] = steps[(steps.indexOf(e[key]) + 1) % steps.length];
}

// Sum complex pressure for each harmonic. Each hard wall contributes a
// first-order image source with positive pressure reflection coefficient.
function addPath(out, offset, dx, dz, e, gain) {
  const r = Math.hypot(dx, dz);
  const a = gain / (1 + 0.23 * r);
  const p = K * e.ratio * r + e.phase * Math.PI / 180;
  out[offset] += a * Math.cos(p);
  out[offset + 1] += a * Math.sin(p);
  return a;
}

function phasors(state, x, z, out, base) {
  let direct = 0;
  out.fill(0, base, base + 8);
  for (const e of state.emitters) {
    const i = base + 2 * RATIOS.indexOf(e.ratio);
    direct += addPath(out, i, x - e.x, z - e.z, e, 1);
    if (state.baffles) {
      for (const side of [-1, 1]) {
        addPath(out, i, x + e.x - 2 * side * FIELD.x, z - e.z, e, REFLECT);
      }
    }
  }
  return direct;
}

// Orthogonal frequencies contribute power independently over two base cycles.
// Use direct-path pressure as reference so a reflection can exceed unity.
export function amplitude(state, x, z) {
  const v = new Float64Array(8);
  const reference = phasors(state, x, z, v, 0);
  return Math.hypot(...v) / reference;
}

export function evaluate(state) {
  const sensors = PRESETS[state.index].targets.map(target => {
    const value = amplitude(state, target.x, target.z);
    const isNode = target.kind === 'node';
    const error = isNode ? value - target.threshold : target.threshold - value;
    return { ...target, value, locked: error <= 0, progress: Math.max(0, 1 - Math.max(0, error) * 1.6) };
  });
  return { sensors, locked: sensors.every(s => s.locked) };
}

// Rebuild spatial coefficients only on edits. Frames need eight temporal
// coefficients and one dot product per vertex, even with both walls up.
export function createField() {
  const table = new Float32Array(GRID * GRID * 8);
  const time = new Float32Array(8);
  const heights = new Float32Array(GRID * GRID);
  const coord = (i, size) => size * (2 * i / (GRID - 1) - 1);
  let scale;
  return {
    rebuild(state) {
      scale = 1.06 / Math.sqrt(state.emitters.length) / (state.baffles ? 1.33 : 1);
      for (let j = 0; j < GRID; j++) {
        for (let i = 0; i < GRID; i++) {
          phasors(state, coord(i, FIELD.x), coord(j, FIELD.z), table, (j * GRID + i) * 8);
        }
      }
    },
    sample(seconds) {
      RATIOS.forEach((f, j) => {
        const theta = seconds * 2.25 * f;
        time[j * 2] = Math.cos(theta) * scale;
        time[j * 2 + 1] = Math.sin(theta) * scale;
      });
      for (let n = 0; n < heights.length; n++) {
        let p = 0;
        for (let k = 0; k < 8; k++) p += table[n * 8 + k] * time[k];
        heights[n] = Math.tanh(p);
      }
      return heights;
    }
  };
}
