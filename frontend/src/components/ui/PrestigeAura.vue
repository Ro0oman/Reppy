<template>
  <div class="prestige-aura" :class="`tier-${tier}`" aria-hidden="true">
    <div class="prestige-aura__glow"></div>
    <span v-for="f in flames" :key="f.i" class="prestige-aura__flame" :style="f.style"></span>
  </div>
</template>

<script setup>
import { computed } from 'vue';
import { prestigeTier } from '@/utils/roman';

// Fuego detrás del avatar. Las lenguas salen del borde del círculo y suben (como el
// fuego de verdad, no como pétalos hacia fuera). El prestigio decide cuántas hay, lo
// altas que son y su color (ver `prestigeTier`). Solo CSS: sin imágenes.
const props = defineProps({ level: { type: Number, default: 1 } });

const tier = computed(() => prestigeTier(props.level));
const flames = computed(() => {
  const n = 12 + Math.min(props.level, 8) * 2;           // 14 lenguas con prestigio I … 28 con VIII o más
  const grow = 0.85 + tier.value * 0.2;                   // las llamas crecen con el tier
  return Array.from({ length: n }, (_, i) => {
    const a = (Math.PI * 2 * i) / n;
    // Posición sobre el borde del avatar (coordenadas en % de la caja del aura).
    const x = 50 + Math.cos(a) * 36;
    const y = 50 + Math.sin(a) * 36;
    // Más grandes a los lados y más pequeñas arriba y abajo; irregulares entre sí.
    const side = 0.55 + 0.45 * Math.abs(Math.cos(a));
    const jitter = 0.8 + ((i * 7) % 5) * 0.1;
    return {
      i,
      style: {
        left: `${x.toFixed(1)}%`,
        top: `${y.toFixed(1)}%`,
        '--lean': `${((Math.cos(a) * 14) + ((i % 3) - 1) * 5).toFixed(1)}deg`,
        '--delay': `${-((i * 0.41) % 1.7).toFixed(2)}s`,
        '--dur': `${(0.9 + (i % 4) * 0.2).toFixed(2)}s`,
        '--s': (grow * side * jitter).toFixed(2),
      },
    };
  });
});
</script>

<style scoped>
.prestige-aura {
  --c1: #ff3b00; --c2: #ff9500; --c3: #ffd54a; --glow: rgba(255, 90, 0, 0.55);
  position: absolute;
  inset: -30%;
  z-index: 0;
  pointer-events: none;
}
.prestige-aura.tier-2 { --c1: #ff2a00; --c2: #ff7a00; --c3: #ffc200; --glow: rgba(255, 70, 0, 0.7); }
.prestige-aura.tier-3 { --c1: #d4001a; --c2: #ff4d00; --c3: #ffb300; --glow: rgba(255, 40, 0, 0.8); }
.prestige-aura.tier-4 { --c1: #5a4bff; --c2: #7fc4ff; --c3: #ffffff; --glow: rgba(120, 160, 255, 0.85); }

.prestige-aura__glow {
  position: absolute;
  inset: 8%;
  border-radius: 50%;
  background: radial-gradient(circle at 50% 58%, var(--glow) 0%, var(--glow) 38%, transparent 70%);
  filter: blur(6px);
  animation: prestige-pulse 1.6s ease-in-out infinite alternate;
}

/* Lengua de fuego: gota con la punta hacia arriba, ancha por abajo. */
.prestige-aura__flame {
  position: absolute;
  width: 15%;
  aspect-ratio: 1;
  margin: -15% 0 0 -7.5%;                 /* la base queda sobre el punto del borde */
  transform-origin: 50% 100%;
  transform: rotate(var(--lean)) scale(var(--s));
  animation: prestige-flicker var(--dur) ease-in-out var(--delay) infinite;
}
.prestige-aura__flame::before {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: 0 50% 50% 50%;
  transform: rotate(45deg) scaleY(1.35);   /* punta arriba y alargada */
  background: linear-gradient(to top left, var(--c1), var(--c2) 55%, var(--c3));
  filter: blur(0.7px);
  opacity: 0.95;
}

@keyframes prestige-flicker {
  0%, 100% { transform: rotate(var(--lean)) scale(var(--s)); }
  35% { transform: rotate(calc(var(--lean) - 6deg)) scale(calc(var(--s) * 0.92), calc(var(--s) * 1.18)); }
  70% { transform: rotate(calc(var(--lean) + 6deg)) scale(calc(var(--s) * 1.05), calc(var(--s) * 1.3)); }
}
@keyframes prestige-pulse {
  from { opacity: 0.6; transform: scale(0.97); }
  to { opacity: 1; transform: scale(1.04); }
}

@media (prefers-reduced-motion: reduce) {
  .prestige-aura__flame, .prestige-aura__glow { animation: none; }
}
</style>
