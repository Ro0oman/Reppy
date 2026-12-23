<template>
  <div class="os-page">
    <PageHead :title="i18n.t('nav_missions')" :subtitle="resetText" :back="{ name: 'dashboard', params: { lang: i18n.locale } }" />

    <div v-if="loading" class="space-y-3" role="status" :aria-label="i18n.t('profile_loading')">
      <div v-for="n in 3" :key="n" class="os-card h-28 animate-pulse"></div>
    </div>

    <EmptyState v-else-if="failed && !missions.length" :icon="CloudOff" :title="i18n.t('missions_load_error')">
      <button type="button" class="os-command os-command--secondary" @click="load">{{ i18n.t('x_retry') }}</button>
    </EmptyState>

    <template v-else>
      <section class="space-y-3">
        <h2 class="os-section">{{ i18n.t('missions_daily') }}</h2>
        <ul v-if="daily.length" class="space-y-3">
          <MissionCard v-for="m in daily" :id="`mission-${m.id}`" :key="m.id" :mission="m" :busy="claimingId !== null" :class="{ 'mission--focus': focusedId === m.id }" @claim="claim" />
        </ul>
        <div v-else class="os-card">
          <EmptyState :icon="Check" :title="i18n.t('missions_daily_done_title')" :text="i18n.t('missions_daily_done_subtitle')" />
        </div>
      </section>

      <section v-if="special.length" class="space-y-3">
        <h2 class="os-section">{{ i18n.t('missions_special') }}</h2>
        <ul class="space-y-3">
          <MissionCard v-for="m in special" :id="`mission-${m.id}`" :key="m.id" :mission="m" :busy="claimingId !== null" :class="{ 'mission--focus': focusedId === m.id }" @claim="claim" />
        </ul>
      </section>
    </template>
  </div>
</template>

<script setup>
import { computed, nextTick, onMounted, onUnmounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import { Check, CloudOff } from 'lucide-vue-next';
import EmptyState from '@/components/os/EmptyState.vue';
import PageHead from '@/components/os/PageHead.vue';
import MissionCard from '@/components/missions/MissionCard.vue';
import { useMissions } from '@/composables/useMissions';
import { useI18nStore } from '@/stores/i18n';
import { formatHoursLeft } from '@/utils/duration';

const i18n = useI18nStore();
const route = useRoute();
const { missions, nextReset, loading, failed, claimingId, load, claim } = useMissions();

const daily = computed(() => missions.value.filter((m) => m.is_daily));
const special = computed(() => missions.value.filter((m) => !m.is_daily));

// Cuánto falta para las misiones nuevas; al llegar la hora se vuelven a pedir.
const msLeft = ref(0);
let clock = null;
const updateClock = async () => {
  if (!nextReset.value) return;
  const wasPending = msLeft.value > 0;
  msLeft.value = Math.max(0, new Date(nextReset.value) - Date.now());
  if (wasPending && msLeft.value === 0) await load();
};
const resetText = computed(() => (msLeft.value > 0 ? i18n.t('missions_reset_in', { time: formatHoursLeft(msLeft.value) }) : ''));

// Un aviso puede traer aquí para ver una misión concreta (?missionId=).
const focusedId = ref(null);
const focusFromRoute = async () => {
  const target = missions.value.find((m) => String(m.id) === String(route.query.missionId));
  if (!target) return;
  focusedId.value = target.id;
  await nextTick();
  document.getElementById(`mission-${target.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
};

onMounted(async () => {
  await load();
  updateClock();
  clock = setInterval(updateClock, 15_000);
  focusFromRoute();
});
onUnmounted(() => clearInterval(clock));
</script>

<style scoped>
.mission--focus { outline: 2px solid var(--os-blue); outline-offset: 2px; }
</style>
