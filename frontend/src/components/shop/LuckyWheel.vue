<template>
  <div v-if="show" class="fixed inset-0 z-[100] flex justify-center items-start overflow-y-auto p-4 md:p-8">
    <div class="cursor-pointer fixed inset-0 bg-zinc-950/80 backdrop-blur-md" @click="!spinning && $emit('close')"></div>
    
    <div class="relative bg-white dark:bg-zinc-900 w-full max-w-sm rounded-2xl shadow-2xl border border-white/10 overflow-hidden transform transition-all animate-in fade-in duration-300 my-auto">
      <!-- Daily wheel gets a distinctive gold→magenta gradient strip at the top -->
      <div v-if="isDaily" class="h-1.5 w-full bg-gradient-to-r from-amber-400 via-orange-500 to-cyan-500"></div>
      <div class="px-8 pt-8 text-center">
        <div class="inline-flex p-3 rounded-2xl mb-4" :class="theme.iconWrap">
          <component :is="headerIcon" class="w-6 h-6" :class="theme.icon" />
        </div>
        <div v-if="isDaily" class="inline-flex items-center gap-1.5 px-2.5 py-1 mb-2 rounded-full bg-gradient-to-r from-amber-500/15 to-cyan-500/15 border border-cyan-500/30">
          <span class="text-xs font-black uppercase tracking-[0.2em] bg-gradient-to-r from-amber-400 to-cyan-500 bg-clip-text text-transparent">{{ i18n.t('wheel_daily_badge') }}</span>
        </div>
        <h2 class="text-3xl font-bold text-zinc-900 dark:text-white  tracking-tighter  leading-none">
          {{ isDaily ? i18n.t('wheel_daily_title_start') : i18n.t('wheel_title_start') }}
          <span :class="theme.accent">{{ isDaily ? i18n.t('wheel_daily_title_end') : i18n.t('wheel_title_end') }}</span>
        </h2>
        <p class="text-zinc-500 dark:text-zinc-400 font-medium text-sm mt-2">{{ isDaily ? i18n.t('wheel_daily_subtitle') : i18n.t('wheel_subtitle') }}</p>
      </div>

      <div class="p-8 flex flex-col items-center">
        <!-- The Wheel Container -->
        <div class="relative w-full aspect-square max-w-[280px]">
          <!-- Pointer -->
          <div class="absolute -top-1 left-1/2 -translate-x-1/2 z-20">
            <div class="w-6 h-8 bg-zinc-900 dark:bg-white clip-pointer shadow-lg"></div>
          </div>

          <!-- SVG Wheel -->
          <svg 
            viewBox="0 0 100 100" 
            class="w-full h-full drop-shadow-2xl transition-transform duration-[4000ms] cubic-bezier-custom"
            :style="{ transform: `rotate(${rotation}deg)` }"
          >

            <g v-for="(p, index) in rewards" :key="index">
              <path 
                :d="getSegmentPath(index)" 
                :fill="p.bgColor"
                class="hover:opacity-90 transition-opacity"
              />
              <text 
                :x="getTextCoords(index).x" 
                :y="getTextCoords(index).y" 
                :transform="`rotate(${getCumulativeAngle(index) + (p.size / 2)}, ${getTextCoords(index).x}, ${getTextCoords(index).y})`"
                fill="white" 
                font-size="4" 
                font-weight="900" 
                text-anchor="middle"
                class="pointer-events-none uppercase tracking-tighter"
              >
                {{ p.name }}
              </text>
            </g>
            <circle cx="50" cy="50" r="2" fill="white" />
          </svg>

          <!-- Center Button -->
          <button
            @click="spinWheel"
            :disabled="spinning || !canSpin"
            class="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-16 h-16 rounded-full bg-white dark:bg-zinc-800 shadow-2xl border-4 flex items-center justify-center z-30 transition-all disabled:opacity-50 disabled:grayscale overflow-hidden"
            :class="theme.centerBorder"
          >
            <div v-if="spinning" class="flex flex-col items-center">
               <span class="text-[10px] font-black uppercase tracking-tighter" :class="theme.centerText">{{ i18n.t('wheel_btn_spinning') }}</span>
            </div>
            <div v-else-if="!isDaily && rouletteStore.hasTicket" class="flex flex-col items-center">
               <ItemIcon name="ticket" type="consumable" class-name="w-6 h-6 mb-0.5" />
               <span class="text-[10px] font-bold text-primary-500/60 leading-none">{{ rouletteStore.ticketCount }}</span>
            </div>
            <span v-else class="text-[10px] font-black uppercase tracking-tighter" :class="theme.centerText">{{ i18n.t('wheel_btn_spin') }}</span>
          </button>
        </div>

        <!-- Gem Balance Display -->
        <div class="mt-4 flex items-center gap-2 px-4 py-2 bg-zinc-100 dark:bg-white/5 rounded-full border border-zinc-200 dark:border-white/10">
           <div class="w-4 h-4 bg-emerald-500/20 rounded-full flex items-center justify-center">
             <div class="w-1.5 h-1.5 bg-emerald-500 rounded-full shadow-[0_0_8px_rgba(16,185,129,0.6)]"></div>
           </div>
           <span class="text-[10px] font-bold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">
             {{ authStore.user.reppy_gems }} {{ i18n.t('ui_gems') }}
           </span>
        </div>

        <!-- Result Feedback -->
        <div class="mt-8 min-h-[60px] flex items-center justify-center">
          <div v-if="prizeResult" class="text-center animate-bounce">
            <p class="text-xs font-bold text-zinc-500 uppercase tracking-widest mb-1">{{ prizeResult.msg }}</p>
            <div class="px-6 py-2 rounded-xl border" :class="[theme.resultBg, theme.resultBorder]">
               <span class="text-xl font-black" :class="theme.resultText">
                 {{ getPrizeText(prizeResult) }}
               </span>
            </div>
          </div>
          <div v-else-if="!canSpin && !spinning" class="text-center">
            <p class="text-xs font-bold text-zinc-500 uppercase tracking-widest mb-1 italic">{{ isDaily ? i18n.t('wheel_daily_return_tomorrow') : i18n.t('wheel_return_tomorrow') }}</p>
            <div class="bg-zinc-100 dark:bg-white/5 px-6 py-2 rounded-xl border border-zinc-200 dark:border-white/10">
               <span v-if="cooldownText" class="text-sm font-bold text-zinc-400">{{ i18n.t('wheel_cooldown', { time: cooldownText }) }}</span>
               <span v-else class="text-sm font-bold text-zinc-400">{{ i18n.t('wheel_already_spun') }}</span>
            </div>
          </div>
        </div>

      </div>

    </div>

    <!-- Result Modal (Victory UI) -->
    <Transition name="scale">
      <div v-if="showResultModal" class="fixed inset-0 z-[110] flex items-start md:items-center justify-center overflow-y-auto p-4 pt-20 md:pt-4">
        <div class="fixed inset-0 bg-black/95 backdrop-blur-xl"></div>

        <div class="relative w-full max-w-sm bg-zinc-900 border rounded-2xl p-6 md:p-8 text-center animate-scale-in my-auto" :class="theme.victoryCard">
          <div class="absolute -top-12 left-1/2 -translate-x-1/2">
            <div class="w-24 h-24 rounded-3xl rotate-12 flex items-center justify-center shadow-2xl border-4 border-zinc-900" :class="theme.victoryIcon">
               <component :is="headerIcon" class="w-12 h-12 text-white animate-pulse" />
            </div>
          </div>

          <div class="mt-12 space-y-2">
            <h3 class="text-[10px] font-black uppercase tracking-[0.5em]" :class="theme.congrats">{{ i18n.t('wheel_congrats') }}</h3>
            <h2 class="text-3xl md:text-4xl font-bold text-white   tracking-tighter">{{ i18n.t('ui_reward_unlocked') }}</h2>
          </div>

          <div class="my-6 md:my-10 p-6 md:p-8 bg-white/5 rounded-xl border border-white/5 relative group">
            <div class="absolute inset-0 blur-3xl rounded-full opacity-0 group-hover:opacity-100 transition-opacity" :class="theme.victoryGlow"></div>
            
            <!-- Prize Icon/Visual -->
            <div class="text-6xl mb-4 drop-shadow-[0_0_20px_rgba(255,255,255,0.3)]">
              <span v-if="prizeResult.type === 'coins'">🪙</span>
              <span v-else-if="prizeResult.type === 'gems'">💎</span>
              <span v-else-if="prizeResult.type === 'consumable'">🧪</span>
              <span v-else-if="prizeResult.type === 'chest'">🎁</span>
              <span v-else>✨</span>
            </div>

            <div class="text-2xl font-bold text-white tracking-tight leading-none">
              {{ getPrizeText(prizeResult) }}
            </div>
            <p v-if="prizeResult.item" class="text-[10px] font-bold text-muted uppercase tracking-widest mt-2">
              {{ prizeResult.item.description || 'Rare Consumable' }}
            </p>
          </div>

          <div class="space-y-3">
            <button
              @click="closeResult"
              class="w-full py-4 md:py-5 bg-zinc-800 hover:bg-zinc-700 text-white rounded-2xl text-xs font-black uppercase tracking-[0.4em] transition-all active:scale-95 border border-white/5"
            >
              {{ i18n.t('pvp_return') }}
            </button>

            <button
              v-if="!spinning && !isDaily"
              @click="spinAgainWithGems"
              :disabled="authStore.user.reppy_gems < rouletteStore.extraSpinCost"
              class="w-full py-4 md:py-5 bg-primary-600 hover:bg-primary-700 text-white rounded-2xl text-xs font-black uppercase tracking-[0.2em] transition-all active:scale-95 shadow-xl shadow-primary-600/20 disabled:opacity-50 disabled:grayscale flex items-center justify-center gap-2 group"
            >
              <span>{{ i18n.t('wheel_spin_again') || 'GIRAR DE NUEVO' }}</span>
              <div class="flex items-center gap-1.5 px-3 py-1 bg-white/10 rounded-full group-hover:bg-white/20 transition-colors">
                <span class="text-[10px]">{{ rouletteStore.extraSpinCost }}</span>
                <span>💎</span>
              </div>
            </button>
          </div>
          
          <p class="mt-6 text-[10px] font-bold text-white/20 uppercase tracking-[0.3em]">
            REPPY VAULT SYSTEM v2.0
          </p>
        </div>
      </div>
    </Transition>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, watch } from 'vue';
