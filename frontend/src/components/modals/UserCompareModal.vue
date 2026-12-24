<template>
  <OsSheet :title="i18n.t('ucmp_title', { name })" @close="emit('close')">
    <EmptyState v-if="failed" :icon="CloudOff" :title="i18n.t('profile_load_failed')">
      <button type="button" class="os-command os-command--secondary" @click="load">{{ i18n.t('x_retry') }}</button>
    </EmptyState>
    <div v-else-if="!rival" class="h-80 animate-pulse rounded-lg bg-[var(--os-panel-raised)]" :aria-label="i18n.t('x_loading')"></div>
    <template v-else>
      <div class="grid grid-cols-[1fr_7rem_1fr] items-start gap-2 pb-3 pt-2 text-center">
        <div v-for="person in [me.user, rival.user]" :key="person.id" class="min-w-0 last:col-start-3">
          <AvatarFrame :src="person.avatar_url" :border-css="person.border_css" :avatar-css="person.avatar_css" :size="72" class="mx-auto" />
          <p class="mt-2 truncate font-medium text-foreground">{{ person === me.user ? i18n.t('ucmp_you') : person.name }}</p>
        </div>
      </div>
      <dl class="os-rows border-t border-[var(--os-line)]">
        <div v-for="row in rows" :key="row.label" class="grid grid-cols-[1fr_7rem_1fr] items-center gap-2 py-2.5 text-center">
          <dt class="col-start-2 row-start-1 text-sm text-muted">{{ row.label }}</dt>
          <dd class="os-num col-start-1 row-start-1" :class="row.me >= row.rival ? 'font-semibold text-foreground' : 'text-muted'">{{ i18n.n(row.me, 0) }}</dd>
          <dd class="os-num col-start-3 row-start-1" :class="row.rival >= row.me ? 'font-semibold text-foreground' : 'text-muted'">{{ i18n.n(row.rival, 0) }}</dd>
        </div>
      </dl>
    </template>
  </OsSheet>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue';
import axios from 'axios';
import { CloudOff } from 'lucide-vue-next';
import EmptyState from '@/components/os/EmptyState.vue';
import OsSheet from '@/components/os/OsSheet.vue';
import AvatarFrame from '@/components/ui/AvatarFrame.vue';
import { useAuthStore } from '@/stores/auth';
import { useI18nStore } from '@/stores/i18n';
import { attributesOf } from '@/utils/attributes';
import { statLabel } from '@/utils/items';

// Tu ficha junto a la de otra persona: nivel, repeticiones, racha y atributos.
const props = defineProps({
  // Una publicación del feed (`user_id`, `user_name`) o un perfil (`id`, `name`).
  target: { type: Object, required: true },
});
const emit = defineEmits(['close']);
const auth = useAuthStore();
const i18n = useI18nStore();
const me = ref(null);
const rival = ref(null);
const failed = ref(false);
const name = computed(() => props.target.user_name || props.target.name);

const rows = computed(() => {
  const [mine, theirs] = [me.value, rival.value];
  return [
    { label: i18n.t('lb_level'), me: mine.user.current_level, rival: theirs.user.current_level },
    { label: i18n.t('session_reps'), me: mine.stats.totalReps, rival: theirs.stats.totalReps },
    { label: i18n.t('profile_streak'), me: mine.stats.streak, rival: theirs.stats.streak },
    ...attributesOf(mine.user).map(({ key, level }, i) => ({ label: statLabel(key), me: level, rival: attributesOf(theirs.user)[i].level })),
  ];
});

const load = async () => {
  failed.value = false;
  try {
    const ids = [auth.user.id, props.target.user_id || props.target.id];
    const [mine, theirs] = await Promise.all(ids.map((id) => axios.get(`/api/profile/${id}`)));
    me.value = mine.data;
    rival.value = theirs.data;
  } catch (error) {
    console.error('[compare] load failed', error);
    failed.value = true;
  }
};
onMounted(load);
</script>
