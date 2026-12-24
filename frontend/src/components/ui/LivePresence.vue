<template>
  <button v-if="!modalOnly && people.length > 1" type="button" class="flex min-h-[44px] items-center gap-2.5 text-sm text-muted transition-colors hover:text-foreground" @click="open = true">
    <span class="flex -space-x-2">
      <UserAvatar v-for="person in people.slice(0, 5)" :key="person.id" :src="person.avatar_url" :name="person.name" class="h-8 w-8 rounded-full border-2 border-[var(--os-ink)] !bg-[var(--os-panel-raised)] text-xs" />
    </span>
    <span class="h-2 w-2 rounded-full bg-[var(--os-success)]"></span>
    {{ i18n.tn('live_connected', people.length) }}
  </button>

  <OsSheet :open="open" :title="i18n.t('live_operatives')" :subtitle="i18n.tn('live_connected', people.length)" size="sm" @close="open = false">
    <ul class="os-rows">
      <li v-for="person in people" :key="person.id">
        <component :is="person.anonymous ? 'div' : 'router-link'" v-bind="person.anonymous ? {} : { to: { name: 'profile', params: { lang: i18n.locale, userId: person.id } } }"
          class="flex min-h-[60px] items-center gap-3 py-2" @click="person.anonymous || (open = false)">
          <UserAvatar :src="person.avatar_url" :name="person.name" class="h-11 w-11 shrink-0 rounded-full" />
          <span class="min-w-0 flex-1">
            <span class="flex items-center gap-1.5 font-medium text-foreground"><span class="truncate">{{ person.name }}</span><PrestigeBadge v-if="person.prestige_level > 0" :level="person.prestige_level" /><span v-if="isDeveloper(person.id)" class="os-chip os-chip--accent">DEV</span></span>
            <span class="block text-sm text-muted">{{ i18n.t('lb_level_n', { n: person.level || 1 }) }}</span>
          </span>
          <ChevronRight v-if="!person.anonymous" class="h-4 w-4 shrink-0 text-muted" />
        </component>
      </li>
    </ul>
  </OsSheet>
</template>

<script setup>
import { computed, ref } from 'vue';
import { ChevronRight } from 'lucide-vue-next';
import OsSheet from '@/components/os/OsSheet.vue';
import PrestigeBadge from '@/components/ui/PrestigeBadge.vue';
import UserAvatar from '@/components/ui/UserAvatar.vue';
import { useI18nStore } from '@/stores/i18n';
import { isAnonymous, useSocketStore } from '@/stores/socket';
import { isDeveloper } from '@/utils/developers';

// Quién está en Reppy ahora mismo. Con `modal-only` no pinta nada hasta que se llama a `open()`.
defineProps({ modalOnly: { type: Boolean, default: false } });
const socket = useSocketStore();
const i18n = useI18nStore();
const open = ref(false);
defineExpose({ open: () => { open.value = true; } });

// A los anónimos, si hay varios, se les numera: Atleta anónimo, Atleta anónimo 2…
const people = computed(() => {
  let count = 0;
  return socket.online.map((person) => {
    if (!isAnonymous(person.id)) return person;
    count += 1;
    return { ...person, anonymous: true, name: count > 1 ? `${i18n.t('x_anon_athlete')} ${count}` : i18n.t('x_anon_athlete') };
  });
});
</script>
