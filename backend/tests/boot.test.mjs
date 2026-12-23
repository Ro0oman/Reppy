// El servidor de verdad (`node index.js`), arrancado en un proceso aparte: lo que pasa cuando algo
// va mal. SOLO contra una BD en localhost.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import net from 'node:net';
import { setTimeout as sleep } from 'node:timers/promises';
import jwt from 'jsonwebtoken';
import pg from 'pg';
import { BACKEND, HAS_DB, readSchema } from './helpers/api.mjs';

const opts = { skip: !HAS_DB, timeout: 30000 };
const APP = 'reppy_boot_test'; // para reconocer sus conexiones en pg_stat_activity
let db;
const servers = [];

const freePort = async () => {
  const probe = net.createServer().listen(0);
  await once(probe, 'listening');
  const { port } = probe.address();
  probe.close();
  return port;
};

async function start(env = {}) {
  const url = new URL(process.env.DATABASE_URL);
  url.searchParams.set('application_name', APP);
  const port = await freePort();
  const child = spawn(process.execPath, ['index.js'], {
    cwd: BACKEND,
    env: { PATH: process.env.PATH, DATABASE_URL: url.href, JWT_SECRET: 'test-secret', PORT: String(port), NODE_ENV: 'production', ...env },
  });
  const server = { child, base: `http://127.0.0.1:${port}`, log: '', exit: once(child, 'exit').then(([code, signal]) => signal ?? code) };
  for (const stream of [child.stdout, child.stderr]) stream.on('data', (chunk) => { server.log += chunk; });
  servers.push(server);
  return server;
}

async function ready(server) {
  while (server.child.exitCode === null) {
    const response = await fetch(`${server.base}/api/health`).catch(() => null);
    if (response) return server;
    await sleep(50);
  }
  throw new Error(`El servidor no arranca:\n${server.log}`);
}

before(async () => {
  if (!HAS_DB) return;
  db = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await db.connect();
  await db.query(readSchema());
});

after(async () => {
  for (const { child } of servers) child.kill('SIGKILL');
  await db?.end();
});

test('sin las variables imprescindibles no arranca y dice cuáles faltan', opts, async () => {
  const server = await start({ JWT_SECRET: '' });
  assert.equal(await Promise.race([server.exit, sleep(8000, 'sigue en marcha')]), 1);
  assert.match(server.log, /JWT_SECRET/);
});

test('las peticiones mal hechas reciben su 4xx en JSON, no un error interno', opts, async () => {
  const { base } = await ready(await start());
  const post = (path, body, headers = {}) => fetch(base + path, { method: 'POST', body, headers: { 'Content-Type': 'application/json', ...headers } });

  const cases = [
    [await post('/api/auth/login', '{"email":'), 400],
    [await post('/api/auth/login', JSON.stringify({ email: 'x'.repeat(6 * 1024 * 1024) })), 413],
    [await post('/api/auth/login'), 400], // sin cuerpo
    [await post('/api/auth/login', '{}', { Origin: 'https://otra-web.example' }), 403],
    [await fetch(`${base}/api/no-existe`), 404],
    [await fetch(`${base}/api/images/%E0%A4%A`), 400],
  ];
  for (const [response, status] of cases) {
    assert.equal(response.status, status, response.url);
    const { message } = await response.json();
    assert.ok(message, 'con un mensaje que se pueda enseñar');
  }
});

test('el secreto de /db/init solo se acepta en la cabecera', opts, async () => {
  const { base } = await ready(await start({ DB_INIT_SECRET: 'secreto' }));
  const status = async (path, headers) => (await fetch(base + path, { headers })).status;
  assert.equal(await status('/api/db/init?secret=secreto'), 404); // acabaría en los registros de acceso
  assert.equal(await status('/api/db/init', { 'x-init-secret': 'otro' }), 404);
  assert.equal(await status('/api/db/init', { 'x-init-secret': 'secreto' }), 200);
});

test('que se corten las conexiones con la base no tumba el servidor', opts, async () => {
  const server = await ready(await start());
  const cut = () => db.query(
    'SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = current_database() AND application_name = $1', [APP]);

  await cut(); // en reposo
  await sleep(300);
  assert.equal((await fetch(`${server.base}/api/health`)).status, 200);

  // A mitad de una transacción: espera a una fila que tiene bloqueada esta prueba.
  const id = `t_boot_${Date.now().toString(36)}`;
  await db.query('INSERT INTO users (id, name, email) VALUES ($1, $1, $1)', [id]);
  try {
    await db.query('BEGIN');
    await db.query('SELECT 1 FROM users WHERE id = $1 FOR UPDATE', [id]);
    const spin = fetch(`${server.base}/api/roulette/spin`, {
      method: 'POST', headers: { Authorization: `Bearer ${jwt.sign({ id, tv: 0 }, 'test-secret')}` },
    });
    await sleep(400);
    await cut();
    assert.equal((await spin).status, 500);
    await db.query('ROLLBACK');
    assert.equal((await fetch(`${server.base}/api/health`)).status, 200);
    assert.equal(server.child.exitCode, null);
  } finally {
    await db.query('DELETE FROM users WHERE id = $1', [id]);
  }
});

test('al apagarlo termina lo que tenía entre manos', opts, async () => {
  const server = await ready(await start());
  const id = `t_stop_${Date.now().toString(36)}`;
  await db.query('INSERT INTO users (id, name, email) VALUES ($1, $1, $1)', [id]);
  try {
    await db.query('BEGIN');
    await db.query('SELECT 1 FROM users WHERE id = $1 FOR UPDATE', [id]);
    const spin = fetch(`${server.base}/api/roulette/spin`, {
      method: 'POST', headers: { Authorization: `Bearer ${jwt.sign({ id, tv: 0 }, 'test-secret')}` },
    }).then((response) => response.status, (error) => error.message);
    await sleep(400);
    server.child.kill('SIGTERM');
    await sleep(400);
    await db.query('ROLLBACK'); // la fila queda libre: el giro puede acabar
    assert.equal(await spin, 200);
    assert.equal(await server.exit, 0);
  } finally {
    await db.query('DELETE FROM users WHERE id = $1', [id]);
  }
});

test('si el esquema se cruza con otra transacción, se vuelve a aplicar', opts, async () => {
  // Pasa al desplegar: la versión anterior sigue atendiendo mientras arranca la nueva.
  await db.query('BEGIN');
  await db.query('LOCK TABLE boss_fights IN ACCESS SHARE MODE');
  const server = await start();
  const isWaiting = "SELECT 1 FROM pg_locks WHERE relation = 'boss_fights'::regclass AND NOT granted";
  while ((await db.query(isWaiting)).rowCount === 0) await sleep(20);
  // Cada una espera a la otra: Postgres corta la que lleva más rato, que es la del arranque.
  await db.query('SELECT COUNT(*) FROM users');
  await db.query('COMMIT');
  await ready(server);
  assert.match(server.log, /schema\.sql aplicado/);
});

test('/health avisa si no hay base de datos', opts, async () => {
  const server = await ready(await start({ DATABASE_URL: 'postgres://nadie:nada@127.0.0.1:1/no' }));
  assert.equal((await fetch(`${server.base}/api/health`)).status, 503);
});
