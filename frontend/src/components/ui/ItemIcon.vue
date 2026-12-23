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

// Iconos que la base de datos nombra pero no están en public/game-icons (17 de los 105 objetos
// salían con la imagen rota). Mientras no se añada el suyo, el más parecido de los que hay.
const ALIASES = {
  cowl: 'hood',
  cuirass: 'breastplate',
  gaiter: 'greaves',
  greatsword: 'broadsword',
  kunai: 'spear-hook',
  'magic-armor': 'chest-armor',
  pegleg: 'leg',
  'plate-armor': 'metal-plate',
  'roman-helmet': 'spartan-helmet',
  shoes: 'running-shoe',
  'shoulder-pads': 'shoulder-armor',
  'sword-blade': 'gladius',
  tabard: 'robe',
  'tiger-claws': 'claws',
  tunic: 'leather-vest',
  vambrace: 'bracers',
  'visored-helmet': 'closed-barbute',
};

const src = computed(() => {
  if (['ticket', 'gi:ticket'].includes(props.name)) return '/assets/chests/ticket.svg';
  if (!props.name?.startsWith('gi:')) return null;
  const icon = props.name.slice(3);
  return `/game-icons/${ALIASES[icon] || icon}.svg`;
});

const failed = ref(false);
watch(src, () => { failed.value = false; });
</script>
