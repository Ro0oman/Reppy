import { ref } from 'vue';
import axios from 'axios';
import { useAuthStore } from '@/stores/auth';
import { useI18nStore } from '@/stores/i18n';
import { exerciseName } from '@/utils/exerciseName';

// Catálogo de ejercicios por slug (las filas de GET /api/exercises), pedido una sola vez.
const catalog = ref({});
let request = null;

const plain = (text) => String(text).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export function useExerciseUnits() {
  const i18n = useI18nStore();
  const auth = useAuthStore();

  const load = () => {
    request ??= axios.get('/api/exercises')
      .then((res) => { catalog.value = Object.fromEntries(res.data.map((row) => [row.slug, row])); })
      .catch(() => { request = null; });
    return request;
  };
  // Hace falta sesión. Sin ella, los ejercicios de siempre se nombran igual por su slug.
  if (!import.meta.env.SSR && auth.token) load();
  // Los ejercicios recién creados no están en la caché: `reload` la refresca.
  const reload = () => { request = null; return load(); };

  const exerciseOf = (slug) => catalog.value[slug];
  const isTimed = (slug) => exerciseOf(slug)?.unit === 'seconds';
  const nameOf = (slug) => exerciseName(i18n.t, exerciseOf(slug)?.title_key, slug);
  /** Los que contienen ese texto, sin distinguir tildes ni mayúsculas. */
  const findExercises = (text) => Object.keys(catalog.value)
    .map((slug) => ({ slug, name: nameOf(slug) }))
    .filter(({ name }) => plain(name).includes(plain(text.trim())))
    .sort((a, b) => a.name.localeCompare(b.name));

  return { exerciseOf, isTimed, nameOf, findExercises, reload };
}
