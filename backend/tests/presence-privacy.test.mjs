// Un usuario privado no se publica con nombre ni avatar en la presencia.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { presenceIdentity, ANONYMOUS_NAME } from '../utils/presence.js';

test('un usuario público se publica con su nombre, avatar y nivel', () => {
  assert.deepEqual(
    presenceIdentity({ name: 'Roman', avatar_url: 'https://x/y.png', current_level: 15, is_private: false }),
    { name: 'Roman', avatar_url: 'https://x/y.png', level: 15, prestige_level: 0 },
  );
});

test('un usuario privado sale como anónimo, sin avatar ni nivel real', () => {
  assert.deepEqual(
    presenceIdentity({ name: 'Dev UI', avatar_url: 'https://x/y.png', current_level: 40, is_private: true }),
    { name: ANONYMOUS_NAME, avatar_url: '', level: 1, prestige_level: 0 },
  );
});

test('sin fila (error de lectura) se usan valores por defecto genéricos', () => {
  assert.deepEqual(presenceIdentity(undefined), { name: 'Atleta', avatar_url: '', level: 1, prestige_level: 0 });
});

test('is_private null o ausente cuenta como público', () => {
  assert.equal(presenceIdentity({ name: 'Ana', is_private: null }).name, 'Ana');
  assert.equal(presenceIdentity({ name: 'Ana' }).name, 'Ana');
});

test('el nombre anónimo coincide con el que el frontend trata como anónimo', () => {
  assert.equal(ANONYMOUS_NAME, 'Atleta Anónimo');
});

test('el prestigio se publica solo de usuarios públicos', () => {
  assert.equal(presenceIdentity({ name: 'Axel', prestige_level: 3 }).prestige_level, 3);
  assert.equal(presenceIdentity({ name: 'Axel', prestige_level: 3, is_private: true }).prestige_level, 0);
  assert.equal(presenceIdentity({ name: 'Ana', prestige_level: '2' }).prestige_level, 2);
});
