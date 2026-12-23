import crypto from 'node:crypto';

// 32 caracteres, sin I, O, 0 ni 1: se confunden al leerlos.
const CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/** Código de invitación de 8 caracteres. */
export const generateReferralCode = () =>
  Array.from(crypto.randomBytes(8), byte => CHARS[byte % CHARS.length]).join('');
