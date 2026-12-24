import { computed, onMounted, ref } from 'vue';
import axios from 'axios';

/** Los de siempre: lo que se ofrece a quien no ha elegido favoritos. */
export const BASIC_EXERCISES = ['pullups', 'pushups', 'dips', 'muscleups', 'weighted_pullups', 'legs'];

/** Los ejercicios que se ofrecen primero: los favoritos de la persona o, si no tiene, los básicos. */
export function useFavoriteExercises() {
  const favorites = ref([]);
  const loadFavorites = async () => {
    try {
      favorites.value = (await axios.get('/api/exercises/favorites')).data.map(({ slug }) => slug);
    } catch (error) {
      console.error('Error fetching favorites:', error);
    }
  };
  onMounted(loadFavorites);
  const offered = computed(() => (favorites.value.length ? favorites.value : BASIC_EXERCISES));
  return { favorites, offered, loadFavorites };
}