import { Sparkles, Gift } from 'lucide-vue-next';
import axios from 'axios';
import { useAuthStore } from '@/stores/auth';
import { useNotificationStore } from '@/stores/notification';
import { useI18nStore } from '@/stores/i18n';
import { useRouletteStore } from '@/stores/roulette';
import ItemIcon from '@/components/ui/ItemIcon.vue';
import confetti from 'canvas-confetti';

const props = defineProps({
  show: Boolean
});

const emit = defineEmits(['close', 'spun']);

const authStore = useAuthStore();
const notificationStore = useNotificationStore();
const i18n = useI18nStore();
const rouletteStore = useRouletteStore();

const spinning = ref(false);
const rotation = ref(0);
const prizeResult = ref(null);
const showResultModal = ref(false);

// Live clock so the cooldown countdown ticks while the modal is open.
const now = ref(Date.now());
let cooldownTimer = null;

// "2h 14m" / "37m" / "<1m" until the free spin recharges, or null if ready.
const cooldownText = computed(() => {
  const nextAt = isDaily.value ? rouletteStore.dailyNextSpinAt : rouletteStore.nextSpinAt;
  if (!nextAt) return null;
  const remaining = new Date(nextAt).getTime() - now.value;
  if (remaining <= 0) return null;
  const totalMinutes = Math.ceil(remaining / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours > 0) return `${hours}h ${minutes}m`;
  if (minutes > 0) return `${minutes}m`;
  return '<1m';
});

