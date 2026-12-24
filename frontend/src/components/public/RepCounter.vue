<template>
  <section class="rounded-2xl border border-border bg-surface p-4 sm:p-6" :aria-label="i18n.t('counter_label')">
    <div class="flex min-h-[40px] items-center justify-between gap-3">
      <p class="text-lg font-semibold">{{ name }}</p>
      <button v-if="count" type="button" class="-mr-2 inline-flex h-10 items-center gap-2 px-2 text-sm text-muted transition-colors hover:text-foreground" @click="count = 0">
        <RotateCcw :size="16" />{{ i18n.t('counter_reset') }}
      </button>
    </div>

    <button type="button" class="tap" :aria-label="i18n.t('counter_add', { n: 1 })" @click="add(1)">
      <span class="tap__number">
        {{ count }}
        <span v-if="hit" :key="hit.id" class="tap__hit" aria-hidden="true">−{{ i18n.n(hit.damage, 0) }}</span>
      </span>
      <span class="px-4 text-sm text-muted">{{ i18n.t('counter_hint') }}</span>
    </button>
    <p class="sr-only" role="status">{{ i18n.tn('counter_total', count) }}</p>

    <div class="mt-3 grid grid-cols-3 gap-2">
      <button type="button" class="step" :disabled="!count" :aria-label="i18n.t('counter_remove')" @click="add(-1)">−1</button>
      <button v-for="n in [5, 10]" :key="n" type="button" class="step" :aria-label="i18n.t('counter_add', { n })" @click="add(n)">+{{ n }}</button>
    </div>

    <dl class="mt-5 grid grid-cols-2 divide-x divide-border border-t border-border pt-4">
      <div class="pr-4">
        <dt class="text-sm text-muted">{{ i18n.t('counter_damage') }}</dt>
        <dd class="text-2xl font-semibold tabular-nums">{{ i18n.n(damageOf(count), 0) }}</dd>
      </div>
      <div class="pl-4">
        <dt class="text-sm text-muted">{{ i18n.t('lp_sim_coins') }}</dt>
        <dd class="text-2xl font-semibold tabular-nums">+{{ i18n.n(count * exerciseInfo.coins, 0) }}</dd>
      </div>
    </dl>

    <StartButton v-if="!count" class="mt-5 w-full" />
    <router-link v-else :to="saveTo" class="lp-btn mt-5 inline-flex h-12 w-full items-center justify-center rounded-xl bg-primary-500 px-6 text-base font-semibold text-white" @click="trackEvent('counter_save', { exercise, count })">
      {{ i18n.tn('counter_save', count) }}
    </router-link>
    <p class="mt-3 text-center text-sm text-muted">{{ i18n.t(auth.isAuthenticated ? 'counter_note_in' : 'counter_note') }}</p>
  </section>
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import { useWakeLock } from '@vueuse/core';
import { RotateCcw } from 'lucide-vue-next';
import StartButton from '@/components/public/StartButton.vue';
import { SHOWCASE_EXERCISES } from '@/data/showcase';
import { useAuthStore } from '@/stores/auth';
import { useI18nStore } from '@/stores/i18n';
import { trackEvent } from '@/utils/analytics';
import { countedSet, rememberCount } from '@/utils/countedSet';
import { NEW_ACCOUNT_RATES, expectedDamage } from '@/utils/damageCalculator';

// Un contador que funciona sin cuenta. La serie se recuerda hoy en este dispositivo y, al entrar,
// el registro se abre con ella (utils/countedSet.js).
const props = defineProps({ exercise: { type: String, required: true } });

const auth = useAuthStore();
const i18n = useI18nStore();
const wakeLock = useWakeLock();

const exerciseInfo = computed(() => SHOWCASE_EXERCISES[props.exercise]);
const name = computed(() => i18n.t(exerciseInfo.value.name));
/** Lo que pegaría una cuenta recién creada. */
const damageOf = (reps) => expectedDamage(NEW_ACCOUNT_RATES, exerciseInfo.value, reps);

const count = ref(0);
const hit = ref(null); // el último golpe, para enseñarlo saliendo del número
const add = (n) => {
  if (n > 0) hit.value = { id: Date.now(), damage: damageOf(n) };
  count.value = Math.min(9999, Math.max(0, count.value + n));
  navigator.vibrate?.(8);
  // Con el móvil en el suelo no se puede apagar la pantalla a mitad de la serie.
  if (wakeLock.isSupported.value && !wakeLock.isActive.value) wakeLock.request('screen').catch(() => {});
};

onMounted(() => {
  const set = countedSet();
  if (set?.exercise === props.exercise) count.value = set.count;
  watch(count, (reps) => rememberCount(props.exercise, reps));
});
onUnmounted(() => { wakeLock.release().catch(() => {}); });

const saveTo = computed(() => ({
  name: auth.isAuthenticated ? 'dashboard' : 'login',
  params: { lang: i18n.locale },
  query: auth.isAuthenticated ? {} : { mode: 'signup' },
}));
</script>

<style scoped>
.tap {
  display: flex;
  width: 100%;
  min-height: 220px;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  margin-top: 8px;
  border: 1px solid hsl(var(--border));
  border-radius: 12px;
  background: hsl(var(--background));
  cursor: pointer;
  touch-action: manipulation;
  user-select: none;
  -webkit-tap-highlight-color: transparent;
  transition: border-color 160ms cubic-bezier(0.22, 1, 0.36, 1), background-color 160ms cubic-bezier(0.22, 1, 0.36, 1);
}
.tap:hover { border-color: hsl(var(--primary) / 0.5); }
.tap:active { border-color: hsl(var(--primary)); background: hsl(var(--primary) / 0.1); }
.tap:focus-visible, .step:focus-visible { outline: 2px solid hsl(var(--primary)); outline-offset: 2px; }
.tap__number { position: relative; font-size: 104px; font-weight: 600; line-height: 1; letter-spacing: -0.03em; font-variant-numeric: tabular-nums; }
.tap__hit { position: absolute; left: calc(100% + 12px); top: 8px; color: hsl(var(--primary)); font-size: 24px; letter-spacing: 0; white-space: nowrap; pointer-events: none; animation: hit 700ms cubic-bezier(0.22, 1, 0.36, 1) both; }
@keyframes hit { from { opacity: 0; transform: translateY(12px); } 25% { opacity: 1; } to { opacity: 0; transform: translateY(-28px); } }
@media (prefers-reduced-motion: reduce) { .tap__hit { display: none; } }

.step { height: 48px; border: 1px solid hsl(var(--border)); border-radius: 8px; font-size: 1rem; font-weight: 500; font-variant-numeric: tabular-nums; touch-action: manipulation; transition: background-color 160ms cubic-bezier(0.22, 1, 0.36, 1); }
.step:hover:not(:disabled) { background: hsl(var(--foreground) / 0.06); }
.step:disabled { opacity: 0.4; }
</style>
