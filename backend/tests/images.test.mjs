// Avatares y portadas: se guardan aparte y el usuario solo lleva su dirección.
// Solo corre contra una BD en localhost.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import { HAS_DB, readSchema, startApi } from './helpers/api.mjs';

const opts = { skip: !HAS_DB, timeout: 30000 };
let api;

before(async () => { if (HAS_DB) api = await startApi({ '/users': 'users.js', '/images': 'images.js' }); });
after(async () => { if (HAS_DB) await api.close(); });

const picture = async (background, format = 'png') => {
  const buffer = await sharp({ create: { width: 900, height: 600, channels: 3, background } })[format]().toBuffer();
  return `data:image/${format};base64,${buffer.toString('base64')}`;
};
const upload = async (as, color) => (await api.call('POST', '/users/avatar', {
  as, body: { is_custom: true, avatar_url: await picture(color) },
})).json.user.avatar_url;
/** `path` tal y como lo guarda el usuario (/api/images/…). */
const fetchImage = (path) => api.call('GET', path.replace('/api', ''));
const row = async (id) => (await api.query('SELECT avatar_url, banner_url FROM users WHERE id = $1', [id])).rows[0];

test('subir un avatar deja una dirección corta que sirve la imagen', opts, async () => {
  const id = await api.user('foto');
  const url = await upload(id, 'red');
  assert.match(url, /^\/api\/images\/[0-9a-f]{36}$/);
  assert.equal((await row(id)).avatar_url, url);
  assert.equal((await fetchImage(url)).status, 200);

  const { rows: [{ image, mime }] } = await api.query('SELECT image, mime FROM user_images WHERE user_id = $1', [id]);
  const { width, height, format } = await sharp(image).metadata();
  assert.deepEqual([width, height, format, mime], [256, 256, 'webp', 'image/webp']);
});

test('al cambiar de avatar la imagen anterior deja de existir', opts, async () => {
  const id = await api.user('cambio');
  const first = await upload(id, 'red');
  const second = await upload(id, 'blue');
  assert.notEqual(second, first);
  assert.deepEqual([(await fetchImage(first)).status, (await fetchImage(second)).status], [404, 200]);

  // Elegir uno de la galería también borra la foto.
  assert.equal((await api.call('POST', '/users/avatar', { as: id, body: { avatar_url: '/img/avatars/avatar_3.webp' } })).status, 200);
  assert.equal((await row(id)).avatar_url, '/img/avatars/avatar_3.webp');
  assert.equal((await fetchImage(second)).status, 404);
});

test('las imágenes guardadas dentro del usuario se mudan sin perderse, y repetirlo no hace nada', opts, async () => {
  const id = await api.user('antigua', { avatar_url: await picture('green', 'webp'), banner_url: await picture('blue', 'jpeg') });
  const odd = await api.user('ilegible', { avatar_url: 'data:image/webp;base64,%%%', banner_url: 'data:image/svg+xml;base64,PHN2Zz4=' });
  const before = await row(id);
  const untouched = await row(odd);

  await api.query(readSchema());
  const after = await row(id);
  const { rows } = await api.query(
    `SELECT kind, 'data:' || mime || ';base64,' || replace(encode(image, 'base64'), E'\\n', '') AS original
     FROM user_images WHERE user_id = $1 ORDER BY kind`, [id]);
  assert.deepEqual(rows.map(r => r.original), [before.avatar_url, before.banner_url], 'los mismos bytes');
  for (const url of [after.avatar_url, after.banner_url]) assert.equal((await fetchImage(url)).status, 200);
  assert.deepEqual(await row(odd), untouched, 'lo que no se puede leer se queda como estaba');

  await api.query(readSchema());
  assert.deepEqual(await row(id), after);
});

test('una dirección inventada es un 404', opts, async () => {
  assert.equal((await api.call('GET', '/images/abc')).status, 404);
  assert.equal((await api.call('GET', `/images/${encodeURIComponent("' OR 1=1 --")}`)).status, 404);
});