const closeResult = () => {
  showResultModal.value = false;
  emit('close');
};

const isDaily = computed(() => rouletteStore.variant === 'daily');
// Unified "can I spin?" — reads the right cooldown for whichever wheel is open.
const canSpin = computed(() => isDaily.value ? rouletteStore.dailyCanSpin : rouletteStore.canSpin);

// Visual theme — the daily wheel is gold/amber to set it apart from the blue 4h
// wheel. Class strings are full literals so Tailwind's purge keeps them.
const headerIcon = computed(() => isDaily.value ? Gift : Sparkles);
const theme = computed(() => isDaily.value ? {
  iconWrap: 'bg-gradient-to-br from-amber-400 to-cyan-500 shadow-lg shadow-cyan-500/30',
  icon: 'text-white',
  accent: 'bg-gradient-to-r from-amber-400 via-orange-400 to-cyan-500 bg-clip-text text-transparent',
  centerBorder: 'border-amber-400',
  centerText: 'text-amber-500',
  resultBg: 'bg-gradient-to-r from-amber-500/10 to-cyan-500/10',
  resultBorder: 'border-amber-400/30',
  resultText: 'text-amber-500',
  victoryCard: 'shadow-[0_0_120px_rgba(217,70,239,0.35)] border-amber-400/40',
  victoryIcon: 'bg-gradient-to-br from-amber-400 via-orange-500 to-cyan-600',
  victoryGlow: 'bg-gradient-to-br from-amber-500/10 to-cyan-500/10',
  congrats: 'bg-gradient-to-r from-amber-400 to-cyan-500 bg-clip-text text-transparent'
} : {
  iconWrap: 'bg-primary-500/10',
  icon: 'text-primary-600',
  accent: 'text-primary-600',
  centerBorder: 'border-primary-500',
  centerText: 'text-primary-600',
  resultBg: 'bg-primary-500/10',
  resultBorder: 'border-primary-500/20',
  resultText: 'text-primary-600',
  victoryCard: 'shadow-[0_0_100px_rgba(79,70,229,0.3)] border-white/10',
  victoryIcon: 'bg-primary-600',
  victoryGlow: 'bg-primary-500/5',
  congrats: 'text-primary-500'
});
const confettiColors = computed(() => isDaily.value
  ? ['#FFB020', '#FF6A32', '#61D9FF', '#1B68FF', '#FFFFFF']
  : ['#1B68FF', '#61D9FF', '#FFB020']);

