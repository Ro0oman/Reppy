// El tiempo puntúa 30 s = 1; para el daño lleva ×1,5 y tope de 1 h por registro.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getDamageCount, getEffectiveExerciseCount, getRewardExerciseCount } from '../utils/exerciseUnits.js';

test('las repeticiones no cambian', () => {
  assert.equal(getDamageCount(20, 'reps'), 20);
});

test('el tiempo pega ×1,5 y no suma daño por encima de 1 h', () => {
  assert.equal(getDamageCount(600, 'seconds'), 30);
  assert.equal(getDamageCount(3600, 'seconds'), 180);
  assert.equal(getDamageCount(36000, 'seconds'), 180);
});

test('las recompensas siguen sin multiplicador ni tope', () => {
  assert.equal(getEffectiveExerciseCount(7200, 'seconds'), 240);
  assert.equal(getRewardExerciseCount(7200, 'seconds'), 240);
});
