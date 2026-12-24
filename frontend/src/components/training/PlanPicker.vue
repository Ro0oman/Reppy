<template>
  <OsSheet :title="i18n.t(choosing ? 'plan_picker_title' : 'onboarding_goal_title')" :subtitle="choosing ? replacing : ''" :dismissible="!saving" @close="emit('close', { reason: 'dismissed' })">
    <!-- La primera vez se pregunta antes si quiere una guía -->
    <div v-if="!choosing" class="space-y-2">
      <button type="button" class="os-card option" @click="choosing = true">
        <span class="os-tile"><Target class="h-5 w-5" /></span>
        <span class="min-w-0 flex-1"><span class="block font-semibold text-foreground">{{ i18n.t('onboarding_goal_guided') }}</span><span class="block text-sm text-muted">{{ i18n.t('onboarding_goal_guided_desc') }}</span></span>
        <ChevronRight class="h-5 w-5 shrink-0 text-muted" />
      </button>
      <button type="button" class="os-card option" :disabled="saving" @click="chooseFree">
        <span class="os-tile"><ListChecks class="h-5 w-5" /></span>
        <span class="min-w-0 flex-1"><span class="block font-semibold text-foreground">{{ i18n.t('onboarding_goal_free') }}</span><span class="block text-sm text-muted">{{ i18n.t('onboarding_goal_free_desc') }}</span></span>
        <ChevronRight class="h-5 w-5 shrink-0 text-muted" />
      </button>
    </div>

    <div v-else class="space-y-5">
      <fieldset class="min-w-0">
        <legend class="os-section">{{ i18n.t('plan_picker_question') }}</legend>
        <div class="mt-2 grid grid-cols-2 gap-2">
          <button v-for="level in levels" :key="level.id" type="button" class="os-filter justify-center" :aria-pressed="answer === level.id" @click="recommend(level)">{{ i18n.t(`plan_picker_${level.id}`) }}</button>
        </div>
      </fieldset>

      <div ref="list" class="space-y-2" role="radiogroup" :aria-label="i18n.t('plan_picker_title')">
        <PlanCard v-for="plan in training.plans" :key="plan.slug" :plan="plan" :selected="slug === plan.slug" @click="slug = plan.slug" />
      </div>
    </div>

    <template v-if="choosing" #footer>
      <button type="button" class="os-command w-full" :disabled="saving || !slug" @click="select">{{ i18n.t('plan_picker_start') }}</button>
    </template>
  </OsSheet>
</template>

<script setup>
// Elegir una rutina guiada. Una pregunta basta para proponer una.
import { computed, nextTick, ref } from 'vue';
import { ChevronRight, ListChecks, Target } from 'lucide-vue-next';
import OsSheet from '@/components/os/OsSheet.vue';
import PlanCard from '@/components/training/PlanCard.vue';
import { useI18nStore } from '@/stores/i18n';
import { useNotificationStore } from '@/stores/notification';
import { useTrainingStore } from '@/stores/training';

const props = defineProps({ firstTime: { type: Boolean, default: false } });
const emit = defineEmits(['close', 'selected']);

const i18n = useI18nStore();
const notifications = useNotificationStore();
const training = useTrainingStore();

const choosing = ref(!props.firstTime);
const saving = ref(false);

const levels = [
  { id: 'none', plan: 'first_pullup_21d' },
  { id: 'few', plan: 'five_pullups_21d' },
  { id: 'many', plan: 'ten_pullups_28d' },
  { id: 'nobar', plan: 'twenty_pushups_14d' },
];
const answer = ref('');
const slug = ref('');
const list = ref(null);
const recommend = async (level) => {
  answer.value = level.id;
  if (!training.plans.some((plan) => plan.slug === level.plan)) return;
  slug.value = level.plan;
  await nextTick();
  list.value.querySelector('[aria-checked="true"]')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
};

const replacing = computed(() => {
  const plan = training.planInProgress;
  return plan ? i18n.t('plan_replacing', { plan: i18n.t(plan.titleKey), day: plan.currentDay, days: plan.durationDays }) : '';
});

const run = async (action, okKey, errorKey, done) => {
  saving.value = true;
  try {
    await action();
    notifications.notify(i18n.t(okKey), 'success');
    done();
  } catch (error) {
    notifications.notify(i18n.t(errorKey), 'error');
  } finally {
    saving.value = false;
  }
};
const chooseFree = () => run(() => training.chooseFreeMode(), 'goal_free_on', 'goal_free_err', () => emit('close', { reason: 'free_mode' }));
const select = () => run(() => training.selectPlan({ planSlug: slug.value }), 'routine_activated', 'goal_select_err', () => {
  emit('selected');
  emit('close', { reason: 'selected_plan' });
});
</script>

<style scoped>
.option { display: flex; width: 100%; align-items: center; gap: 12px; padding: 14px; text-align: left; transition: background-color var(--os-dur-fast) var(--os-ease); }
.option:hover { background: var(--os-panel-raised); }
</style>