// Keep in sync with ROULETTE_PRIZES / DAILY_PRIZES in backend/roulette.js — `size`
// is the prize weight × 3.6 so the slices fill 360°. For the quick wheel the `id`
// must match the backend id; the daily wheel uses id === array index.
// Paleta Operative OS: azul→cian escala con el valor de monedas, naranja/rojo =
// premios raros (urgencia), verde = gemas, ámbar = cofres, morado = épico.
const quickRewards = [
  { id: 0, name: '40 🪙', bgColor: '#1B68FF', size: 153 }, // 42.5 * 3.6
  { id: 1, name: '75 🪙', bgColor: '#0E2452', size: 64.8 }, // 18 * 3.6
  { id: 2, name: '120 🪙', bgColor: '#2F8CFF', size: 36 }, // 10 * 3.6
  { id: 3, name: '200 🪙', bgColor: '#123A8F', size: 21.6 }, // 6 * 3.6
  { id: 4, name: '350 🪙', bgColor: '#61D9FF', size: 10.8 }, // 3 * 3.6
  { id: 5, name: '600 🪙', bgColor: '#FF4D61', size: 3.6 }, // 1 * 3.6
  { id: 10, name: '2 💎', bgColor: '#45E991', size: 36 }, // 10 * 3.6
  { id: 6, name: '🧪', bgColor: '#8B5CF6', size: 21.6 }, // 6 * 3.6
  { id: 7, name: '🎁 L', bgColor: '#FFB020', size: 7.2 }, // 2 * 3.6
  { id: 8, name: '🎁 B', bgColor: '#FF6A32', size: 3.6 }, // 1 * 3.6
  { id: 9, name: '🎁 E', bgColor: '#9333EA', size: 1.8 } // 0.5 * 3.6
];
// La rueda diaria mantiene su lectura "premium" pero dentro del sistema:
// ámbar para lo común/monedas, azules para pociones, naranja→rojo para lo raro.
const dailyRewards = [
  { id: 0, name: '🧪', bgColor: '#1B68FF', size: 144 }, // 40 * 3.6  Poción Común (azul)
  { id: 1, name: '250 🪙', bgColor: '#FFB020', size: 79.2 }, // 22 * 3.6  (ámbar monedas)
  { id: 2, name: '🧪 R', bgColor: '#2F8CFF', size: 54 }, // 15 * 3.6  Poción Rara (azul claro)
  { id: 3, name: '5 💎', bgColor: '#45E991', size: 36 }, // 10 * 3.6  (verde gemas)
  { id: 4, name: '🎁 L', bgColor: '#61D9FF', size: 21.6 }, // 6 * 3.6  Cofre Nivel (cian)
  { id: 5, name: '🧪 E', bgColor: '#9333EA', size: 14.4 }, // 4 * 3.6  Poción Especial (morado épico)
  { id: 6, name: '🎁 B', bgColor: '#FF6A32', size: 7.2 }, // 2 * 3.6  Cofre Boss (naranja)
  { id: 7, name: '🧪 L', bgColor: '#FF4D61', size: 3.6 } // 1 * 3.6  Poción Legendaria (rojo)
];
const rewards = computed(() => isDaily.value ? dailyRewards : quickRewards);

