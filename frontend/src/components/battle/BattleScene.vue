<template>
  <section class="os-arena scene">
    <div ref="stage" class="scene__stage" :class="{ 'scene__stage--hit': hit, 'scene__stage--done': defeated }">
      <video v-if="clip" :key="clip" :src="clip" :poster="art.image || undefined" class="scene__art" :style="{ objectPosition: art.focus }" autoplay muted loop playsinline aria-hidden="true" @error="broken.push(clip)"></video>
      <img v-else-if="art.image && !broken.includes(art.image)" :src="art.image" alt="" class="scene__art" :style="{ objectPosition: art.focus }" referrerpolicy="no-referrer" @error="broken.push(art.image)" />
      <span v-else class="scene__drawing" :style="{ '--tint': tint }"><img :src="art.icon" alt="" width="136" height="136" /></span>
      <div class="scene__top"><slot name="top" /></div>
      <div class="scene__name">
        <component :is="heading" class="text-balance text-2xl font-semibold leading-tight text-white sm:text-3xl">{{ name }}</component>
        <slot name="info" />
      </div>
    </div>
    <div class="scene__panel"><slot /></div>
  </section>
</template>

<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { lastHit } from '@/utils/lastLog';

// El enemigo que tienes delante: su ilustración a sangre, su nombre y, debajo, lo que haga
// falta (vida, golpe, botones). Es oscura en cualquier tema.
const props = defineProps({
  art: { type: Object, required: true }, // de utils/enemyArt.js
  name: { type: String, default: '' },
  heading: { type: String, default: 'h2' },
  defeated: { type: Boolean, default: false },
  animated: { type: Boolean, default: true }, // con vídeo, si lo hay
  theme: { type: String, default: '' }, // zona de la campaña
});

// Vídeos e imágenes que no han cargado: se pasa a lo siguiente.
const broken = ref([]);
const hit = ref(false);
// Sin vídeo para quien ahorra datos o prefiere menos movimiento.
const still = !import.meta.env.SSR && (window.matchMedia('(prefers-reduced-motion: reduce)').matches || navigator.connection?.saveData);
const clip = computed(() => {
  if (still || !props.animated || props.defeated) return null;
  return [hit.value && props.art.hitVideo, props.art.video].find((src) => src && !broken.value.includes(src)) || null;
});

const TINTS = { forest: '#2f6b45', crypt: '#4b5a8a', swamp: '#5d6b2c', citadel: '#9a7a35', abyss: '#8a2f2a' };
const tint = computed(() => TINTS[props.theme] || '#4a4a55');

// Cada serie registrada se ve como un golpe.
let timer = null;
watch(lastHit, (value) => {
  if (!value) return;
  hit.value = true;
  clearTimeout(timer);
  timer = setTimeout(() => { hit.value = false; }, 700);
});
onBeforeUnmount(() => clearTimeout(timer));

const stage = ref(null);
/** Dónde está el enemigo en la pantalla, en %, o null si no se ve: de ahí sale el número del golpe. */
const getOrigin = () => {
  const box = stage.value?.getBoundingClientRect();
  if (!box || box.bottom < 120 || box.top > window.innerHeight - 160) return null;
  const y = Math.max(box.top, 0) + (Math.min(box.bottom, window.innerHeight) - Math.max(box.top, 0)) * 0.45;
  return { x: ((box.left + box.width / 2) / window.innerWidth) * 100, y: (y / window.innerHeight) * 100 };
};
defineExpose({ getOrigin });
</script>

<style scoped>
.scene { overflow: hidden; border: 1px solid var(--os-line); border-radius: var(--os-radius-card); background: var(--os-panel); }
.scene__stage { position: relative; height: 240px; overflow: hidden; background: #0c0c0e; }
.scene__stage::after { content: ''; position: absolute; inset: auto 0 0; height: 60%; background: linear-gradient(to top, rgba(0, 0, 0, 0.86), transparent); }
.scene__art { position: absolute; inset: 0; height: 100%; width: 100%; object-fit: cover; }
.scene__drawing { position: absolute; inset: 0; display: grid; place-items: center; padding-bottom: 40px; background: radial-gradient(circle at 50% 42%, color-mix(in srgb, var(--tint) 55%, #0c0c0e), #0c0c0e 72%); }
.scene__drawing img { height: 136px; width: 136px; }
.scene__top { position: absolute; inset: 12px 12px auto; z-index: 1; display: flex; flex-wrap: wrap; justify-content: space-between; gap: 8px; }
.scene__name { position: absolute; inset: auto 16px 14px; z-index: 1; }
.scene__panel { padding: 14px 16px 16px; }
.scene__stage--done .scene__art { filter: grayscale(1) brightness(0.7); }
.scene__stage--hit :is(.scene__art, .scene__drawing img) { animation: scene-hit 0.5s var(--os-ease); }
@media (min-width: 640px) { .scene__stage { height: 320px; } .scene__name { inset: auto 20px 18px; } .scene__panel { padding: 16px 20px 20px; } }
@keyframes scene-hit {
  0% { filter: brightness(1.7); transform: translateX(0); }
  20% { transform: translateX(-9px); }
  45% { transform: translateX(7px); }
  70% { transform: translateX(-4px); }
  100% { filter: brightness(1); transform: translateX(0); }
}
@media (prefers-reduced-motion: reduce) { .scene__stage--hit :is(.scene__art, .scene__drawing img) { animation: none; } }
</style>
