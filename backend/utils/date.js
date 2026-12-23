/**
 * Normaliza una fecha al formato local YYYY-MM-DD.
 * @param {Date|string} date 
 * @returns {string} Formato YYYY-MM-DD
 */
export const getLocalDateString = (date = new Date()) => {
  if (!date) date = new Date();
  // Una fecha de BD (columna DATE) ya llega como «YYYY-MM-DD». Pasarla por Date la lee
  // como medianoche UTC y, al oeste de Greenwich, devolvía el día anterior.
  if (typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date)) return date;
  const d = date instanceof Date ? date : new Date(date);
  
  if (isNaN(d.getTime())) return getLocalDateString(new Date());

  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};
