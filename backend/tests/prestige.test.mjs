// Prestigio: número romano y subconsulta SQL.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toRoman, prestigeSql } from '../utils/prestige.js';

test('toRoman convierte los niveles de prestigio habituales', () => {
  assert.equal(toRoman(1), 'I');
  assert.equal(toRoman(4), 'IV');
  assert.equal(toRoman(9), 'IX');
  assert.equal(toRoman(14), 'XIV');
  assert.equal(toRoman(40), 'XL');
  assert.equal(toRoman(1994), 'MCMXCIV');
});

test('toRoman: 0, negativos y no numéricos dan vacío; fuera de rango da arábigo', () => {
  assert.equal(toRoman(0), '');
  assert.equal(toRoman(-3), '');
  assert.equal(toRoman('abc'), '');
  assert.equal(toRoman(4000), '4000');
});

test('prestigeSql usa el alias indicado y devuelve la columna prestige_level', () => {
  const sql = prestigeSql('u1');
  assert.match(sql, /cr\.user_id = u1\.id/);
  assert.match(sql, /AS prestige_level$/);
  assert.match(prestigeSql(), /cr\.user_id = u\.id/);
});
