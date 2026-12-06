<template>
  <div class="mx-auto w-full max-w-5xl px-4 pb-24 pt-2">
    <header class="flex items-center justify-between gap-3">
      <h1 class="text-3xl font-bold text-foreground">{{ i18n.t('routines_title') }}</h1>
      <button type="button" class="os-command" @click="openEditor(null)"><Plus class="h-5 w-5" /> {{ i18n.t('routine_new') }}</button>
    </header>

    <div class="mt-5 grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
      <div class="min-w-0 space-y-2">
        <p v-if="loading" class="py-10 text-center text-sm text-muted">{{ i18n.t('x_loading') }}</p>

        <section v-for="group in groups" :key="group.id" class="border-b border-border pb-2">
          <button type="button" class="folder" :aria-expanded="!collapsed.has(group.id)" @click="toggle(group.id)">
            <ChevronDown class="h-4 w-4 transition-transform" :class="collapsed.has(group.id) ? '-rotate-90' : ''" />
            <span>{{ group.label }} ({{ group.plans.length }})</span>
          </button>
          <ul v-if="!collapsed.has(group.id)" class="mt-1 space-y-2">
            <li v-for="plan in group.plans" :key="plan.slug" class="routine" :class="{ 'routine--active': plan.slug === activeSlug }">
              <div class="flex items-start justify-between gap-2">
                <div class="min-w-0">
                  <h3 class="text-base font-semibold text-foreground">{{ i18n.t(plan.titleKey) }}</h3>
                  <p v-if="plan.slug === activeSlug" class="text-xs font-semibold text-emerald-500">{{ i18n.t('routine_active') }}<template v-if="trainingStore.isPlanPaused"> · {{ i18n.t('dash_plan_paused') }}</template></p>
                </div>
                <div class="relative">
                  <button type="button" class="icon" :aria-label="i18n.t('routine_options')" aria-haspopup="menu" :aria-expanded="menuFor === plan.slug" @click="menuFor = menuFor === plan.slug ? null : plan.slug">
                    <MoreHorizontal class="h-5 w-5" />
                  </button>
                  <div v-if="menuFor === plan.slug" class="menu" role="menu">
                    <button type="button" role="menuitem" @click="start(plan)">{{ i18n.t('routine_use') }}</button>
                    <template v-if="plan.isCustom">
                      <button type="button" role="menuitem" @click="openEditor(plan)">{{ i18n.t('routine_edit_short') }}</button>
                      <button type="button" role="menuitem" class="!text-red-400" @click="remove(plan)">{{ i18n.t('routine_delete') }}</button>
                    </template>
                  </div>
                </div>
              </div>
              <p class="mt-1 line-clamp-2 text-sm text-muted">{{ exercisesLine(plan) }}</p>
              <div class="mt-3 flex items-center gap-3 text-xs text-muted">
                <span class="inline-flex items-center gap-1"><CalendarDays class="h-3.5 w-3.5" />{{ plan.isCustom ? i18n.t('routine_session') : i18n.t('routine_missions', { n: plan.durationDays }) }}</span>
                <button type="button" class="ml-auto min-h-[40px] rounded-lg bg-primary-500 px-4 text-sm font-bold text-white disabled:opacity-50" :disabled="busy === plan.slug || plan.slug === activeSlug" @click="start(plan)">
                  {{ plan.slug === activeSlug ? i18n.t('routine_active') : i18n.t('routine_start') }}
                </button>
              </div>
            </li>
          </ul>
        </section>

        <p v-if="!loading && !groups.length" class="py-10 text-center text-sm text-muted">{{ i18n.t('routines_empty') }}</p>
      </div>

      <aside class="panel hidden divide-y divide-border lg:block">
        <button type="button" class="side-action" @click="openEditor(null)">
          <span class="grid h-10 w-10 place-items-center rounded-lg bg-foreground/[0.07]"><ClipboardPlus class="h-5 w-5" /></span>
          <span class="flex-1 text-left font-semibold">{{ i18n.t('routine_new') }}</span><ChevronRight class="h-4 w-4 text-muted" />
        </button>
        <router-link :to="{ name: 'dashboard', params: { lang: i18n.locale } }" class="side-action">
          <span class="grid h-10 w-10 place-items-center rounded-lg bg-foreground/[0.07]"><Dumbbell class="h-5 w-5" /></span>
          <span class="flex-1 text-left font-semibold">{{ i18n.t('routine_free_log') }}</span><ChevronRight class="h-4 w-4 text-muted" />
        </router-link>
      </aside>
    </div>

    <RoutineEditor v-if="editing" :plan="editing === true ? null : editing" @close="editing = false" @saved="load" />
  </div>
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { CalendarDays, ChevronDown, ChevronRight, ClipboardPlus, Dumbbell, MoreHorizontal, Plus } from 'lucide-vue-next';
import RoutineEditor from '@/components/routines/RoutineEditor.vue';
import { useExerciseUnits } from '@/composables/useExerciseUnits';
import { useI18nStore } from '@/stores/i18n';
import { useNotificationStore } from '@/stores/notification';
import { useTrainingStore } from '@/stores/training';