// Helper to get cumulative angles
const getCumulativeAngle = (index) => {
  return rewards.value.slice(0, index).reduce((sum, r) => sum + r.size, 0);
};

// SVG Helpers
const getSegmentPath = (index) => {
  const startAngle = getCumulativeAngle(index);
  const endAngle = startAngle + rewards.value[index].size;
  const x1 = 50 + 50 * Math.cos((Math.PI * (startAngle - 90)) / 180);
  const y1 = 50 + 50 * Math.sin((Math.PI * (startAngle - 90)) / 180);
  const x2 = 50 + 50 * Math.cos((Math.PI * (endAngle - 90)) / 180);
  const y2 = 50 + 50 * Math.sin((Math.PI * (endAngle - 90)) / 180);
  return `M 50 50 L ${x1} ${y1} A 50 50 0 0 1 ${x2} ${y2} Z`;
};

const getTextCoords = (index) => {
  const startAngle = getCumulativeAngle(index);
  const centerXAngle = startAngle + (rewards.value[index].size / 2) - 90;
  return {
    x: 50 + 35 * Math.cos((Math.PI * centerXAngle) / 180),
    y: 50 + 35 * Math.sin((Math.PI * centerXAngle) / 180)
  };
};

const getPrizeText = (prize) => {
  if (prize.type === 'coins') return i18n.t('wheel_prizemsg_coins', { value: prize.value });
  if (prize.type === 'gems') {
    const msg = i18n.t('wheel_prizemsg_gems', { value: prize.value });
    if (msg && msg !== 'wheel_prizemsg_gems') return msg;
    return `+${prize.value} ${i18n.locale === 'es' ? 'Gemas' : 'Gems'}`;
  }
  if (prize.type === 'consumable') return i18n.t('wheel_prizemsg_item', { name: prize.item ? prize.item.name : i18n.t('wheel_potion') });
  if (prize.type === 'chest') return i18n.t('wheel_prizemsg_chest');
  return i18n.t('wheel_try_tomorrow');
};

