import { ref, watch } from 'vue';
import { useAuthStore } from '@/stores/auth';
import { useEnergyStore } from '@/stores/energy';
import { getLastLog } from '@/utils/lastLog';

const DEFAULT = 'pullups';

/** El ejercicio que se va a registrar, en el panel y en las batallas. Empieza por el último que se usó. */
export function useExerciseChoice() {
  const energy = useEnergyStore();
  const remembered = getLastLog(useAuthStore().user?.id)?.exerciseType;
  const exercise = ref(remembered || DEFAULT);

  // Sin historial en este dispositivo manda el primer favorito.
  const pickFavorite = (slugs) => {
    if (!remembered && slugs.length && exercise.value === DEFAULT && !slugs.includes(DEFAULT)) exercise.value = slugs[0];
  };

  // Con «energía baja» se propone uno más suave, si no se había elegido otro; al subirla se deshace.
  let fromEnergy = false;
  watch(() => energy.profile.exercise, (suggested) => {
    if (suggested && exercise.value === DEFAULT) {
      exercise.value = suggested;
      fromEnergy = true;
    } else if (!suggested && fromEnergy) {
      exercise.value = DEFAULT;
      fromEnergy = false;
    }
  }, { immediate: true });
  watch(exercise, (slug) => { if (slug !== energy.profile.exercise) fromEnergy = false; });

  return { exercise, pickFavorite };
}
