// Identidad que se publica en los canales de presencia (presence-global).
//
// Un usuario con el perfil privado NO debe aparecer en la lista de conectados con
// su nombre ni su avatar: su perfil responde 404 a los demás, así que mostrarlo
// filtraba el nombre y dejaba un enlace roto. El frontend ya trata el nombre
// «Atleta Anónimo» (o un id `anon-…`) como anónimo y no enlaza a ningún perfil.

export const ANONYMOUS_NAME = 'Atleta Anónimo';

/**
 * @param {{name?: string, avatar_url?: string, current_level?: number, is_private?: boolean} | undefined} row
 *        fila de `users` (o undefined si no se pudo leer)
 * @returns {{name: string, avatar_url: string, level: number, prestige_level: number}}
 */
export function presenceIdentity(row) {
  if (!row) return { name: 'Atleta', avatar_url: '', level: 1, prestige_level: 0 };
  if (row.is_private === true) return { name: ANONYMOUS_NAME, avatar_url: '', level: 1, prestige_level: 0 };
  return {
    name: row.name || 'Atleta',
    avatar_url: row.avatar_url || '',
    level: row.current_level || 1,
    prestige_level: Number(row.prestige_level) || 0,
  };
}

/**
 * Id, nombre y avatar de un usuario tal y como puede verlos OTRO: los perfiles
 * privados salen como anónimos y sin su id real. Uno mismo siempre se ve con su nombre.
 *
 * @param {{id: string, name: string, avatar_url?: string, is_private?: boolean}} row
 * @param {string} [viewerId] quién mira (sin él, un desconocido)
 * @param {string|number} [key] sufijo estable para distinguir a varios anónimos
 */
export function publicIdentity(row, viewerId, key = 'x') {
  if (row.is_private === true && row.id !== viewerId) return anonymousIdentity(key);
  return { id: row.id, name: row.name, avatar_url: row.avatar_url || '' };
}

/** @param {string|number} [key] sufijo estable para distinguir a varios anónimos */
export function anonymousIdentity(key = 'x') {
  return { id: `anon-${key}`, name: ANONYMOUS_NAME, avatar_url: '' };
}