const spinWheel = async () => {
  if (spinning.value || !canSpin.value) return;

  // Antes de pedirlo: con un ticket en el inventario, un doble clic gastaba dos giros.
  spinning.value = true;
  prizeResult.value = null;
  try {
    const res = await axios.post(isDaily.value ? '/api/roulette/daily-spin' : '/api/roulette/spin');
    const data = res.data;

    if (isDaily.value) rouletteStore.setDailySpun();
    else rouletteStore.setSpun();
    emit('spun', rouletteStore.variant);

    // Calculate rotation
    const extraSpins = 5 + Math.floor(Math.random() * 5);
    const targetId = data.prize.id;

    // Map by the `id` field, not array position: in quickRewards the array order
    // doesn't match the ids, so using the id as an index lands on the wrong segment.
    const targetIndex = rewards.value.findIndex(r => r.id === targetId);

    // Find the center of the target segment
    const targetStartAngle = getCumulativeAngle(targetIndex);
    const targetCenterAngle = targetStartAngle + (rewards.value[targetIndex].size / 2);
    
    // Rotation = (Current Full Rotations) + (Extra Full Spins) + (Adjustment to land on targetCenterAngle at the top pointer)
    // The pointer is at top (0 deg). To land targetCenterAngle at top, we rotate by 360 - targetCenterAngle
    const currentBase = Math.floor(rotation.value / 360) * 360;
    const targetRotation = currentBase + (extraSpins * 360) + (360 - targetCenterAngle);
    
    rotation.value = targetRotation;

    // Wait for transition
    setTimeout(() => {
      spinning.value = false;
      prizeResult.value = { ...data.prize, msg: data.message };
      showResultModal.value = true;
      
      // Update balances
      authStore.user.reppy_coins = data.new_coins;
      authStore.user.reppy_gems = data.new_gems;
      // Refresh cooldown/ticket state from the server (authoritative nextSpinAt).
      if (isDaily.value) rouletteStore.checkDailyStatus(true);
      else rouletteStore.checkStatus(true);

      if (data.prize.type !== 'nothing') {
        confetti({
          particleCount: 150,
          spread: 70,
          origin: { y: 0.6 },
          colors: confettiColors.value
        });
        notificationStore.notify(i18n.t('wheel_congrats'), 'success');
      } else {
        notificationStore.notify(i18n.t('wheel_return_info'), 'info');
      }
    }, 4000);

  } catch (error) {
    spinning.value = false;
    notificationStore.notify(error.response?.data?.message || i18n.t('x_wheel_error'), 'error');
  }
};

const spinAgainWithGems = async () => {
  if (spinning.value || authStore.user.reppy_gems < rouletteStore.extraSpinCost) return;

  try {
    showResultModal.value = false;
    spinning.value = true;
    prizeResult.value = null;
    
    const res = await axios.post('/api/roulette/buy-and-spin');
    const data = res.data;
    
    rouletteStore.setSpun();
    rouletteStore.extraSpinCost = data.extraSpinCost;
    emit('spun');

    // Calculate rotation (copy from spinWheel)
    const extraSpins = 5 + Math.floor(Math.random() * 5);
    const targetId = data.prize.id;
    const targetIndex = rewards.value.findIndex(r => r.id === targetId);
    const targetStartAngle = getCumulativeAngle(targetIndex);
    const targetCenterAngle = targetStartAngle + (rewards.value[targetIndex].size / 2);
    const currentBase = Math.floor(rotation.value / 360) * 360;
    const targetRotation = currentBase + (extraSpins * 360) + (360 - targetCenterAngle);
    rotation.value = targetRotation;

    setTimeout(() => {
      spinning.value = false;
      prizeResult.value = { ...data.prize, msg: data.message };
      showResultModal.value = true;
      
      authStore.user.reppy_coins = data.new_coins;
      authStore.user.reppy_gems = data.new_gems;
      // Refresh cooldown/ticket state from the server (authoritative nextSpinAt).
      rouletteStore.checkStatus(true);

      if (data.prize.type !== 'nothing') {
        confetti({
          particleCount: 150,
          spread: 70,
          origin: { y: 0.6 },
          colors: confettiColors.value
        });
        notificationStore.notify(i18n.t('wheel_congrats'), 'success');
      }
    }, 4000);

  } catch (error) {
    spinning.value = false;
    notificationStore.notify(error.response?.data?.message || i18n.t('x_wheel_extra_error'), 'error');
  }
};

// The component stays mounted (only its content is v-if'd), so refresh the
// correct wheel's status each time the modal opens, and reset the visual state.
watch(() => props.show, (open) => {
  if (!open) return;
  prizeResult.value = null;
  showResultModal.value = false;
  if (isDaily.value) rouletteStore.checkDailyStatus();
  else rouletteStore.checkStatus();
});

onMounted(async () => {
  if (isDaily.value) rouletteStore.checkDailyStatus();
  else rouletteStore.checkStatus();
  cooldownTimer = setInterval(() => { now.value = Date.now(); }, 1000);
});

onUnmounted(() => {
  if (cooldownTimer) clearInterval(cooldownTimer);
});
</script>

<style scoped>
.clip-pointer {
  clip-path: polygon(50% 100%, 0 0, 100% 0);
}

.cubic-bezier-custom {
  transition-timing-function: cubic-bezier(0.1, 0, 0.2, 1);
}
</style>

