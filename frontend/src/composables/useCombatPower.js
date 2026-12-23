import { ref } from 'vue';
import axios from 'axios';

/** Lo que pegas por repetición y de dónde sale (`combatPower` de GET /api/reps/stats). */
export function useCombatPower() {
  const power = ref(null);
  const fetchPower = async () => {
    try {
      power.value = (await axios.get('/api/reps/stats')).data.combatPower || null;
    } catch {
      power.value = null;
    }
  };
  return { power, fetchPower };
}
