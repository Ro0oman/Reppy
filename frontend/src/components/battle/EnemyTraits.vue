<template>
  <ul v-if="traits.length" class="os-card os-rows px-4 text-sm">
    <li v-for="trait in traits" :key="trait.id" class="flex items-start gap-3 py-3">
      <component :is="trait.icon" class="mt-0.5 h-5 w-5 shrink-0" :class="trait.good ? 'text-[var(--os-success)]' : 'text-[var(--os-orange)]'" />
      <div class="min-w-0">
        <p class="font-medium text-foreground">{{ trait.title }}</p>
        <p v-for="line in trait.lines" :key="line" class="text-muted">{{ line }}</p>
      </div>
    </li>
  </ul>
</template>

<script setup>
import { computed } from 'vue';
import { Crosshair, ShieldHalf } from 'lucide-vue-next';
import { useExerciseUnits } from '@/composables/useExerciseUnits';
import { useFavoriteExercises, BASIC_EXERCISES } from '@/composables/useFavoriteExercises';
import { useAuthStore } from '@/stores/auth';
import { useI18nStore } from '@/stores/i18n';
import { statLabel } from '@/utils/items';
import { getRecentExercises } from '@/utils/lastLog';

// A qué es débil el enemigo de campaña y qué resiste, con los ejercicios de la persona que cuentan.
const props = defineProps({
  enemy: { type: Object, required: true },
  // Cuánto multiplica ya el nivel de la persona en el atributo al que es débil; sin él, no se cuenta.
  weaknessBonus: { type: Number, default: null },
});
const i18n = useI18nStore();
const auth = useAuthStore();
const { exerciseOf, nameOf } = useExerciseUnits();
const { offered } = useFavoriteExercises();

const matching = (stat) => i18n.list(
  [...new Set([...getRecentExercises(auth.user?.id), ...offered.value, ...BASIC_EXERCISES])]
    .filter((slug) => exerciseOf(slug)?.combat_stat === stat)
    .slice(0, 3)
    .map(nameOf),
);

const traits = computed(() => {
  const { weakness_stat: weak, resist_stat: resisted } = props.enemy;
  const list = [];
  if (weak) {
    const names = matching(weak);
    list.push({
      id: 'weak', icon: Crosshair, good: true, title: i18n.t('enemy_weak_to', { stat: statLabel(weak) }),
      lines: [
        names && i18n.t('enemy_weak_exercises', { names, n: i18n.n(1.4) }),
        props.weaknessBonus !== null && (props.weaknessBonus > 1
          ? i18n.t('enemy_weak_level', { stat: statLabel(weak), n: i18n.n(props.weaknessBonus, 2) })
          : i18n.t('enemy_weak_level_none', { stat: statLabel(weak) })),
      ].filter(Boolean),
    });
  }
  const resistedNames = resisted && matching(resisted);
  // Si ningún ejercicio va con ese atributo, la resistencia no se nota: no se cuenta.
  if (resistedNames) {
    list.push({ id: 'resist', icon: ShieldHalf, good: false, title: i18n.t('enemy_resists', { stat: statLabel(resisted) }), lines: [i18n.t('enemy_resist_exercises', { names: resistedNames, n: i18n.n(0.7) })] });
  }
  return list;
});
</script>