const i18n = useI18nStore();
const router = useRouter();
const trainingStore = useTrainingStore();
const notifications = useNotificationStore();
const { nameOf } = useExerciseUnits();

const loading = ref(true);
const busy = ref('');
const editing = ref(false); // false | true (nueva) | plan
const menuFor = ref(null);
const collapsed = ref(new Set());

const activeSlug = computed(() => trainingStore.activePlan?.slug || '');

// «Carpetas»: las propias primero y las guiadas por nivel.
const groups = computed(() => {
  const list = [];
  if (trainingStore.customPlans.length) list.push({ id: 'mine', label: i18n.t('routines_mine'), plans: trainingStore.customPlans });
  for (const level of ['beginner', 'intermediate', 'advanced']) {
    const plans = trainingStore.plans.filter(p => p.difficulty === level);
    if (plans.length) list.push({ id: level, label: i18n.t(`routines_level_${level}`), plans });
  }
  const other = trainingStore.plans.filter(p => !['beginner', 'intermediate', 'advanced'].includes(p.difficulty));
  if (other.length) list.push({ id: 'other', label: i18n.t('routines_other'), plans: other });
  return list;
});

const toggle = (id) => {
  const next = new Set(collapsed.value);
  next.has(id) ? next.delete(id) : next.add(id);
  collapsed.value = next;
};

const exercisesLine = (plan) => {
  const names = (plan.exercises || []).map(nameOf);
  return names.length ? names.join(', ') : (plan.descriptionKey ? i18n.t(plan.descriptionKey) : '');
};

const load = async () => {
  try {
    await Promise.all([trainingStore.fetchPlans(), trainingStore.fetchCustomPlans(), trainingStore.fetchMine()]);
  } catch (error) {
    notifications.notify(i18n.t('dash_update_failed'), 'error');
  } finally {
    loading.value = false;
  }
};

const openEditor = (plan) => { menuFor.value = null; editing.value = plan || true; };

const start = async (plan) => {
  menuFor.value = null;
  busy.value = plan.slug;
  try {
    await trainingStore.selectPlan({ planSlug: plan.slug });
    notifications.notify(i18n.t('routine_activated'), 'success');
    router.push({ name: 'dashboard', params: { lang: i18n.locale } });
  } catch (error) {
    notifications.notify(error.response?.data?.message || i18n.t('dash_update_failed'), 'error');
  } finally {
    busy.value = '';
  }
};

const remove = (plan) => {
  menuFor.value = null;
  notifications.confirm(i18n.t('routine_delete'), i18n.t('routine_delete_confirm', { name: plan.titleKey }), async () => {
    try {
      await trainingStore.deleteCustomPlan(plan.id);
    } catch (error) {
      notifications.notify(i18n.t('dash_update_failed'), 'error');
    }
  });
};

const closeMenu = () => { menuFor.value = null; };
onMounted(() => { load(); document.addEventListener('click', closeMenuOutside); });
onUnmounted(() => document.removeEventListener('click', closeMenuOutside));
function closeMenuOutside(event) { if (!event.target.closest('.menu') && !event.target.closest('[aria-haspopup="menu"]')) closeMenu(); }
</script>

<style scoped>
.panel { border-radius: var(--os-radius-card); background: hsl(var(--surface)); }
.folder { display: flex; min-height: 44px; width: 100%; align-items: center; gap: 0.5rem; font-size: 0.9375rem; font-weight: 600; color: hsl(var(--muted)); }
.folder:hover { color: hsl(var(--foreground)); }
.routine { border-radius: var(--os-radius-card); border: 1px solid transparent; background: hsl(var(--surface)); padding: 1rem; }
.routine--active { border-color: rgb(16 185 129 / 0.6); }
.icon { display: grid; height: 40px; width: 40px; flex: none; place-items: center; border-radius: var(--os-radius); color: hsl(var(--muted)); }
.icon:hover { background: hsla(var(--foreground) / 0.07); color: hsl(var(--foreground)); }
.menu { position: absolute; right: 0; top: 100%; z-index: 20; display: flex; width: 12rem; flex-direction: column; border-radius: var(--os-radius); border: 1px solid hsl(var(--border)); background: hsl(var(--surface)); padding: 0.25rem; box-shadow: 0 12px 30px rgba(0, 0, 0, 0.4); }
.menu button { min-height: 44px; border-radius: 6px; padding: 0 0.75rem; text-align: left; font-size: 0.875rem; font-weight: 600; color: hsl(var(--foreground)); }
.menu button:hover { background: hsla(var(--foreground) / 0.07); }
.side-action { display: flex; min-height: 64px; align-items: center; gap: 0.75rem; padding: 0 1rem; color: hsl(var(--foreground)); }
.side-action:hover { background: hsla(var(--foreground) / 0.04); }
</style>
