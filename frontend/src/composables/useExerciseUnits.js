import { ref } from 'vue';
import axios from 'axios';

// Catálogo slug -> unidad ('reps' | 'seconds'), pedido una sola vez.
const units = ref({});
let request = null;

export function useExerciseUnits() {
  if (!request && !import.meta.env.SSR) {
    request = axios.get('/api/exercises')
      .then((res) => { units.value = Object.fromEntries(res.data.map(e => [e.slug, e.unit || 'reps'])); })
      .catch(() => { request = null; });
  }
  // Los ejercicios recién creados no están en la caché: `reload` la refresca.
  const reload = () => { request = null; return useExerciseUnits(); };
  const isTimed = (slug) => units.value[slug] === 'seconds';
  return { units, isTimed, reload };
}
