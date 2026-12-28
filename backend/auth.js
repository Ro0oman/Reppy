import crypto from 'node:crypto';
import express from 'express';
import { OAuth2Client } from 'google-auth-library';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { query, withTransaction } from './db.js';
import { authenticate } from './middleware.js';
import { parseLocale, parseText, RequestError, sendError } from './utils/input.js';
import { ensureUsername } from './utils/username.js';
import { createNotification } from './utils/notifications.js';
import { generateReferralCode } from './utils/referralCode.js';
import { loginLimiter, signupLimiter, oauthLimiter, passwordLimiter } from './utils/rateLimiters.js';

const router = express.Router();
const client = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

const PASSWORD = { min: 8, max: 200 };
const isPassword = (value) => typeof value === 'string' && value.length >= PASSWORD.min && value.length <= PASSWORD.max;

/** Error con `code`: el cliente enseña el texto de ese código en el idioma de la persona. */
const authError = (status, code, message) => new RequestError(status, message, { code });

// El TTL sigue siendo de 30 días; la revocación la da `token_version` (claim `tv`),
// que el middleware compara contra `users.token_version` en cada petición: subirla
// invalida de golpe todos los tokens vivos de ese usuario.
//
// `token_version` se lee aquí y no se pide al llamante a propósito: los sitios
// que emiten token traen el `user` de SELECTs distintos, y que uno se dejara la
// columna produciría silenciosamente tokens con `tv: 0` — es decir, tokens que
// sobreviven a una revocación. Es una query extra sólo en el login.
//
// `is_admin` sigue en el payload por compatibilidad con lo que ya lo lee, pero YA NO
// es la fuente de verdad: el middleware lo sobrescribe con el valor de la BD.
const generateToken = async (userId, isAdmin) => {
  const res = await query('SELECT token_version FROM users WHERE id = $1', [userId]);
  const tv = Number(res.rows[0]?.token_version) || 0;
  return jwt.sign({ id: userId, is_admin: isAdmin, tv }, process.env.JWT_SECRET, { expiresIn: '30d' });
};

/**
 * Lo que recibe el cliente al entrar, sea por Google, por contraseña o recién registrado.
 * @param {unknown} currentLocale  idioma en que está viendo la app: se guarda para sus avisos
 */
const openSession = async (user, currentLocale) => {
  const locale = parseLocale(currentLocale) ?? user.locale;
  if (locale !== user.locale) await query('UPDATE users SET locale = $1 WHERE id = $2', [locale, user.id]);
  const token = await generateToken(user.id, user.is_admin);
  const { rows } = await query('SELECT post_slug FROM user_read_blogs WHERE user_id = $1', [user.id]);
  return {
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      avatar_url: user.avatar_url,
      total_reps: user.total_reps,
      is_private: user.is_private,
      has_seen_easter_modal: user.has_seen_easter_modal,
      is_admin: user.is_admin,
      cha_xp: user.cha_xp,
      theme: user.theme,
      locale,
      read_blogs: rows.map(r => r.post_slug)
    }
  };
};

/**
 * Cuenta con ese correo, sin mirar mayúsculas (el teclado del móvil pone la primera). Antes sí
 * se miraban, así que puede haber dos cuentas que solo cambien en eso: gana la escrita igual.
 */
const findByEmail = async (email) => (await query(
  'SELECT * FROM users WHERE LOWER(email) = LOWER($1) ORDER BY (email = $1) DESC, created_at LIMIT 1', [email])).rows[0];

/** Apunta quién invitó, da el bono de bienvenida y los hace amigos. Devuelve quién invitó, o null. */
const applyReferral = async (tx, newUserId, referralCode) => {
  if (typeof referralCode !== 'string' || !referralCode) return null;
  const { rows: [referrer] } = await tx.query(
    'SELECT id FROM users WHERE referral_code = $1 AND id != $2', [referralCode.trim().toUpperCase(), newUserId]);
  if (!referrer) return null;
  // +50 gems welcome bonus for the new user
  await tx.query('UPDATE users SET referred_by = $1, reppy_gems = reppy_gems + 50 WHERE id = $2', [referrer.id, newUserId]);
  await tx.query(
    "INSERT INTO gem_transactions (user_id, amount, source, description) VALUES ($1, 50, 'referral_welcome', 'Bono de bienvenida por referral')",
    [newUserId]
  );
  await tx.query('INSERT INTO friendships (user_id_1, user_id_2) VALUES ($1, $2)', [referrer.id, newUserId]);
  return referrer.id;
};

/** Crea la cuenta con su código de invitación y lo que le toque por venir invitada: todo o nada. */
const createAccount = async ({ id, name, email, passwordHash = null, referralCode }) => {
  const { user, referrerId } = await withTransaction(async (tx) => {
    const { rows: [created] } = await tx.query(
      `INSERT INTO users (id, name, email, password_hash, avatar_url, theme, referral_code, has_seen_rpg_release)
       VALUES ($1, $2, $3, $4, '/img/avatars/avatar_1.webp', 'dark', $5, true) RETURNING *`,
      [id, name, email, passwordHash, generateReferralCode()]);
    return { user: created, referrerId: await applyReferral(tx, id, referralCode) };
  });
  if (referrerId) await createNotification(referrerId, 'FRIEND_ADDED', { actorId: id, vars: { invited: true } });
  return user;
};

const UNIQUE_VIOLATION = '23505';

