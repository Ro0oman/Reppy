// Lo último que registraste: sirve para repetirlo con un toque, para abrir el
// panel con ese ejercicio y cantidad, y para deshacer el registro recién hecho.
import { ref } from 'vue';

const key = (userId) => `reppy_last_log:${userId || 'guest'}`;

const read = (userId) => {
  try {
    return JSON.parse(localStorage.getItem(key(userId))) || { last: null, byExercise: {} };
  } catch {
    return { last: null, byExercise: {} };
  }
};

export const getLastLog = (userId) => (import.meta.env.SSR ? null : read(userId).last);

export const getLastLogFor = (userId, exerciseType) =>
  (import.meta.env.SSR ? null : read(userId).byExercise?.[exerciseType] || null);

// Registro hecho en esta visita que todavía se puede deshacer: { repId, added, exerciseType }.
export const undoable = ref(null);
export const lastLogVersion = ref(0);

export const rememberLog = (userId, entry, repId) => {
  try {
    const data = read(userId);
    data.last = entry;
    data.byExercise = { ...data.byExercise, [entry.exerciseType]: entry };
    localStorage.setItem(key(userId), JSON.stringify(data));
  } catch { /* sin almacenamiento: solo se pierde el atajo */ }
  undoable.value = repId ? { repId, added: entry.count, exerciseType: entry.exerciseType } : null;
  lastLogVersion.value++;
};
