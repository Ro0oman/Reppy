<template>
  <OsSheet :open="open" :title="i18n.t('boss_card_details')" :subtitle="boss.name" @close="emit('close')">
    <section>
      <h3 class="os-section">{{ i18n.t('boss_loot') }}</h3>
      <ul class="os-rows mt-1 text-sm text-foreground">
        <li class="flex items-center gap-3 py-2.5"><span class="os-tile"><ChestIcon :variant="chest" class-name="h-7 w-7" /></span>{{ i18n.t('boss_loot_chest', { chest: chestName(chest) }) }}</li>
        <li class="flex items-center gap-3 py-2.5"><span class="os-tile"><Coins class="h-5 w-5" /></span>{{ i18n.t('boss_loot_last', { min: i18n.n(1000, 0), max: i18n.n(2500, 0) }) }}</li>
      </ul>
    </section>

    <section class="mt-6">
      <h3 class="os-section">{{ i18n.t('boss_fighters') }}</h3>
      <div v-if="!fighters" class="mt-2 space-y-2"><div v-for="n in 4" :key="n" class="h-12 animate-pulse rounded-lg bg-[var(--os-panel-raised)]"></div></div>
      <p v-else-if="!fighters.length" class="mt-1 text-sm text-muted">{{ i18n.t('boss_fighters_none') }}</p>
      <ol v-else class="os-rows mt-1">
        <li v-for="fighter in shown" :key="fighter.id" class="flex min-h-[56px] items-center gap-3 py-2" :class="{ 'font-medium': fighter.mine }">
          <span class="w-6 shrink-0 text-center text-sm tabular-nums text-muted">{{ fighter.position }}</span>
          <UserAvatar :src="fighter.avatar_url || ''" :name="fighter.name" class="h-9 w-9 shrink-0 rounded-full text-sm" />
          <span class="min-w-0 flex-1">
            <span class="block truncate text-foreground">{{ fighter.mine ? i18n.t('life_you') : fighter.name }}</span>
            <span v-if="fighter.last" class="block text-sm font-normal text-muted">{{ i18n.t('boss_last_hit') }}</span>
          </span>
          <span class="shrink-0 text-right text-sm tabular-nums">
            <span class="block text-foreground">{{ i18n.n(fighter.damage_dealt, 0) }}</span>
            <span class="block font-normal text-muted">{{ i18n.pct((fighter.damage_dealt / boss.total_hp) * 100) }}</span>
          </span>
        </li>
      </ol>
      <button v-if="fighters && fighters.length > shown.length" type="button" class="os-command os-command--sm os-command--quiet mt-2" @click="all = true">{{ i18n.t('boss_fighters_all', { n: fighters.length }) }}</button>
    </section>

    <section v-if="next" class="mt-6">
      <h3 class="os-section">{{ i18n.t('boss_next_title') }}</h3>
      <div class="os-card mt-2 flex items-center gap-4 p-3">
        <span class="next"><img v-if="next.image_url" :src="next.image_url" alt="" loading="lazy" referrerpolicy="no-referrer" /></span>
        <span class="min-w-0"><span class="block font-medium text-foreground">{{ next.name }}</span><span class="block text-sm text-muted">{{ i18n.t('boss_next_hint') }}</span></span>
      </div>
    </section>
  </OsSheet>
</template>

<script setup>
import { computed, ref, watch } from 'vue';
import axios from 'axios';
import { Coins } from 'lucide-vue-next';
import OsSheet from '@/components/os/OsSheet.vue';
import ChestIcon from '@/components/ui/ChestIcon.vue';
import UserAvatar from '@/components/ui/UserAvatar.vue';
import { chestName } from '@/composables/useChests';
import { useAuthStore } from '@/stores/auth';
import { useI18nStore } from '@/stores/i18n';

// Lo que se gana con el jefe de la comunidad, quién le ha pegado y quién viene después.
const props = defineProps({
  open: { type: Boolean, default: false },
  boss: { type: Object, required: true },
  next: { type: Object, default: null },
});
const emit = defineEmits(['close']);
const i18n = useI18nStore();
const auth = useAuthStore();

const TOP = 10;
const history = ref(null);
const all = ref(false);
const chest = computed(() => (props.boss.is_legendary ? 'legendary' : props.boss.is_epic ? 'epic' : 'normal'));

const fighters = computed(() => history.value?.contributors
  .filter((person) => Number(person.damage_dealt) > 0)
  .map((person, i) => ({
    ...person,
    position: i + 1,
    mine: person.id === auth.user?.id,
    last: !!history.value.boss.last_hit_user_id && person.id === history.value.boss.last_hit_user_id,
  })));
// Los diez primeros y, si está más abajo, la persona que mira.
const shown = computed(() => fighters.value.filter(({ position, mine }) => all.value || position <= TOP || mine));

watch(() => props.open, async (open) => {
  if (!open) return;
  all.value = false;
  try {
    history.value = (await axios.get(`/api/boss/history/${props.boss.id}`)).data;
  } catch {
    history.value ??= { boss: {}, contributors: [] };
  }
});
</script>

<style scoped>
/* El siguiente jefe, en silueta hasta que le toque */
.next { display: grid; height: 72px; width: 72px; flex: none; overflow: hidden; border-radius: var(--os-radius); background: #26262b; }
.next img { height: 100%; width: 100%; object-fit: cover; object-position: 50% 15%; filter: brightness(0) opacity(0.75); }
</style>