// Google Login
router.post('/google', oauthLimiter, async (req, res) => {
  if (!process.env.GOOGLE_CLIENT_ID) {
    console.error('CRITICAL: GOOGLE_CLIENT_ID is not configured in backend/.env');
    return res.status(500).json({ message: 'Server configuration error' });
  }

  try {
    const { token, referral_code: referralCode, locale } = req.body || {};
    const ticket = await client.verifyIdToken({ idToken: token, audience: process.env.GOOGLE_CLIENT_ID }).catch((error) => {
      console.warn('Google token rejected:', error.message);
      throw new RequestError(401, 'Invalid Google token');
    });
    const { sub, name, email } = ticket.getPayload();
    const findUser = async () => (await query('SELECT * FROM users WHERE id = $1', [sub])).rows[0];

    let user = await findUser();
    let isNewUser = false;
    if (!user) {
      // No se unen las dos cuentas: el correo del registro con contraseña no está comprobado, y
      // quien lo escribió primero se quedaría dentro de la cuenta de su dueño.
      const taken = await findByEmail(email);
      // Dos toques seguidos en el botón de Google: la otra petición la ha creado entre las dos consultas.
      if (taken?.id === sub) user = taken;
      else if (taken?.password_hash) throw authError(409, 'ERR_EMAIL_HAS_PASSWORD', 'Ese correo ya tiene una cuenta con contraseña');
      else if (taken) throw authError(409, 'ERR_USER_EXISTS', 'Email already exists');
    }
    if (!user) {
      try {
        user = await createAccount({
          id: sub, name: String(name || email.split('@')[0]).trim().slice(0, 50), email: email.toLowerCase(), referralCode,
        });
        isNewUser = true;
      } catch (error) {
        // O justo después de ellas.
        user = error.code === UNIQUE_VIOLATION ? await findUser() : null;
        if (!user) throw error;
      }
    }
    ensureUsername(user.id, user.name).catch(error => console.warn('No se pudo asignar username:', error.message));

    // `is_new_user` lo usa el cliente para medir el alta (evento `signup` de GA4) también con Google.
    res.json({ ...await openSession(user, locale), is_new_user: isNewUser });
  } catch (error) {
    sendError(res, error, 'Google login failed');
  }
});

// Manual Signup
router.post('/signup', signupLimiter, async (req, res) => {
  try {
    const { password, referral_code: referralCode, locale } = req.body || {};
    const name = parseText(req.body?.name, { max: 50 });
    const email = parseText(req.body?.email, { max: 254 })?.toLowerCase();
    if (!name) throw authError(400, 'ERR_INVALID_NAME', 'Invalid name');
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw authError(400, 'ERR_INVALID_EMAIL', 'Invalid email');
    if (!isPassword(password)) throw authError(400, 'ERR_WEAK_PASSWORD', 'Password must be at least 8 characters');

    const taken = await findByEmail(email);
    if (taken && !taken.password_hash) throw authError(400, 'ERR_GOOGLE_ONLY', 'This account uses Google Login');
    if (taken) throw authError(400, 'ERR_USER_EXISTS', 'Email already exists');

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await createAccount({ id: `user_${crypto.randomUUID()}`, name, email, passwordHash, referralCode })
      .catch((error) => {
        // El mismo formulario enviado dos veces a la vez.
        throw error.code === UNIQUE_VIOLATION ? authError(400, 'ERR_USER_EXISTS', 'Email already exists') : error;
      });
    ensureUsername(user.id, user.name).catch(error => console.warn('No se pudo asignar username:', error.message));
    res.json(await openSession(user, locale));
  } catch (error) {
    sendError(res, error, 'Signup failed');
  }
});

// Manual Login
router.post('/login', loginLimiter, async (req, res) => {
  try {
    const { password, locale } = req.body || {};
    const email = parseText(req.body?.email);
    if (!email || typeof password !== 'string') throw authError(400, 'ERR_WRONG_PASSWORD', 'Email and password are required');

    const user = await findByEmail(email);
    if (!user) throw authError(401, 'ERR_USER_NOT_FOUND', 'User not found');
    if (!user.password_hash) throw authError(401, 'ERR_GOOGLE_ONLY', 'This account uses Google Login');
    if (!await bcrypt.compare(password, user.password_hash)) throw authError(401, 'ERR_WRONG_PASSWORD', 'Incorrect password');

    res.json(await openSession(user, locale));
  } catch (error) {
    sendError(res, error, 'Login failed');
  }
});

// Cambiar la contraseña cierra la sesión en los demás dispositivos; este sigue con el token nuevo.
// Los fallos son 400 y no 401: con un 401 el cliente entiende que la sesión ha caducado.
router.post('/change-password', authenticate, passwordLimiter, async (req, res) => {
  try {
    const { current_password: current, new_password: next } = req.body || {};
    const { rows: [user] } = await query('SELECT id, is_admin, password_hash FROM users WHERE id = $1', [req.user.id]);
    if (!user.password_hash) throw authError(400, 'ERR_GOOGLE_ONLY', 'This account uses Google Login');
    if (typeof current !== 'string' || !await bcrypt.compare(current, user.password_hash)) {
      throw authError(400, 'ERR_WRONG_PASSWORD', 'Incorrect password');
    }
    if (!isPassword(next)) throw authError(400, 'ERR_WEAK_PASSWORD', 'Password must be at least 8 characters');
    if (next === current) throw authError(400, 'ERR_SAME_PASSWORD', 'The new password must be different');

    await query('UPDATE users SET password_hash = $1, token_version = COALESCE(token_version, 0) + 1 WHERE id = $2',
      [await bcrypt.hash(next, 10), user.id]);
    res.json({ token: await generateToken(user.id, user.is_admin) });
  } catch (error) {
    sendError(res, error, 'Password change failed');
  }
});

export default router;
