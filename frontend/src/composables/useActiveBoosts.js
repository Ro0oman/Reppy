import { computed, ref, watch } from 'vue';
import { useIntervalFn } from '@vueuse/core';
import { useAuthStore } from '@/stores/auth';
import { activeBoosts } from '@/utils/activeBuffs';

/** Pociones haciendo efecto, con su cuenta atrás. El reloj solo corre mientras hay alguna. */
export function useActiveBoosts() {
  const auth = useAuthStore();
  const now = ref(Date.now());
  const tick = () => { now.value = Date.now(); };
  const { pause, resume } = useIntervalFn(tick, 1000, { immediate: false });

  const boosts = computed(() => activeBoosts(auth.user, now.value));
  // Como texto: quien solo quiere saber si algo ha empezado o acabado no se repinta cada segundo.
  const activeTypes = computed(() => boosts.value.map(({ type }) => type).join());

  // Con el reloj parado, el perfil puede traer una poción recién tomada.
  watch(() => auth.user, tick);
  watch(() => activeTypes.value !== '', (any) => (any ? resume() : pause()), { immediate: true });
  return { boosts, activeTypes };
}
