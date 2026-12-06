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
// El golpe recién dado, para animar al jefe.
export const lastHit = ref(null);

const today = () => new Date().toDateString();

export const getTodayHits = (userId) => {
  if (import.meta.env.SSR) return [];
  const data = read(userId);
  return data.day === today() ? data.hits || [] : [];
};

// Recientes primero.
export const getRecentExercises = (userId) => (import.meta.env.SSR ? [] : read(userId).recent || []);

export const forgetLastHit = (userId) => {
  try {
    const data = read(userId);
    data.hits = (data.hits || []).slice(0, -1);
    localStorage.setItem(key(userId), JSON.stringify(data));
  } catch { /* sin almacenamiento */ }
  lastLogVersion.value++;
};

export const rememberLog = (userId, entry, repId, damage = 0) => {
  try {
    const data = read(userId);
    data.last = entry;
    data.byExercise = { ...data.byExercise, [entry.exerciseType]: entry };
    data.recent = [entry.exerciseType, ...(data.recent || []).filter(slug => slug !== entry.exerciseType)].slice(0, 8);
    data.hits = [...(data.day === today() ? data.hits || [] : []), { exerciseType: entry.exerciseType, count: entry.count, damage }].slice(-60);
    data.day = today();
    localStorage.setItem(key(userId), JSON.stringify(data));
  } catch { /* sin almacenamiento: solo se pierde el atajo */ }
  undoable.value = repId ? { repId, added: entry.count, exerciseType: entry.exerciseType } : null;
  lastHit.value = damage > 0 ? { id: Date.now(), damage } : null;
  lastLogVersion.value++;
};
