<template>
  <div class="os-page os-page--wide">
    <PageHead :title="i18n.t('routines_title')">
      <button type="button" class="os-command os-command--sm" @click="openEditor(null)"><Plus class="h-4 w-4" />{{ i18n.t('routine_new') }}</button>
    </PageHead>

    <div v-if="loading" class="space-y-3" aria-hidden="true"><div v-for="n in 4" :key="n" class="h-32 animate-pulse rounded-xl bg-[var(--os-panel)]"></div></div>
    <EmptyState v-else-if="!groups.length" :icon="WifiOff" :title="i18n.t('routines_empty')">
      <button type="button" class="os-command os-command--secondary" @click="load">{{ i18n.t('pvp_retry') }}</button>
    </EmptyState>

    <!-- «Carpetas»: las propias primero y las guiadas por nivel -->
    <section v-for="group in groups" v-else :key="group.id">
      <button type="button" class="flex min-h-[44px] w-full items-center gap-2 text-left" :aria-expanded="!collapsed.has(group.id)" @click="toggle(group.id)">
        <h2 class="os-section">{{ group.label }}</h2>
        <span class="text-sm text-muted">{{ group.plans.length }}</span>
        <ChevronDown class="ml-auto h-5 w-5 text-muted transition-transform" :class="{ '-rotate-90': collapsed.has(group.id) }" />
      </button>
      <ul v-if="!collapsed.has(group.id)" class="mt-1 grid gap-3 md:grid-cols-2">
        <li v-for="plan in group.plans" :key="plan.slug" class="os-card flex flex-col p-4" :class="{ 'os-card--success': isActive(plan) }">
          <div class="flex items-start gap-2">
            <h3 class="min-w-0 flex-1 text-base font-semibold text-foreground">{{ i18n.t(plan.titleKey) }}</h3>
            <span v-if="isActive(plan)" class="os-chip os-chip--success">{{ i18n.t(training.isPlanPaused ? 'dash_plan_paused' : 'routine_active') }}</span>
            <button v-if="plan.isCustom" type="button" class="os-iconbtn -mr-2 -mt-2" :aria-label="i18n.t('routine_options')" @click="options = plan"><Ellipsis class="h-5 w-5" /></button>
          </div>
          <p class="mt-1 text-sm text-muted">{{ describe(plan) }}</p>
          <div class="mt-auto flex min-h-[40px] items-end justify-between gap-3 pt-3">
            <span class="inline-flex h-10 items-center gap-1.5 text-sm text-muted"><CalendarDays class="h-4 w-4" />{{ lengthOf(plan) }}</span>
            <router-link v-if="isActive(plan)" class="os-command os-command--sm os-command--secondary" :to="home">{{ i18n.t('routine_view_today') }}</router-link>
            <button v-else type="button" class="os-command os-command--sm" :disabled="!!busy" @click="start(plan)">{{ i18n.t('routine_start') }}</button>
          </div>
        </li>
      </ul>
    </section>

    <RoutineEditor v-if="editing" :plan="editing === true ? null : editing" @close="editing = false" @saved="load" />
    <OsSheet v-if="options" size="sm" :title="options.titleKey" @close="options = null">
      <div class="os-rows">
        <button type="button" class="flex min-h-[52px] w-full items-center gap-3 text-left text-foreground" @click="openEditor(options)"><Pencil class="h-5 w-5 text-muted" />{{ i18n.t('routine_edit_short') }}</button>
        <button type="button" class="flex min-h-[52px] w-full items-center gap-3 text-left text-[var(--os-danger)]" @click="remove(options)"><Trash2 class="h-5 w-5" />{{ i18n.t('routine_delete') }}</button>
      </div>
    </OsSheet>
  </div>
</template>

<script setup>
// Las rutinas propias y las guiadas. La que se empieza pasa a ser la de hoy en el panel.
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { CalendarDays, ChevronDown, Ellipsis, Pencil, Plus, Trash2, WifiOff } from 'lucide-vue-next';
import EmptyState from '@/components/os/EmptyState.vue';
import OsSheet from '@/components/os/OsSheet.vue';
import PageHead from '@/components/os/PageHead.vue';
import RoutineEditor from '@/components/routines/RoutineEditor.vue';
import { useExerciseUnits } from '@/composables/useExerciseUnits';
import { useI18nStore } from '@/stores/i18n';
import { useNotificationStore } from '@/stores/notification';
import { useTrainingStore } from '@/stores/training';

const LEVELS = ['beginner', 'intermediate', 'advanced'];

const i18n = useI18nStore();
const router = useRouter();
const training = useTrainingStore();
const notifications = useNotificationStore();
const { nameOf } = useExerciseUnits();

const loading = ref(true);
const busy = ref('');
const editing = ref(false); // false | true (nueva) | la rutina que se edita
const options = ref(null);
const collapsed = ref(new Set());
const home = computed(() => ({ name: 'dashboard', params: { lang: i18n.locale } }));

const groups = computed(() => [
  { id: 'mine', label: i18n.t('routines_mine'), plans: training.customPlans },
  ...LEVELS.map((level) => ({ id: level, label: i18n.t(`routines_level_${level}`), plans: training.plans.filter((plan) => plan.difficulty === level) })),
  { id: 'other', label: i18n.t('routines_other'), plans: training.plans.filter((plan) => !LEVELS.includes(plan.difficulty)) },
].filter((group) => group.plans.length));

const toggle = (id) => {
  if (!collapsed.value.delete(id)) collapsed.value.add(id);
};

const isActive = (plan) => plan.slug === training.activePlan?.slug;
const describe = (plan) => {
  if (!plan.isCustom && plan.descriptionKey) return i18n.t(plan.descriptionKey);
  return plan.description || i18n.list((plan.exercises || []).map(nameOf));
};
const lengthOf = (plan) => {
  if (plan.isCustom) return i18n.t('routine_session');
  if (isActive(plan)) return i18n.t('routine_day', { day: training.activePlan.currentDay, days: plan.durationDays });
  return i18n.tn('plan_days', plan.durationDays);
};

const load = async () => {
  try {
    await Promise.all([training.fetchPlans(), training.fetchCustomPlans(), training.fetchMine()]);
  } catch (error) {
    notifications.notify(i18n.t('routines_load_failed'), 'error');
  } finally {
    loading.value = false;
  }
};
onMounted(load);

const openEditor = (plan) => {
  options.value = null;
  editing.value = plan || true;
};

const activate = async (plan) => {
  busy.value = plan.slug;
  try {
    await training.selectPlan({ planSlug: plan.slug });
    notifications.notify(i18n.t('routine_activated'), 'success');
    router.push(home.value);
  } catch (error) {
    notifications.notify(i18n.t('goal_select_err'), 'error');
  } finally {
    busy.value = '';
  }
};
const start = (plan) => {
  const current = training.planInProgress;
  if (!current) return activate(plan);
  notifications.confirm(i18n.t('plan_replace_title'),
    i18n.t('plan_replacing', { plan: i18n.t(current.titleKey), day: current.currentDay, days: current.durationDays }),
    () => activate(plan), { label: i18n.t('plan_replace_action') });
};

const remove = (plan) => {
  options.value = null;
  notifications.confirm(i18n.t('routine_delete_title'), i18n.t('routine_delete_confirm', { name: plan.titleKey }), async () => {
    try {
      await training.deleteCustomPlan(plan.id);
    } catch (error) {
      notifications.notify(i18n.t('routine_delete_failed'), 'error');
    }
  }, { label: i18n.t('routine_delete'), danger: true });
};
</script>
