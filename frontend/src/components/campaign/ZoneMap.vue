<template>
  <div class="os-arena map" :style="{ '--tint': scenery.tint }">
    <img v-for="(thing, i) in things" :key="i" :src="`/game-icons/${thing.icon}.svg`" alt="" class="map__thing" loading="lazy"
      :width="thing.size" :height="thing.size" :style="{ left: `${thing.x}%`, top: `${thing.y}%`, opacity: thing.opacity }" />
    <svg class="map__paths" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <path v-for="path in paths" :key="path.id" :d="path.d" :class="{ walked: path.walked }" />
    </svg>
    <button v-for="node in nodes" :key="node.id" type="button" class="stop" :class="[`stop--${node.status}`, { 'stop--boss': node.type === 'boss' }]"
      :style="{ left: `${at[node.slug].x}%`, top: `${at[node.slug].y}%`, '--life': `${lifeOf(node)}%` }"
      :aria-label="`${nodeName(node)} · ${i18n.t(`campaign_status_${node.status}`)}`" @click="emit('select', node)">
      <span class="stop__face">
        <img v-if="artOf(node).image" :src="artOf(node).image" alt="" class="stop__portrait" :style="{ objectPosition: artOf(node).focus }" loading="lazy" />
        <img v-else :src="artOf(node).icon" alt="" width="30" height="30" />
      </span>
      <i v-if="node.status === 'cleared'" class="stop__done"><Check :size="12" :stroke-width="3.5" /></i>
    </button>
  </div>
</template>

<script setup>
import { computed } from 'vue';
import { Check } from 'lucide-vue-next';
import { useI18nStore } from '@/stores/i18n';
import { nodeArt } from '@/utils/enemyArt';

// El dibujo de una zona de la campaña: su paisaje, el camino y una parada por enemigo.
const props = defineProps({
  zone: { type: Object, required: true },
  nodes: { type: Array, required: true },
  edges: { type: Array, required: true }, // [{ from_slug, to_slug, kind }]
  nodeName: { type: Function, required: true },
});
const emit = defineEmits(['select']);
const i18n = useI18nStore();
const artOf = nodeArt;

// Medidas con las que se reparte todo; en pantalla el ancho se estira.
const WIDTH = 360, HEIGHT = 240, MARGIN_X = 42, MARGIN_Y = 52;

const SCENERY = {
  forest: { tint: '#2f6b45', icons: ['pine-tree', 'pine-tree', 'pine-tree', 'birch-trees', 'birch-trees', 'high-grass'] },
  crypt: { tint: '#4b5a8a', icons: ['tombstone', 'tombstone', 'hasty-grave', 'hasty-grave', 'stone-pile', 'crossed-bones', 'dungeon-gate'] },
  swamp: { tint: '#5d6b2c', icons: ['reed', 'reed', 'high-grass', 'willow-tree', 'lily-pads', 'dead-wood'] },
  citadel: { tint: '#9a7a35', icons: ['stone-tower', 'white-tower', 'tower-flag', 'knight-banner', 'stone-pile'] },
  abyss: { tint: '#8a2f2a', icons: ['small-fire', 'small-fire', 'rock', 'stone-stack', 'dead-wood', 'volcano'] },
};
const scenery = computed(() => SCENERY[props.zone.theme] || SCENERY.forest);

/** Reparte los valores entre dos extremos: las zonas usan solo una parte de su cuadro. */
const spread = (values, from, to) => {
  const min = Math.min(...values), max = Math.max(...values);
  return values.map((v) => (max === min ? (from + to) / 2 : from + ((v - min) / (max - min)) * (to - from)));
};
const at = computed(() => {
  const xs = spread(props.nodes.map((n) => Number(n.map_x)), MARGIN_X, WIDTH - MARGIN_X);
  const ys = spread(props.nodes.map((n) => Number(n.map_y)), MARGIN_Y, HEIGHT - MARGIN_Y);
  return Object.fromEntries(props.nodes.map((n, i) => [n.slug, { x: (xs[i] / WIDTH) * 100, y: (ys[i] / HEIGHT) * 100 }]));
});

const cleared = computed(() => new Set(props.nodes.filter((n) => n.status === 'cleared').map((n) => n.slug)));
const links = computed(() => props.edges.filter((e) => at.value[e.from_slug] && at.value[e.to_slug])
  .map((e) => ({ ...e, a: at.value[e.from_slug], b: at.value[e.to_slug] })));
