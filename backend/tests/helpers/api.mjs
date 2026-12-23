// Arranque común de los tests de API: aplica schema.sql, monta los routers que se pidan en
// un servidor efímero y da un `call` ya autenticado. SOLO contra una BD en localhost.
import http from 'node:http';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import express from 'express';
import jwt from 'jsonwebtoken';

export const HAS_DB = /@(localhost|127\.0\.0\.1)[:/]/.test(process.env.DATABASE_URL || '');
export const BACKEND = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const readSchema = () => readFileSync(join(BACKEND, 'schema.sql'), 'utf8');

/** @param {Record<string, string>} mounts p. ej. { '/reps': 'reps.js' } */
export async function startApi(mounts) {
  process.env.JWT_SECRET ||= 'test-secret';
  const { query, withTransaction, default: pool } = await import('../../db.js');
  await query(readSchema());

  const app = express();
  app.use(express.json());
  for (const [path, file] of Object.entries(mounts)) {
    app.use(path, (await import(`../../${file}`)).default);
  }
  const server = http.createServer(app);
  await new Promise(resolve => server.listen(0, resolve));
  const base = `http://127.0.0.1:${server.address().port}`;

  const created = [];
  const run = Date.now().toString(36);

  return {
    query,
    withTransaction,

    /** Crea un usuario (se borra solo al terminar) y devuelve su id. */
    async user(name, columns = {}) {
      const id = `t_${name}_${run}`;
      const row = { id, name, email: `${id}@test.local`, ...columns };
      const keys = Object.keys(row);
      await query(
        `INSERT INTO users (${keys.join(', ')}) VALUES (${keys.map((_, i) => `$${i + 1}`).join(', ')})`,
        Object.values(row));
      created.push(id);
      return id;
    },

    /** Petición a la API; `as` = id del usuario que la hace. */
    async call(method, path, { as, body } = {}) {
      const res = await fetch(base + path, {
        method,
        headers: {
          'Content-Type': 'application/json',
          ...(as ? { Authorization: `Bearer ${jwt.sign({ id: as, tv: 0 }, process.env.JWT_SECRET)}` } : {}),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      const text = await res.text();
      let json;
      try { json = JSON.parse(text); } catch { json = text; }
      return { status: res.status, json, text };
    },

    async close() {
      await query('DELETE FROM users WHERE id = ANY($1)', [created]);
      await new Promise(resolve => server.close(resolve));
      await pool.end();
    },
  };
}
