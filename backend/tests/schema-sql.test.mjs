// Toda consulta SQL del backend tiene que ser válida contra una BD creada SOLO con schema.sql.
// Caza columnas que viven en producción por una migración suelta y que en una BD nueva no
// existen. PREPARE analiza la consulta sin ejecutarla. Solo corre contra localhost.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { parse } from 'acorn';
import { prestigeSql } from '../utils/prestige.js';

const HAS_DB = /@(localhost|127\.0\.0\.1)[:/]/.test(process.env.DATABASE_URL || '');
const BACKEND = join(dirname(fileURLToPath(import.meta.url)), '..');
let query, pool;

before(async () => {
  if (!HAS_DB) return;
  ({ query, default: pool } = await import('../db.js'));
  await query(readFileSync(join(BACKEND, 'schema.sql'), 'utf8'));
});
after(async () => { if (HAS_DB) await pool.end(); });

// Consultas escritas en un fichero. Un `${…}` que no sabemos resolver se sustituye por un espacio.
function sqlLiterals(file) {
  const src = readFileSync(join(BACKEND, file), 'utf8');
  const found = [];
  const walk = (node) => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) return node.forEach(walk);
    if (node.type === 'Literal' && typeof node.value === 'string') found.push({ line: node.loc.start.line, sql: node.value });
    if (node.type === 'TemplateLiteral') {
      let sql = '';
      node.quasis.forEach((quasi, i) => {
        sql += quasi.value.cooked;
        const expr = node.expressions[i];
        if (!expr) return;
        const prestige = src.slice(expr.start, expr.end).match(/^prestigeSql\('(\w+)'\)$/);
        if (prestige) sql += prestigeSql(prestige[1]);
        else sql += ' ';
      });
      found.push({ line: node.loc.start.line, sql });
    }
    for (const key in node) if (key !== 'loc') walk(node[key]);
  };
  walk(parse(src, { ecmaVersion: 'latest', sourceType: 'module', locations: true }).body);
  return found.filter(({ sql }) => /^\s*(SELECT|INSERT|UPDATE|DELETE|WITH)\s/i.test(sql) && /\b(FROM|INTO|SET)\b/i.test(sql));
}

test('todas las consultas del backend existen en schema.sql', { skip: !HAS_DB }, async () => {
  const js = (dir) => readdirSync(join(BACKEND, dir)).filter(f => f.endsWith('.js')).map(f => join(dir, f));
  const client = await pool.connect();
  const failures = [];
  let checked = 0;
  try {
    for (const file of [...js('.'), ...js('utils')]) {
      for (const { line, sql } of sqlLiterals(file)) {
        checked++;
        await client.query('BEGIN');
        try {
          await client.query(`PREPARE q${checked} AS ${sql.trim().replace(/;\s*$/, '')}`);
        } catch (err) {
          // 42703 columna inexistente · 42P01 tabla inexistente. Lo demás son trozos de
          // consultas que se montan por partes: por separado no son SQL completo.
          if (['42703', '42P01'].includes(err.code)) failures.push(`${file}:${line} ${err.message}`);
        }
        await client.query('ROLLBACK');
      }
    }
  } finally {
    client.release();
  }
  assert.ok(checked > 400, `solo se han encontrado ${checked} consultas: ¿ha cambiado cómo se escriben?`);
  assert.deepEqual(failures, []);
});

test('ninguna clave foránea impide borrar una cuenta', { skip: !HAS_DB }, async () => {
  const { rows } = await query(`
    SELECT conrelid::regclass::text || '.' || conname AS fk FROM pg_constraint
    WHERE contype = 'f' AND confrelid = 'users'::regclass AND confdeltype IN ('a', 'r')`);
  assert.deepEqual(rows, []);
});

test('reiniciar el servidor no regala cofres', { skip: !HAS_DB }, async () => {
  const id = `test_boot_${Date.now()}`;
  await query(`INSERT INTO users (id, name, email, boss_chests) VALUES ($1, 'Boot', $2, 0)`, [id, `${id}@test.local`]);
  await query(readFileSync(join(BACKEND, 'schema.sql'), 'utf8'));
  const { rows } = await query('SELECT boss_chests FROM users WHERE id = $1', [id]);
  await query('DELETE FROM users WHERE id = $1', [id]);
  assert.equal(rows[0].boss_chests, 0);
});
