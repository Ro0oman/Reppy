import { ref } from 'vue';
import axios from 'axios';
import { useI18nStore } from '@/stores/i18n';
import { exerciseName } from '@/utils/exerciseName';

// Catálogo slug -> unidad ('reps' | 'seconds'), pedido una sola vez.
const units = ref({});
const titles = ref({});
let request = null;

export function useExerciseUnits() {
  if (!request && !import.meta.env.SSR) {
    request = axios.get('/api/exercises')
      .then((res) => {
        units.value = Object.fromEntries(res.data.map(e => [e.slug, e.unit || 'reps']));
        titles.value = Object.fromEntries(res.data.map(e => [e.slug, e.title_key]));
      })
      .catch(() => { request = null; });
  }
  // Los ejercicios recién creados no están en la caché: `reload` la refresca.
  const reload = () => { request = null; return useExerciseUnits(); };
  const isTimed = (slug) => units.value[slug] === 'seconds';
  const i18n = useI18nStore();
  const nameOf = (slug) => exerciseName(i18n.t, titles.value[slug], slug);
  return { units, isTimed, nameOf, reload };
}