const paths = computed(() => links.value.map(({ from_slug: from, to_slug: to, a, b }) => {
  const middle = (a.x + b.x) / 2;
  return { id: `${from}-${to}`, walked: cleared.value.has(from) && cleared.value.has(to), d: `M${a.x} ${a.y} C${middle} ${a.y} ${middle} ${b.y} ${b.x} ${b.y}` };
}));

const lifeOf = ({ status, progress }) => (status === 'engaged' && progress?.total_hp ? (progress.current_hp / progress.total_hp) * 100 : 0);

// Números «al azar» que salen siempre iguales para la misma zona: su paisaje no cambia.
const dice = (seed) => {
  let h = [...seed].reduce((hash, char) => Math.imul(hash ^ char.charCodeAt(0), 16777619), 2166136261);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };
};
const things = computed(() => {
  const roll = dice(props.zone.slug);
  const { icons } = scenery.value;
  const toPixels = ({ x, y }) => ({ x: (x / 100) * WIDTH, y: (y / 100) * HEIGHT });
  // Lo que no se puede tapar: las paradas y unos cuantos puntos de cada camino.
  const busy = Object.values(at.value).map((point) => ({ ...toPixels(point), r: 40 }));
  for (const { a, b } of links.value) {
    for (const t of [0.15, 0.3, 0.4, 0.5, 0.6, 0.7, 0.85]) {
      const ease = t * t * (3 - 2 * t);
      busy.push({ ...toPixels({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * ease }), r: 22 });
    }
  }
  const out = [];
  for (let row = 0; row < 6; row++) {
    for (let col = 0; col < 9; col++) {
      const x = ((col + 0.15 + roll() * 0.7) / 9) * WIDTH, y = ((row + 0.15 + roll() * 0.7) / 6) * HEIGHT;
      const size = 24 + Math.round(roll() * 16), icon = icons[Math.floor(roll() * icons.length)], opacity = 0.09 + roll() * 0.1;
      if (busy.some((spot) => Math.hypot(spot.x - x, spot.y - y) < spot.r)) continue;
      out.push({ x: (x / WIDTH) * 100, y: (y / HEIGHT) * 100, size, icon, opacity });
    }
  }
  return out.sort((a, b) => a.y - b.y);
});
</script>

<style scoped>
.map { position: relative; height: 240px; overflow: hidden; background: color-mix(in srgb, var(--tint) 30%, #0e0e10); }
.map__thing { position: absolute; max-width: none; transform: translate(-50%, -50%); pointer-events: none; }
.map__paths { position: absolute; inset: 0; width: 100%; height: 100%; }
.map__paths path { fill: none; stroke: rgba(255, 255, 255, 0.42); stroke-width: 3; stroke-linecap: round; stroke-dasharray: 0.1 9; vector-effect: non-scaling-stroke; }
.map__paths .walked { stroke: rgba(255, 255, 255, 0.85); stroke-dasharray: none; }

.stop { position: absolute; width: 52px; height: 52px; border-radius: 50%; transform: translate(-50%, -50%); }
.stop__face { display: grid; width: 100%; height: 100%; place-items: center; overflow: hidden; border: 2px solid rgba(255, 255, 255, 0.55); border-radius: 50%; background: #26262a; transition: background 0.16s var(--os-ease); }
.stop__portrait { width: 100%; height: 100%; object-fit: cover; }
.stop--boss { width: 68px; height: 68px; }
.stop--available .stop__face { border-color: #fff; background: var(--os-blue); }
/* La vida que le queda, alrededor. */
.stop--engaged { padding: 5px; background: conic-gradient(#e0382e var(--life), rgba(255, 255, 255, 0.28) 0); }
.stop--engaged .stop__face { border-color: #0e0e10; background: var(--os-blue); }
.stop--locked .stop__face { border-color: rgba(255, 255, 255, 0.2); background: #17171a; }
.stop--locked .stop__face img { opacity: 0.35; }
.stop__done { position: absolute; right: -2px; bottom: -2px; display: grid; width: 20px; height: 20px; place-items: center; border-radius: 50%; background: var(--os-success); color: #08130c; box-shadow: 0 0 0 2px #17171a; }
@media (hover: hover) { .stop:hover .stop__face { background: #3a3a40; } .stop--available:hover .stop__face, .stop--engaged:hover .stop__face { background: color-mix(in srgb, var(--os-blue) 82%, #fff); } }
</style>
