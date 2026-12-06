<template>
  <div class="prestige-aura" :class="`tier-${tier}`" aria-hidden="true">
    <!-- Filtro «gooey»: desenfoca las partículas y recorta el alfa, así se funden en lenguas de fuego. -->
    <svg class="prestige-aura__defs" width="0" height="0" focusable="false">
      <defs>
        <filter :id="gooId" x="-30%" y="-40%" width="160%" height="180%" color-interpolation-filters="sRGB">
          <feGaussianBlur in="SourceGraphic" :stdDeviation="blur" result="b" />
          <feColorMatrix in="b" type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -9" />
        </filter>
      </defs>
    </svg>
    <div class="prestige-aura__glow"></div>
    <div class="prestige-aura__fire" :style="{ filter: `url(#${gooId})` }">
      <span v-for="p in particles" :key="p.i" class="prestige-aura__p" :style="p.style"></span>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue';
import { prestigeTier } from '@/utils/roman';

// Fuego detrás del avatar: partículas que nacen en el borde del círculo y suben mientras
// se encogen; el filtro SVG las funde en llamas. El prestigio decide cuántas partículas
// hay, lo grandes que son y el color (ver `prestigeTier`). Sin imágenes ni librerías.
// Se evita en avatares diminutos (AvatarFrame no lo pinta por debajo de 40 px).
const props = defineProps({ level: { type: Number, default: 1 } });

let uid = 0;
const gooId = `prestige-goo-${++uid}-${Math.random().toString(36).slice(2, 7)}`;

const tier = computed(() => prestigeTier(props.level));
const blur = computed(() => 4 + tier.value * 0.6);

const particles = computed(() => {
  const n = 36 + Math.min(props.level, 8) * 3;           // 39 con prestigio I … 60 con VIII o más
  const big = 1 + tier.value * 0.1;                       // las llamas crecen con el tier
  return Array.from({ length: n }, (_, i) => {
    const a = (Math.PI * 2 * i) / n + (i % 2) * 0.12;
    const x = 50 + Math.cos(a) * 31;
    const y = 50 + Math.sin(a) * 31;
    // Más fuego a los lados y abajo que arriba; ritmo irregular entre partículas.
    const lower = 0.75 + 0.25 * Math.max(0, Math.sin(a));
    const size = (19 + ((i * 5) % 9)) * big * lower;       // % de la caja del aura
    return {
      i,
      style: {
        left: `${x.toFixed(1)}%`,
        top: `${y.toFixed(1)}%`,
        '--size': `${size.toFixed(1)}%`,
        '--rise': 95 + ((i * 37) % 110) + tier.value * 20,
        '--drift': (Math.cos(a) * 18 + ((i % 5) - 2) * 6).toFixed(0),
        '--dur': `${(1.3 + ((i * 13) % 9) * 0.16).toFixed(2)}s`,
        '--delay': `${-((i * 0.29) % 2).toFixed(2)}s`,
      },
    };
  });
});
</script>

<style scoped>
.prestige-aura {
  --c1: #e83a00; --c2: #ff8a00; --c3: #ffe066; --glow: rgba(255, 90, 0, 0.5);
  position: absolute;
  inset: -34%;
  z-index: 0;
  pointer-events: none;
}
.prestige-aura.tier-2 { --c1: #d92b00; --c2: #ff7000; --c3: #ffd23a; --glow: rgba(255, 70, 0, 0.62); }
.prestige-aura.tier-3 { --c1: #c4001a; --c2: #ff4500; --c3: #ffb000; --glow: rgba(255, 40, 0, 0.72); }
.prestige-aura.tier-4 { --c1: #4b3dff; --c2: #5fb0ff; --c3: #f4fbff; --glow: rgba(110, 160, 255, 0.8); }

.prestige-aura__defs { position: absolute; width: 0; height: 0; overflow: hidden; }

.prestige-aura__glow {
  position: absolute;
  inset: 14%;
  border-radius: 50%;
  background: radial-gradient(circle at 50% 56%, var(--glow) 0%, var(--glow) 42%, transparent 72%);
  filter: blur(7px);
  animation: prestige-pulse 1.6s ease-in-out infinite alternate;
}

.prestige-aura__fire { position: absolute; inset: 0; }

.prestige-aura__p {
  position: absolute;
  width: var(--size);
  aspect-ratio: 1 / 1.35;
  margin: calc(var(--size) / -1.35) 0 0 calc(var(--size) / -2);
  border-radius: 50% 50% 50% 50% / 62% 62% 38% 38%;   /* gota: más ancha por abajo */
  /* Centro caliente, borde más rojo: al fundirse, las lenguas quedan con corazón amarillo. */
  background: radial-gradient(circle at 50% 60%, var(--c3) 0%, var(--c2) 48%, var(--c1) 100%);
  animation: prestige-rise var(--dur) ease-out var(--delay) infinite;
  will-change: transform, opacity;
}

@keyframes prestige-rise {
  0% { transform: translate(0, 0) scale(1); opacity: 1; }
  60% { opacity: 1; }
  100% { transform: translate(calc(var(--drift) * 1%), calc(var(--rise) * -1%)) scale(0.18, 0.1); opacity: 0; }
}
@keyframes prestige-pulse {
  from { opacity: 0.6; transform: scale(0.97); }
  to { opacity: 1; transform: scale(1.04); }
}

@media (prefers-reduced-motion: reduce) {
  .prestige-aura__p, .prestige-aura__glow { animation: none; }
  .prestige-aura__p { transform: translate(0, -80%) scale(0.7); }
}
</style>
