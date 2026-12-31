import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  createState, move, cycle, reset, evaluate, amplitude, createField, GRID, LIMIT, PRESETS
} from '../src/core/waveEngine.js';

const solutions = [
  s => cycle(s, 0, 'ratio'),
  s => move(s, 1, 2, 0),
  s => { cycle(s, 1, 'phase'); cycle(s, 1, 'phase'); },
  s => { cycle(s, 2, 'ratio'); cycle(s, 2, 'ratio'); },
  s => { s.baffles = true; },
  s => move(s, 3, 1.6, 0.94)
];

for (const [i, solve] of solutions.entries()) {
  test(PRESETS[i].name + ' starts open, solves, resets and repeats', () => {
    const s = createState(i);
    const before = structuredClone(s);
    assert.equal(evaluate(s).locked, false);
    solve(s);
    const result = evaluate(s);
    assert.ok(result.locked, JSON.stringify(result.sensors));
    assert.ok(result.sensors.every(t => t.progress === 1));
    reset(s);
    assert.deepEqual(s, before);
    assert.equal(evaluate(s).locked, false);
    solve(s);
    assert.deepEqual(evaluate(s), result);
  });
}

test('Opposite phases cancel along the bisector with either wall setting', () => {
  const s = createState(2);
  solutions[2](s);
  for (const walls of [false, true]) {
    s.baffles = walls;
    for (let z = -1.8; z < 1.8; z += 0.07) assert.ok(amplitude(s, 0, z) < 1e-12);
    assert.ok(amplitude(s, 0.18, 0) > 0.1);
  }
});

test('Image sources preserve reflection parity with asymmetric emitters', () => {
  const s = createState(5);
  const reflected = structuredClone(s);
  for (const e of reflected.emitters) e.x *= -1;
  for (let x = -3; x <= 3; x += 0.1) {
    assert.ok(Math.abs(amplitude(s, x, 0.8) - amplitude(reflected, -x, 0.8)) < 1e-12);
  }
  const m = createState(4);
  const before = amplitude(m, 1.18, 0.96);
  m.baffles = true;
  assert.ok(amplitude(m, 1.18, 0.96) > before + 0.5);
});

test('Drags stay on the bench and reject non-finite updates', () => {
  const s = createState();
  for (const sign of [-1, 1]) {
    move(s, 0, 120 * sign, -200 * sign);
    move(s, 0, NaN, 0);
    assert.equal(s.emitters[0].x, sign * LIMIT.x);
    assert.equal(s.emitters[0].z, -sign * LIMIT.z);
  }
});

test('Frequency and phase dials wrap independently', () => {
  const s = createState();
  for (const ratio of [1.5, 2, 3, 1]) {
    cycle(s, 0, 'ratio');
    assert.equal(s.emitters[0].ratio, ratio);
  }
  for (const phase of [90, 180, 0]) {
    cycle(s, 0, 'phase');
    assert.equal(s.emitters[0].phase, phase);
  }
  assert.deepEqual(s, createState());
});

test('48 by 48 samples move, remain finite and repeat after reset', () => {
  const field = createField();
  assert.equal(GRID, 48);
  for (const i of PRESETS.keys()) {
    const s = createState(i);
    field.rebuild(s);
    const snapshot = field.sample(1).slice();
    assert.equal(snapshot.length, 48 * 48);
    assert.ok(snapshot.every(v => Math.abs(v) <= 1));
    assert.notDeepEqual(field.sample(1.25), snapshot);
    solutions[i](s);
    field.rebuild(s);
    assert.notDeepEqual(field.sample(1), snapshot);
    field.rebuild(reset(s));
    assert.deepEqual(field.sample(1), snapshot);
  }
});
