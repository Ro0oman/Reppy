<template>
  <div class="space-y-4">
    <div class="flex flex-wrap gap-2">
      <OsSelect v-model="board" :options="boards" :label="i18n.t('lb_metric')" />
      <template v-if="board === 'reps'">
        <OsSelect v-model="timeframe" :options="periods" :label="i18n.t('lb_period')" />
        <OsSelect v-model="exercise" :options="exercises" :label="i18n.t('battle_exercise')" />
      </template>
    </div>
    <div v-if="auth.isAuthenticated" class="os-tabs" role="group" :aria-label="i18n.t('lb_who')">
      <button v-for="who in ['global', 'friends']" :key="who" type="button" class="os-tabs__tab" :aria-pressed="scope === who" @click="scope = who">{{ i18n.t(`lb_${who}`) }}</button>
    </div>
    <p v-if="hidden" class="flex items-start gap-2 text-sm text-muted"><EyeOff class="mt-0.5 h-4 w-4 shrink-0" />{{ i18n.t('lb_private') }}</p>

    <EmptyState v-if="failed" :icon="CloudOff" :title="i18n.t('lb_failed')">
      <button type="button" class="os-command os-command--secondary" @click="load">{{ i18n.t('x_retry') }}</button>
    </EmptyState>
    <div v-else-if="loading && !people.length" class="h-96 animate-pulse rounded-xl bg-[var(--os-panel)]" :aria-label="i18n.t('x_loading')"></div>
    <EmptyState v-else-if="!people.length" :icon="Trophy" :title="i18n.t('lb_empty')" :text="i18n.t(scope === 'friends' ? 'lb_empty_friends' : 'lb_empty_text')" />
    <div v-else class="os-card overflow-hidden" :class="{ 'opacity-60': loading }" :aria-busy="loading">
      <!-- Los tres primeros -->
      <ol v-if="people.length > 2" class="grid grid-cols-3 items-end gap-1 px-2 pb-5 pt-6 sm:px-10">
        <li v-for="(person, i) in people.slice(0, 3)" :key="person.id" :class="['order-2', 'order-1', 'order-3'][i]">
          <button type="button" class="flex w-full min-w-0 flex-col items-center rounded-lg px-1 text-center" @click="emit('viewProfile', person.id)">
            <AvatarFrame :src="person.avatar_url" :border-css="person.border_css" :avatar-css="person.avatar_css" :size="i ? 56 : 80" :prestige="person.prestige_level || 0" />
            <span class="medal" :style="{ '--medal': MEDALS[person.position - 1] }">{{ person.position }}</span>
            <span class="mt-1.5 block w-full truncate font-medium text-foreground">{{ person.name }}</span>
            <span class="os-num block text-foreground" :class="i ? 'text-base font-semibold' : 'text-xl font-semibold'">{{ i18n.n(valueOf(person), 0) }}</span>
            <span class="block text-xs text-muted">{{ unitOf(person) }}</span>
          </button>
        </li>
      </ol>

      <ol class="os-rows" :class="{ 'border-t border-[var(--os-line)]': people.length > 3 }">
        <li v-for="(person, i) in people.slice(people.length > 2 ? 3 : 0)" :key="person.id">
          <p v-if="skipsTo(person, i)" class="border-b border-[var(--os-line)] py-1 text-center text-muted" aria-hidden="true">···</p>
          <button type="button" class="flex min-h-[64px] w-full items-center gap-3 px-4 py-2 text-left transition-colors hover:bg-[var(--os-panel-raised)]"
            :class="{ 'bg-[var(--os-panel-raised)]': person.id === auth.user?.id }" @click="emit('viewProfile', person.id)">
            <span class="os-num w-7 shrink-0 text-center text-muted">{{ person.position }}</span>
            <AvatarFrame :src="person.avatar_url" :border-css="person.border_css" :avatar-css="person.avatar_css" :size="44" :prestige="person.prestige_level || 0" />
            <span class="min-w-0 flex-1">
              <span class="flex items-center gap-1.5 font-medium text-foreground">
                <span class="truncate">{{ person.name }}</span>
                <span v-if="person.id === auth.user?.id" class="os-chip os-chip--accent">{{ i18n.t('lb_you') }}</span>
                <span v-if="isDeveloper(person.id)" class="os-chip">DEV</span>
                <PrestigeBadge v-if="person.prestige_level > 0" :level="person.prestige_level" />
              </span>
              <span class="block truncate text-sm text-muted">{{ detailOf(person) }}</span>
            </span>
            <span class="shrink-0 text-right">
              <span class="os-num block font-semibold text-foreground">{{ i18n.n(valueOf(person), 0) }}</span>
              <span class="block text-xs text-muted">{{ unitOf(person) }}</span>
            </span>
          </button>
        </li>
      </ol>
    </div>
  </div>
