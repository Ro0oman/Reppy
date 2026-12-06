<template>
  <canvas ref="canvas" class="prestige-aura" aria-hidden="true"></canvas>
</template>

<script setup>
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { prestigeTier } from '@/utils/roman';

// Fuego pixel art alrededor del avatar. Es el algoritmo clásico de «fuego por calor»
// (el del Doom): una rejilla pequeña donde cada celda se enfría un poco al subir y se
// desplaza al azar. Las fuentes de calor forman un anillo pegado al borde del avatar;
// el lienzo va DETRÁS del avatar y se escala sin suavizar (`image-rendering: pixelated`),
// así que cada celda es un píxel grande y nítido. Sin imágenes ni librerías.
//
// El prestigio decide la altura de las llamas (cuánto se enfría por fila) y la paleta:
//  1-2 brasa · 3-4 hoguera · 5-7 incendio carmesí · 8+ fuego blanco azulado.
const props = defineProps({ level: { type: Number, default: 1 } });

const canvas = ref(null);
const CELL_CSS_PX = 4;            // tamaño aproximado de cada «píxel» en pantalla
const MAX_HEAT = 36;
const FRAME_MS = 66;               // ~15 fps: movimiento de pixel art, y barato

// Paleta por bandas (pixel art «posterizado»): pocos tonos planos y bien distintos, de
// rojo oscuro en la base a amarillo pálido en el corazón. Cada banda empieza en un valor
// de calor; por debajo de 5 la celda es transparente.
const BANDS = {
  fire: [[5, [190, 25, 0]], [12, [235, 70, 0]], [19, [255, 120, 0]], [26, [255, 175, 20]], [31, [255, 215, 70]], [34, [255, 244, 160]]],
  crimson: [[5, [120, 0, 20]], [12, [190, 10, 20]], [19, [235, 40, 10]], [26, [255, 90, 0]], [31, [255, 150, 20]], [34, [255, 210, 90]]],
  blue: [[5, [25, 40, 200]], [12, [40, 90, 240]], [19, [70, 150, 255]], [26, [130, 205, 255]], [31, [200, 235, 255]], [34, [250, 253, 255]]],
};

function buildPalette(tier) {
  const bands = tier >= 4 ? BANDS.blue : tier === 3 ? BANDS.crimson : BANDS.fire;
  return Array.from({ length: MAX_HEAT + 1 }, (_, v) => {
    let col = null;
    for (const [from, rgb] of bands) if (v >= from) col = rgb;
    return col;
  });
}

let ctx = null, img = null, heat = null, source = null, chance = null;
let W = 0, raf = 0, last = 0, ro = null, decay = 4, palette = [];
const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

function setup() {
  const el = canvas.value;
  if (!el) return;
  const css = el.clientWidth || 160;
  W = Math.min(64, Math.max(28, Math.round(css / CELL_CSS_PX)));
  el.width = W; el.height = W;
  ctx = el.getContext('2d');
  img = ctx.createImageData(W, W);
  heat = new Uint8Array(W * W);

  const tier = prestigeTier(props.level);
  palette = buildPalette(tier);
  decay = tier >= 3 ? 2 : tier === 2 ? 3 : 4;     // menos enfriamiento = llamas más altas con más prestigio

  // Anillo de fuentes pegado al borde del avatar (que ocupa ~60 % de la caja).
  source = new Uint8Array(W * W);
  chance = new Float32Array(W * W);
  const c = (W - 1) / 2, r = W * 0.298;
  for (let y = 0; y < W; y++) {
    for (let x = 0; x < W; x++) {
      const dx = x - c, dy = y - c, d = Math.hypot(dx, dy);
      if (d < r - 1.1 || d > r + 1.3) continue;
      const down = (dy / (d || 1) + 1) / 2;            // 1 abajo … 0 arriba
      source[y * W + x] = Math.round(11 + 19 * down);   // arriba poco fuego, abajo mucho (sin llegar al blanco)
      chance[y * W + x] = 0.35 + 0.55 * down;          // probabilidad de que la fuente arda este fotograma
    }
  }
  for (let i = 0; i < 40; i++) step();                // arranca ya encendido
  draw();
}

function step() {
  // Las fuentes se encienden y apagan al azar: eso separa el fuego en lenguas en vez de una masa.
  for (let i = 0; i < source.length; i++) {
    if (source[i] && Math.random() < chance[i]) heat[i] = Math.max(heat[i], source[i] - Math.floor(Math.random() * 7));
  }
  for (let x = 0; x < W; x++) {
    for (let y = 1; y < W; y++) {
      const src = y * W + x;
      const px = heat[src];
      if (px === 0) { heat[src - W] = 0; continue; }
      const rnd = Math.floor(Math.random() * 3);
      const dst = src - rnd + 1;                      // se desplaza -1, 0 o +1 columnas
      const cooled = Math.max(0, px - (rnd & 1) * decay);
      const t = dst - W;
      if (t >= 0 && t < heat.length) heat[t] = cooled;
    }
  }
}

function draw() {
  const data = img.data;
  for (let i = 0; i < heat.length; i++) {
    const v = heat[i];
    const o = i * 4;
    const col = palette[Math.min(v, palette.length - 1)];
    if (!col) { data[o + 3] = 0; continue; }          // celdas frías: transparentes
    data[o] = col[0]; data[o + 1] = col[1]; data[o + 2] = col[2]; data[o + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
}

function loop(ts) {
  raf = requestAnimationFrame(loop);
  if (document.hidden || ts - last < FRAME_MS) return;
  last = ts;
  step();
  draw();
}

function start() {
  cancelAnimationFrame(raf);
  setup();
  if (!reduced) raf = requestAnimationFrame(loop);
}

onMounted(() => {
  start();
  if (typeof ResizeObserver !== 'undefined') {
    let width = canvas.value?.clientWidth;
    ro = new ResizeObserver(() => {
      const w = canvas.value?.clientWidth;
      if (w && Math.abs(w - width) > 8) { width = w; start(); }
    });
    ro.observe(canvas.value);
  }
});
watch(() => props.level, start);
onBeforeUnmount(() => { cancelAnimationFrame(raf); ro?.disconnect(); });
</script>

<style scoped>
.prestige-aura {
  position: absolute;
  inset: -34%;
  width: 168%;
  height: 168%;
  z-index: 0;
  pointer-events: none;
  image-rendering: pixelated;
}
</style>
