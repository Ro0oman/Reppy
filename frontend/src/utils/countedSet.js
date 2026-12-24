// La serie contada en un contador público y todavía sin guardar. Al crear la cuenta o entrar, el
// registro se abre con ella puesta. Vale para hoy.
const KEY = 'reppy_counted_set';
const today = () => new Date().toDateString();

/** @returns {{ exercise: string, count: number } | null} */
export const countedSet = () => {
  if (import.meta.env.SSR) return null;
  try {
    const set = JSON.parse(localStorage.getItem(KEY));
    return set?.day === today() && set.count > 0 ? set : null;
  } catch {
    return null;
  }
};

export const rememberCount = (exercise, count) => {
  try {
    if (count > 0) localStorage.setItem(KEY, JSON.stringify({ exercise, count, day: today() }));
    else localStorage.removeItem(KEY);
  } catch { /* sin almacenamiento: solo se pierde el atajo */ }
};

/** Al registrar una serie de ese ejercicio, la contada ya no está pendiente. */
export const settleCount = (exercise) => {
  if (countedSet()?.exercise === exercise) rememberCount(exercise, 0);
};
