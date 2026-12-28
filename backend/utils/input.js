// Validación de lo que llega del cliente. Un valor raro debe acabar en un 400 con un
// mensaje claro, no en un error de Postgres (500) a mitad de una transacción.

/** Tope de las columnas INTEGER de Postgres. */
export const MAX_INT = 2147483647;

/** Encaja un número cualquiera en una columna INTEGER (lo que no sea un número vale 0). */
export const toInt = (value) => Math.min(MAX_INT, Math.max(0, Math.round(Number(value) || 0)));

/**
 * Número entre `min` y `max`, o null si no lo es. Acepta números y textos numéricos («12.5»).
 * @param {unknown} value
 * @param {{min?: number, max?: number}} [range]
 */
export const parseNumber = (value, { min = 0, max = Number.MAX_SAFE_INTEGER } = {}) => {
  const isNumeric = typeof value === 'number' || (typeof value === 'string' && value.trim() !== '');
  const number = isNumeric ? Number(value) : NaN;
  return Number.isFinite(number) && number >= min && number <= max ? number : null;
};

/** Como `parseNumber`, pero solo enteros que quepan en una columna INTEGER. */
export const parseInteger = (value, { min = 0, max = MAX_INT } = {}) => {
  const number = parseNumber(value, { min, max });
  return Number.isInteger(number) ? number : null;
};

/** Id numérico de una ruta (`/reps/:id`), o null si no es válido. */
export const parseId = (value) => parseInteger(value, { min: 1 });

/** Texto recortado de entre `min` y `max` caracteres, o null si no lo es. */
export const parseText = (value, { min = 1, max = 255 } = {}) => {
  if (typeof value !== 'string') return null;
  const text = value.trim();
  return text.length >= min && text.length <= max ? text : null;
};

/** Día «YYYY-MM-DD» que existe en el calendario (vale una fecha ISO con hora), o null. */
export const parseDay = (value) => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}(T|$)/.test(value)) return null;
  const day = value.slice(0, 10);
  const date = new Date(`${day}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(day) ? day : null;
};

/** Idioma de la app («es» o «en»), o null si es cualquier otra cosa. */
export const parseLocale = (value) => (['es', 'en'].includes(value) ? value : null);

/** Error que la ruta puede enseñar tal cual al usuario, con su código HTTP. */
export class RequestError extends Error {
  constructor(status, message, extra = {}) {
    super(message);
    this.status = status;
    this.extra = extra;
  }
}

/**
 * Respuesta de error de una ruta: los `RequestError` salen con su mensaje; cualquier otro
 * fallo se escribe en el log y al cliente solo le llega `fallback`, sin detalles internos.
 */
export const sendError = (res, error, fallback) => {
  if (error instanceof RequestError) {
    return res.status(error.status).json({ message: error.message, ...error.extra });
  }
  console.error(`${fallback}:`, error);
  return res.status(500).json({ message: fallback });
};
