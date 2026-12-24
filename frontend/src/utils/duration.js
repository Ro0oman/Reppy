// Duraciones de entreno. En los ejercicios por tiempo `count` son segundos; en
// los de repeticiones la duración se estima con lo que se tarda en hacer una.
export const SECONDS_PER_REP = {
  pullups: 3, chinups: 3, assisted_pullups: 3, negative_pullups: 5, weighted_pullups: 4,
  muscleups: 5, inverted_rows: 2.5, scapular_pulls: 2, pushups: 2, incline_pushups: 2,
  scapular_pushups: 2, dips: 2.5, squats: 3, legs: 3,
};
export const DEFAULT_SECONDS_PER_REP = 3;

export const exerciseSeconds = (ex) => {
  const count = Math.max(0, Number(ex?.count) || 0);
  if (ex?.unit === 'seconds') return count;
  return count * (SECONDS_PER_REP[ex?.exercise_type || ex?.type] || DEFAULT_SECONDS_PER_REP);
};

export const workoutSeconds = (exercises) =>
  Math.round((exercises || []).reduce((sum, ex) => sum + exerciseSeconds(ex), 0));

// 3600 -> «1 h», 3610 -> «1 h 10 s», 122 -> «2 min 2 s»
export const formatDuration = (total) => {
  const seconds = Math.max(0, Math.round(Number(total) || 0));
  const parts = [
    [Math.floor(seconds / 3600), 'h'],
    [Math.floor((seconds % 3600) / 60), 'min'],
    [seconds % 60, 's'],
  ].filter(([value]) => value > 0);
  return parts.length ? parts.map(([value, unit]) => `${value} ${unit}`).join(' ') : '0 s';
};

// Lo que falta para algo, en milisegundos y sin segundos: «4 h 13 min», «2 d 5 h», «< 1 min»
export const formatHoursLeft = (ms) => {
  const minutes = Math.ceil(Math.max(0, Number(ms) || 0) / 60000);
  if (minutes < 1) return '< 1 min';
  if (minutes === 1440) return '24 h';
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  if (days > 0) return hours > 0 ? `${days} d ${hours} h` : `${days} d`;
  if (hours > 0) return minutes % 60 > 0 ? `${hours} h ${minutes % 60} min` : `${hours} h`;
  return `${minutes} min`;
};

// Reloj: 65 -> «1:05», 3725 -> «1:02:05»
export const formatClock = (total) => {
  const s = Math.max(0, Math.floor(Number(total) || 0));
  const h = Math.floor(s / 3600);
  const mm = String(Math.floor((s % 3600) / 60)).padStart(h ? 2 : 1, '0');
  const ss = String(s % 60).padStart(2, '0');
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
};
