import { ref } from 'vue';
import axios from 'axios';
import { useI18nStore } from '@/stores/i18n';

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
  const nameOf = (slug) => {
    const title = titles.value[slug];
    if (!title) return i18n.t(slug);
    return title.startsWith('ex_') ? i18n.t(title) : title;
  };
  return { units, isTimed, nameOf, reload };
}
