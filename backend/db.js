import pg from 'pg';
import './env.js';

const { Pool, types } = pg;

// Force DATE (oid 1082) to be returned as string to avoid UTC shift
types.setTypeParser(1082, (val) => val);

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  // SSL: for non-local hosts we connect over TLS but with `rejectUnauthorized:
  // false`, i.e. the transport IS encrypted but the server certificate's CA is
  // NOT validated (accepts self-signed / unknown-CA certs). This is a deliberate,
  // low-risk trade-off for the managed Postgres (Supabase) which already enforces
  // TLS: traffic is not in the clear, we just don't pin/verify the CA chain, so
  // the residual exposure is a MITM that can present a valid-looking cert — low
  // for a single trusted managed provider. Local dev (localhost/127.0.0.1) uses
  // plain TCP, no SSL. (auditoría 2026-07, deuda técnica: decisión B — dejar así.)
  ssl: process.env.DATABASE_URL && !process.env.DATABASE_URL.includes('localhost') && !process.env.DATABASE_URL.includes('127.0.0.1')
    ? { rejectUnauthorized: false }
    : false,
  // Con la base caída o todas las conexiones ocupadas, una petición esperaba para siempre.
  connectionTimeoutMillis: 10000,
});

// Avisa de una conexión en reposo que se corta (la base se reinicia, el proveedor la cierra…).
// Si nadie lo escucha, Node lo trata como un error sin capturar y tumba el servidor.
pool.on('error', (error) => console.error('[DB] Conexión en reposo perdida:', error.message));

// Safer logging that doesn't crash on malformed URLs
if (process.env.DATABASE_URL) {
  try {
    const dbUrl = new URL(process.env.DATABASE_URL);
    console.log('Database Pool initialized with host:', dbUrl.hostname);
  } catch (e) {
    console.log('Database Pool initialized (URL host could not be parsed)');
  }
} else {
  console.log('Database Pool initialized with no DATABASE_URL');
}

export const query = (text, params) => pool.query(text, params);

/**
 * Runs `fn` inside a real DB transaction on a single dedicated client.
 *
 * IMPORTANT: the bare `query()` helper checks out a *different* pooled
 * connection per call, so `query('BEGIN')` + `query('UPDATE')` do NOT share a
 * transaction. Any multi-statement atomic operation MUST use this helper and
 * issue every statement through the `client` it provides.
 *
 * @param {(client: import('pg').PoolClient) => Promise<T>} fn
 * @returns {Promise<T>}
 */
export const withTransaction = async (fn) => {
  const client = await pool.connect();
  // En uso ya no la vigila el pool: si la conexión se corta, el aviso llega aquí. La consulta en
  // curso falla por su cuenta; esto evita que además tumbe el servidor (ver pool.on('error')).
  let broken;
  const onError = (error) => { broken = error; };
  client.on('error', onError);
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK').catch((error) => { broken ??= error; });
    throw err;
  } finally {
    client.off('error', onError);
    client.release(broken); // rota no vuelve al pool: se descarta
  }
};

export default pool;
