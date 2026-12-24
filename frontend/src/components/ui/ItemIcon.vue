<template>
  <div :class="className" class="flex items-center justify-center overflow-hidden">
    <img v-if="src && !failed" :src="src" class="h-full w-full object-contain" alt="" decoding="async" @error="failed = true" />
    <component :is="FALLBACKS[type] || Sparkles" v-else class="h-full w-full" />
  </div>
</template>

<script setup>
import { computed, ref, watch } from 'vue';
import { CircleUserRound, FlaskConical, Footprints, HardHat, Image, LayoutGrid, Shield, Sparkles, Sword, Tag, UserRound } from 'lucide-vue-next';

// Dibujo de un objeto. `name` es su `svg_key`: «gi:<nombre>» para los iconos de
// game-icons (public/game-icons) o «ticket». Es decorativo: el nombre va siempre al lado.
const props = defineProps({
  name: { type: String, default: '' },
  type: { type: String, default: 'weapon' },
  className: { type: String, default: 'w-6 h-6' },
});

const FALLBACKS = {
  head: HardHat, weapon: Sword, armor: Shield, boots: Footprints, consumable: FlaskConical, bundle: LayoutGrid,
  title: Tag, border: CircleUserRound, avatar: UserRound, background: Image, post_background: Image,
};

const src = computed(() => {
  if (['ticket', 'gi:ticket'].includes(props.name)) return '/assets/chests/ticket.svg';
  return props.name?.startsWith('gi:') ? `/game-icons/${props.name.slice(3)}.svg` : null;
});

const failed = ref(false);
watch(src, () => { failed.value = false; });
</script>