</template>

<script setup>
import { computed, onMounted, ref, watch } from 'vue';
import axios from 'axios';
import { CloudOff, EyeOff, Trophy } from 'lucide-vue-next';
import EmptyState from '@/components/os/EmptyState.vue';
import OsSelect from '@/components/os/OsSelect.vue';
import AvatarFrame from '@/components/ui/AvatarFrame.vue';
import PrestigeBadge from '@/components/ui/PrestigeBadge.vue';
import { useExerciseUnits } from '@/composables/useExerciseUnits';
import { BASIC_EXERCISES } from '@/composables/useFavoriteExercises';
import { useAuthStore } from '@/stores/auth';
import { useI18nStore } from '@/stores/i18n';
import { isDeveloper } from '@/utils/developers';

// Quién lleva más: repeticiones, nivel o monedas. Si no llegas a la tabla, tu fila va al final.
const emit = defineEmits(['viewProfile']);
const auth = useAuthStore();
const i18n = useI18nStore();
const { findExercises, nameOf } = useExerciseUnits();
const MEDALS = ['#d6a72c', '#9aa3ad', '#b0713f'];

const board = ref('reps'); // reps | milestones | wealth
const timeframe = ref('all');
const exercise = ref('all');
const scope = ref('global');
const people = ref([]);
const loading = ref(true);
const failed = ref(false);

const boards = computed(() => ['reps', 'milestones', 'wealth'].map((value) => ({ value, label: i18n.t(`lb_board_${value}`) })));
const periods = computed(() => ['today', 'week', 'month', 'year', 'all'].map((value) => ({ value, label: i18n.t(`tf_${value}`) })));
const exercises = computed(() => {
  const all = findExercises('');
  return [{ value: 'all', label: i18n.t('community_all') }, ...(all.length ? all : BASIC_EXERCISES.map((slug) => ({ slug, name: nameOf(slug) }))).map(({ slug, name }) => ({ value: slug, label: name }))];
});
const hidden = computed(() => scope.value === 'global' && auth.isAuthenticated && auth.user?.is_private);

const valueOf = (person) => Number({ reps: person.total_reps, milestones: person.current_level, wealth: person.reppy_coins }[board.value]) || 0;
const unitOf = (person) => i18n.t(valueOf(person) === 1 ? `lb_unit_${board.value}_one` : `lb_unit_${board.value}`);
const detailOf = (person) => [
  board.value === 'milestones' ? i18n.tn('lb_achievements', person.achievements_count) : i18n.t('lb_level_n', { n: person.current_level }),
  person.title_name,
].filter(Boolean).join(' · ');
// Entre el último de la tabla y tu fila faltan puestos.
const skipsTo = (person, i) => i > 0 && person.position > people.value[people.value.length - 2].position + 1 && person.id === people.value.at(-1).id;

// Al cambiar rápido de filtro solo vale la respuesta al último.
let asked = 0;
const load = async () => {
  asked += 1;
  const mine = asked;
  loading.value = true;
  failed.value = false;
  try {
    const { data } = board.value === 'reps'
      ? await axios.get(`/api/leaderboard/${scope.value}`, { params: { timeframe: timeframe.value, type: exercise.value } })
      : await axios.get(`/api/leaderboard/progress/${scope.value}`, { params: { metric: board.value } });
    if (mine === asked) people.value = data;
  } catch (error) {
    console.error('[leaderboard] load failed', error);
    if (mine === asked) failed.value = true;
  } finally {
    if (mine === asked) loading.value = false;
  }
};
// Las filas de otra medida no tienen el dato de esta: no se enseñan mientras llega.
watch(board, () => { people.value = []; });
watch([board, timeframe, exercise, scope], load);
onMounted(load);
</script>

<style scoped>
.medal { display: grid; place-items: center; min-width: 24px; height: 24px; margin-top: -12px; padding: 0 6px; z-index: 1; border: 2px solid var(--os-panel); border-radius: 9999px; background: var(--medal, var(--os-panel-raised)); color: #14120f; font: 600 0.8125rem / 1 var(--os-font-body); }
</style>
