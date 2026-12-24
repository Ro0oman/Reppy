<template>
  <div>
    <label class="relative block">
      <Search class="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
      <input v-model="query" type="search" autocomplete="off" autocapitalize="none" spellcheck="false" enterkeyhint="search"
        class="os-field people__field" :placeholder="i18n.t('people_search')" :aria-label="i18n.t('people_search')" />
    </label>

    <h3 v-if="shown.length || waiting" class="os-section mt-5">{{ i18n.t(typed ? 'people_results' : 'people_yours') }}</h3>
    <div v-if="waiting && !shown.length" class="mt-2 h-32 animate-pulse rounded-lg bg-[var(--os-panel-raised)]" :aria-label="i18n.t('x_loading')"></div>
    <ul v-else-if="shown.length" class="os-rows mt-1">
      <li v-for="person in shown" :key="person.id" class="flex items-center gap-3">
        <button type="button" class="flex min-h-[64px] min-w-0 flex-1 items-center gap-3 py-2 text-left" @click="emit('pick', person)">
          <AvatarFrame :src="person.avatar_url" :border-css="person.border_css" :avatar-css="person.avatar_css" :size="44" :prestige="person.prestige_level || 0" />
          <span class="min-w-0 flex-1">
            <span class="block truncate font-medium text-foreground">{{ person.name }}</span>
            <span class="block truncate text-sm text-muted">{{ i18n.t('lb_level_n', { n: person.current_level }) }} · {{ i18n.tn('people_reps', person.total_reps) }}</span>
          </span>
          <ChevronRight v-if="!$slots.default" class="h-4 w-4 shrink-0 text-muted" />
        </button>
        <slot :person="person" :friend="isFriend(person.id)" />
      </li>
    </ul>
    <EmptyState v-else-if="typed" :icon="SearchX" :title="i18n.t('people_none')" :text="i18n.t('people_none_text')" />
    <EmptyState v-else-if="auth.isAuthenticated && state === 'failed'" :icon="CloudOff" :title="i18n.t('people_failed')">
      <button type="button" class="os-command os-command--secondary" @click="load">{{ i18n.t('x_retry') }}</button>
    </EmptyState>
    <EmptyState v-else :icon="Users" :title="i18n.t(auth.isAuthenticated ? 'people_empty' : 'people_who')" :text="i18n.t('people_empty_text')" />
  </div>
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import axios from 'axios';
import { ChevronRight, CloudOff, Search, SearchX, Users } from 'lucide-vue-next';
import EmptyState from '@/components/os/EmptyState.vue';
import AvatarFrame from '@/components/ui/AvatarFrame.vue';
import { useFriends } from '@/composables/useFriends';
import { useAuthStore } from '@/stores/auth';
import { useI18nStore } from '@/stores/i18n';

// Elegir a una persona: tus amigos o, al escribir, cualquiera con el perfil público. En el
// hueco, si lo hay, va lo que se pueda hacer con cada una (`person`, `friend`).
const emit = defineEmits(['pick']);
const auth = useAuthStore();
const i18n = useI18nStore();
const { friends, state, load, isFriend } = useFriends();

const query = ref('');
const results = ref([]);
const searching = ref(false);
const typed = computed(() => query.value.trim());
const shown = computed(() => (typed.value ? results.value : friends.value));
const waiting = computed(() => (typed.value ? searching.value : auth.isAuthenticated && state.value === 'loading'));

// Se busca al dejar de escribir, y solo vale la respuesta a lo último que se escribió.
let timer = null;
watch(typed, (text) => {
  clearTimeout(timer);
  results.value = [];
  searching.value = Boolean(text);
  if (!text) return;
  timer = setTimeout(async () => {
    try {
      const { data } = await axios.get('/api/social/search', { params: { q: text } });
      if (text === typed.value) results.value = data;
    } catch (error) {
      console.error('[people] search failed', error);
    } finally {
      if (text === typed.value) searching.value = false;
    }
  }, 250);
});
onMounted(() => { if (auth.isAuthenticated) load(); });
onUnmounted(() => clearTimeout(timer));
</script>

<style scoped>
.people__field { padding-left: 40px; }
</style>
