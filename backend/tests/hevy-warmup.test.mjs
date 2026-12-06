// #268 / #293: el calentamiento no puntúa, ni como serie ni como ejercicio entero.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isWarmupExercise, isWarmupSet } from '../utils/hevyIngest.js';
import { getDamageCount, getRewardExerciseCount } from '../utils/exerciseUnits.js';

test('las series warmup se descartan', () => {
  assert.equal(isWarmupSet({ type: 'warmup' }), true);
  assert.equal(isWarmupSet({ type: 'normal' }), false);
});

test('un ejercicio llamado Calentamiento o Warm-up se descarta', () => {
  assert.equal(isWarmupExercise({ title: 'Calentamiento' }), true);
  assert.equal(isWarmupExercise({ title: 'Warm-up' }), true);
  assert.equal(isWarmupExercise({ title: 'Warm Up cardio' }), true);
  assert.equal(isWarmupExercise({ title: 'Dead Hang' }), false);
});

test('los 2 min 33 s del caso #293 ya no dominan: 153 s son 5 puntos, no 15', () => {
  assert.equal(getRewardExerciseCount(153, 'seconds'), 5);
  assert.ok(getDamageCount(153, 'seconds') < 10);
});
