<template>
  <div class="activity-card-container">
    <div 
      :id="'activity-' + activity.user_id + '-' + activity.date"
      class="social-card group relative flex flex-col transition-all duration-300"
      :class="[
        activity.post_background_css ? 'has-custom-bg' : 'bg-surface',
        highlighted ? 'ring-2 ring-primary-500/60' : 'border border-border',
        activity.has_crit ? 'is-critical' : ''
      ]"
    >
      <!-- Background Enhancement (Premium Effects) -->
      <div v-if="activity.post_background_css" class="absolute inset-0 pointer-events-none overflow-hidden rounded-[inherit] z-0">
        <div class="absolute inset-0 opacity-20" :class="activity.post_background_css">
          <!-- Matrix Rain Effect -->
          <template v-if="activity.post_background_css === 'post-bg-matrix'">
            <div v-for="i in 10" :key="i" class="matrix-column" :style="{ 
              left: (i * 10) + '%', 
              animationDelay: (i * 0.5) + 's',
              animationDuration: (1 + Math.random() * 2) + 's'
            }"></div>
          </template>
          
          <!-- Inferno Core Effect -->
          <template v-if="activity.post_background_css === 'post-bg-inferno'">
            <div v-for="i in 12" :key="i" class="ember" :style="{ 
              left: (Math.random() * 100) + '%', 
              animationDelay: (Math.random() * 4) + 's',
              animationDuration: (2 + Math.random() * 3) + 's'
            }"></div>
          </template>
        </div>
      </div>

      <!-- Feedback Popups -->
      <div class="absolute inset-x-0 top-1/4 pointer-events-none z-[60] flex justify-center">
         <TransitionGroup name="floating-data">
            <div v-for="fb in feedbacks" :key="fb.id" 
                 class="absolute text-[10px] font-black italic uppercase px-3 py-1 rounded-full border shadow-xl"
                 :class="fb.class">
               {{ fb.text }}
            </div>
         </TransitionGroup>
      </div>

      <!-- MAIN CONTENT AREA -->
      <div class="relative z-10 p-4 sm:p-6 flex flex-col">

        <!-- Quién y cuándo -->
        <div class="flex items-center justify-between gap-3">
          <button type="button" class="flex min-w-0 items-center gap-4 text-left" @click="$emit('viewProfile', activity.user_id)">
            <AvatarFrame :src="activity.avatar_url" :border-css="activity.border_css" :size="68" :prestige="activity.prestige_level || 0" />
            <span class="flex min-w-0 flex-col">
              <span class="flex items-center gap-1.5">
                <span class="truncate text-xl font-bold leading-tight text-foreground sm:text-2xl">{{ activity.user_name }}</span>
                <Crown v-if="activity.global_rank === 1" class="h-3.5 w-3.5 shrink-0" style="color: var(--os-gold)" />
                <span v-if="isDeveloper(activity.user_id)" class="rounded border border-border px-1 text-[10px] font-semibold text-muted">DEV</span>
                <PrestigeBadge v-if="activity.prestige_level > 0" :level="activity.prestige_level" />
              </span>
              <span v-if="activity.title_name" class="truncate text-sm font-semibold" style="color: var(--os-gold)">{{ activity.title_name }}</span>
              <span class="text-xs text-muted">
                {{ whenLabel }} · {{ i18n.t('comp_level_short') }} {{ activity.current_level }}<template v-if="activity.real_streak > 1"> · {{ streakLabel }}</template>
              </span>
            </span>
          </button>
          <button v-if="activity.user_id === authStore.user?.id" type="button"
                  class="action-btn ml-auto shrink-0 border border-border font-semibold" :aria-label="i18n.t('photo_add')" :title="i18n.t('photo_add')"
                  @click="editing = true">
            <Camera class="h-4 w-4" />
          </button>
          <button v-if="activity.user_id === authStore.user?.id" type="button"
                  class="action-btn shrink-0 border border-border font-semibold" :aria-label="i18n.t('workout_edit')"
                  @click="editing = true">
            <Pencil class="h-4 w-4" />
            <span class="hidden sm:inline">{{ i18n.t('workout_edit_short') }}</span>
          </button>
        </div>

        <div v-if="activity.title || activity.description" class="mt-4 space-y-1">
          <h3 v-if="activity.title" class="break-words text-lg font-semibold leading-snug text-foreground">{{ activity.title }}</h3>
          <p v-if="activity.description" class="text-sm leading-relaxed text-foreground/80">{{ activity.description }}</p>
        </div>

        <!-- Cifras de la sesión -->
        <dl class="mt-4 flex flex-wrap gap-x-8 gap-y-3 border-b border-border pb-4">
          <div v-for="stat in sessionStats" :key="stat.key">
            <dt class="text-xs text-muted">{{ stat.label }}</dt>
            <dd class="mt-0.5 flex items-center gap-1 text-base font-semibold tabular-nums" :class="stat.accent ? 'text-primary-500' : 'text-foreground'">
              <Trophy v-if="stat.key === 'records'" class="h-4 w-4" style="color: var(--os-gold)" />
              {{ stat.value }}
            </dd>
          </div>
        </dl>

        <PhotoCarousel v-if="activity.photos?.length" :key="activity.photos.length" :photos="activity.photos" />

        <!-- Ejercicios -->
        <ul class="mt-2">
          <li v-for="ex in visibleExercises" :key="ex.exercise_type" class="flex items-center gap-3 py-2">
            <ExerciseSigil :exercise="ex" />
            <div class="min-w-0 flex-1">
              <p class="truncate text-sm text-foreground">
                <span class="font-semibold tabular-nums">{{ exerciseAmount(ex) }}</span>
                {{ exerciseLabel(ex) }}
              </p>
              <p v-if="Number(ex.added_weight) > 0 || ex.active_multiplier > 1 || showDetails" class="text-xs text-muted tabular-nums">
                <span v-if="Number(ex.added_weight) > 0">{{ i18n.t('feed_ballast', { kg: formatNumber(ex.added_weight) }) }}</span>
                <span v-if="ex.active_multiplier > 1" class="ml-2 text-primary-500">x{{ ex.active_multiplier }}</span>
                <span v-if="showDetails" class="ml-2">{{ formatNumber(ex.boss_damage || 0) }} {{ i18n.t('ui_dmg') }} · +{{ Math.ceil(exerciseEffectiveCount(ex) / 5) }} {{ getAttributeName(ex.exercise_type) }}</span>
              </p>
            </div>
            <Trophy v-if="ex.is_pr" class="h-4 w-4 shrink-0" style="color: var(--os-gold)" :aria-label="i18n.t('feed_record_badge')" />
          </li>
        </ul>
        <div class="flex items-center justify-between gap-3">
          <button v-if="exerciseList.length > 3" type="button" class="py-1 text-sm text-muted hover:text-foreground" @click="showAllExercises = !showAllExercises">
            {{ showAllExercises ? i18n.t('feed_less_exercises') : i18n.t('feed_more_exercises', { count: exerciseList.length - 3 }) }}
          </button>
          <button type="button" class="ml-auto flex items-center gap-1 py-1 text-sm text-muted hover:text-foreground" :aria-expanded="showDetails" @click="showDetails = !showDetails">
            {{ i18n.t('feed_details') }}
            <ChevronRight class="h-3.5 w-3.5 transition-transform" :class="showDetails ? 'rotate-90' : ''" />
          </button>
        </div>

        <!-- Detalles: músculos, rangos, rival y equipo -->
        <div v-if="showDetails" class="mt-3 space-y-5 border-t border-border pt-4">
          <BodyMuscleMap v-if="hasMuscleData" :activation="muscleActivation" />

          <div v-if="rankingBadges.length || xpGains.length" class="flex flex-wrap gap-2">
            <span v-for="badge in rankingBadges" :key="badge.text" class="detail-chip">
              <component :is="badge.icon" class="h-3 w-3" /> {{ badge.text }}
            </span>
            <span v-for="xp in xpGains" :key="xp.stat" class="detail-chip">+{{ xp.amount }} {{ i18n.t('ui_xp') }} {{ xp.stat }}</span>
          </div>

          <p v-if="activity.next_rank_rival" class="flex items-center gap-2 text-xs text-muted">
            <Swords class="h-3.5 w-3.5 shrink-0" />
            {{ i18n.t('ui_objective') }}: {{ i18n.t('ui_surpassing_rival', { name: activity.next_rank_rival.name, reps: activity.next_rank_rival.reps_diff }) }}
          </p>

          <div class="space-y-2">
            <p class="text-xs text-muted">{{ i18n.t('ui_loadout_active') }}</p>
            <div class="flex flex-wrap gap-2">
              <div v-for="(item, slot) in activity.equipment" :key="slot"
                   class="relative flex h-10 w-10 cursor-pointer items-center justify-center rounded-md border bg-tactical"
                   :class="item?.name ? getRarityClass(item.rarity, 'border') : 'border-dashed border-border opacity-30'"
                   :title="item?.name"
                   @click="item?.name ? openItemDetails(item) : null">
                <component :is="getSlotIcon(slot)" class="h-5 w-5" :class="item?.name ? getRarityClass(item.rarity) : ''" />
              </div>
            </div>
          </div>
        </div>

        <!-- Acciones -->
        <div class="mt-3 flex items-center gap-1 border-t border-border pt-3">
          <button type="button" class="action-btn" :class="activity.user_has_liked ? '!text-primary-500' : ''" :aria-pressed="!!activity.user_has_liked" @click="toggleLike">
            <BicepsFlexed class="h-5 w-5" :class="{ 'fill-current': activity.user_has_liked }" />
            <span class="tabular-nums">{{ activity.like_count }}</span>
          </button>
          <button type="button" class="action-btn" :aria-expanded="showComments" @click="showComments = !showComments">
            <MessageSquare class="h-5 w-5" />
            <span class="tabular-nums">{{ activity.comment_count }}</span>
          </button>
          <button type="button" class="action-btn" :aria-label="i18n.t('ui_share')" :title="i18n.t('ui_share')" @click="sharePost">
            <Share2 class="h-5 w-5" />
          </button>
          <button v-if="activity.user_id !== authStore.user?.id" type="button" class="action-btn ml-auto" @click="challengeUser">
            <Swords class="h-5 w-5" />
            <span>{{ i18n.t('ui_challenge') }}</span>
          </button>
        </div>

        <!-- Comentarios -->
        <div v-if="showComments && comments.length" class="custom-scrollbar mt-2 max-h-48 space-y-3 overflow-y-auto">
          <div v-for="comment in comments" :key="comment.id" class="flex items-start gap-2">
            <AvatarFrame :src="comment.avatar_url" :size="24" class="shrink-0" />
            <p class="min-w-0 flex-1 text-sm leading-snug text-foreground/90">
              <span class="mr-1 font-semibold text-foreground">{{ comment.user_name }}</span>{{ comment.content }}
            </p>
          </div>
        </div>
        <p v-else-if="latestComment" class="mt-2 truncate text-sm text-muted">
          <span class="mr-1 font-semibold text-foreground">{{ latestComment.user_name }}</span>{{ latestComment.content }}
        </p>

        <div v-if="authStore.isAuthenticated" class="mt-3 flex items-center gap-3">
          <AvatarFrame :src="authStore.user?.avatar_url" :size="32" class="shrink-0" />
          <input v-model="commentText" :placeholder="i18n.t('ui_comment_placeholder')" :aria-label="i18n.t('ui_comment_placeholder')"
                 class="h-10 min-w-0 flex-1 rounded-md border border-border bg-foreground/[0.04] px-3 text-sm text-foreground outline-none focus:border-primary-500/60"
                 @keyup.enter="submitComment" />
          <button type="button" class="shrink-0 text-sm font-semibold text-primary-500 disabled:text-muted disabled:opacity-60" :disabled="!commentText.trim() || submittingComment" @click="submitComment">
            {{ i18n.t('feed_publish') }}
          </button>
        </div>
      </div>
    </div>

    <EditWorkoutModal v-if="editing" :activity="activity" :label-for="exerciseLabel" @close="editing = false" />

    <!-- Teleport to body to keep the modal outside of card's overflow -->
    <Teleport to="body">
      <Transition name="modal-fade">
        <div v-if="showItemModal && selectedItem" class="fixed inset-0 z-[1000] flex items-center justify-center p-4">
          <!-- Backdrop -->
          <div class="cursor-pointer absolute inset-0 bg-black/90" @click="showItemModal = false"></div>
          
          <!-- Modal Content -->
          <div class="relative w-full max-w-xl bg-[#0a0a0a] border border-white/10 rounded-[32px] overflow-hidden shadow-[0_30px_100px_rgba(0,0,0,0.9)] animate-modal-in flex flex-col max-h-[90vh]">
            
            <!-- Modal Header -->
            <div class="p-6 md:p-8 pb-4 flex items-center justify-between shrink-0 relative z-10">
              <div class="flex items-center gap-4">
                <div class="p-3 bg-primary-500/10 rounded-2xl border border-primary-500/20">
                  <Package class="w-5 h-5 text-primary-500" />
                </div>
                <div>
                  <p class="text-xs font-black text-primary-500 uppercase tracking-[0.3em] leading-none mb-1.5">{{ i18n.t('inv_artifact_detail') }}</p>
                  <h3 class="text-2xl sm:text-3xl font-bold text-white   tracking-tighter leading-none">{{ selectedItem.name }}</h3>
                </div>
              </div>
              <button @click="showItemModal = false" class="p-3 bg-white/5 hover:bg-white/10 rounded-2xl border border-white/10 transition-all">
                <X class="w-5 h-5 text-muted" />
              </button>
            </div>

            <!-- Modal Body (Scrollable) -->
            <div class="p-6 md:p-8 pt-0 space-y-8 flex-1 overflow-y-auto no-scrollbar relative z-10">
              
              <!-- Loading State -->
              <div v-if="loadingItem" class="py-20 flex flex-col items-center justify-center gap-4">
                <div class="w-10 h-10 border-4 border-primary-500/20 border-t-primary-500 rounded-full animate-spin"></div>
                <p class="text-xs font-medium text-muted">{{ i18n.locale === 'es' ? 'Cargando...' : 'Loading...' }}</p>
              </div>

              <template v-else>
                <!-- Visual Preview Area -->
                <div class="aspect-video bg-black/40 rounded-[22px] border border-white/5 flex items-center justify-center relative overflow-hidden group shadow-inner">
                   <!-- Background Glow -->
                   <div class="absolute inset-0 opacity-10 pointer-events-none" :class="getRarityClass(selectedItem.rarity).split(' ')[0].replace('text-', 'bg-')"></div>
                   
                   <div class="transform group-hover:scale-110 transition-transform duration-1000">
                      <ItemIcon v-if="['head', 'weapon', 'armor', 'boots'].includes(selectedItem.type)" :name="selectedItem.svg_key" :type="selectedItem.type" class-name="w-24 h-24 sm:w-32 sm:h-32 text-primary-500 drop-shadow-2xl" />
                      <FlaskConical v-else-if="selectedItem.type === 'consumable'" class="w-24 h-24 sm:w-32 sm:h-32 text-primary-500 animate-pulse drop-shadow-2xl" />
                      <div v-else-if="selectedItem.type === 'title'" class="text-xl sm:text-4xl font-bold   tracking-tighter text-center px-6 leading-tight" :class="selectedItem.css_value">{{ selectedItem.name }}</div>
                      <AvatarFrame v-else-if="selectedItem.type === 'border'" :src="activity.avatar_url" :border-css="selectedItem.css_value" :size="windowWidth < 640 ? 120 : 180" />
                      <div v-else-if="selectedItem.type === 'background' || selectedItem.type === 'post_background'" class="w-40 h-40 sm:w-56 sm:h-56 rounded-[22px] overflow-hidden border border-white/10 relative shadow-2xl">
                         <BackgroundEffect v-if="selectedItem.type === 'background'" :background-css="selectedItem.css_value" is-preview class="!absolute !inset-0 !w-full !h-full" />
                         <div v-else :class="selectedItem.css_value" class="absolute inset-0"></div>
                      </div>
                      <ChestIcon v-else class-name="w-24 h-24 text-primary-500" />
                   </div>
                </div>

                <!-- Info & Stats -->
                <div class="space-y-6">
                  <div v-if="selectedItem.description" class="p-6 bg-white/5 rounded-[22px] border border-white/5">
                    <p class="text-xs font-black text-muted uppercase tracking-[0.2em] mb-2 opacity-60">{{ i18n.t('inv_artifact_description') }}</p>
                    <p class="text-sm font-bold text-zinc-300 leading-relaxed">{{ selectedItem.description }}</p>
                  </div>

                  <div v-if="selectedItem.stats && Object.keys(selectedItem.stats).length > 0" class="space-y-4">
                     <h4 class="text-xs font-black text-muted uppercase tracking-[0.3em] flex items-center gap-3">
                       {{ i18n.t('shop_combat_analysis') }}
                       <div class="h-px flex-1 bg-white/5"></div>
                     </h4>
                     <div class="grid grid-cols-2 gap-4">
                      <div v-for="(val, key) in selectedItem.stats" :key="key" class="p-4 bg-white/5 rounded-2xl border border-white/5 flex flex-col gap-1">
                        <p class="text-[10px] font-black text-primary-500/60 uppercase tracking-widest">{{ statLabels[key] || key.replace('_', ' ') }}</p>
                        <p class="text-xl font-black text-white italic tabular-nums">
                          {{ key === 'multiplier' ? 'x' : '+' }}{{ val }}{{ key.includes('percent') || key.includes('chance') ? '%' : '' }}
                        </p>
                      </div>
                    </div>
                  </div>

                  <!-- Rarity Section -->
                  <div class="flex items-center justify-between p-6 bg-white/5 rounded-[22px] border border-white/5">
                    <div class="flex items-center gap-3">
                      <Sparkles class="w-4 h-4 text-muted" />
                      <span class="text-[10px] font-black text-muted uppercase tracking-widest">{{ i18n.t('inv_artifact_rarity') }}</span>
                    </div>
                    <span class="px-4 py-1.5 rounded-xl border text-[10px] font-black uppercase tracking-widest shadow-lg" :class="getRarityClass(selectedItem.rarity)">
                      {{ getRarityLabel(selectedItem.rarity) }}
                    </span>
                  </div>
                </div>
              </template>
            </div>

            <!-- Modal Footer -->
            <div class="p-6 md:p-8 bg-black/60 border-t border-white/10 shrink-0 relative z-10">
              <button @click="showItemModal = false" class="w-full py-5 bg-white/5 hover:bg-white/10 border border-white/10 rounded-[22px] text-[10px] font-black uppercase tracking-widest text-zinc-400 transition-all active:scale-95">
                {{ i18n.t('inv_close') }}
              </button>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>

<script setup>
import { logInfo } from '@/utils/logger';
import { ref, computed, watch, onMounted, onUnmounted } from 'vue';
import { useAuthStore } from '@/stores/auth';
import { useI18nStore } from '@/stores/i18n';
import AvatarFrame from '@/components/ui/AvatarFrame.vue';
import PrestigeBadge from '@/components/ui/PrestigeBadge.vue';
import { 
    BicepsFlexed, MessageSquare, Share2,
    Swords, ChevronRight, Trophy,
    Crown, Scan, Shield, Sword, Footprints,
    Camera, Medal, Pencil, X, FlaskConical, Sparkles,
    Package
} from 'lucide-vue-next';
import axios from 'axios';
import { useNotificationStore } from '@/stores/notification';
import { useRouter } from 'vue-router';
import ItemIcon from '@/components/ui/ItemIcon.vue';
import BackgroundEffect from '@/components/system/BackgroundEffect.vue';
import ChestIcon from '@/components/ui/ChestIcon.vue';
import BodyMuscleMap from '@/components/training/BodyMuscleMap.vue';
import ExerciseSigil from '@/components/training/ExerciseSigil.vue';
import PhotoCarousel from '@/components/social/PhotoCarousel.vue';
import EditWorkoutModal from '@/components/training/EditWorkoutModal.vue';
import { formatDuration, workoutSeconds } from '@/utils/duration';
import { isDeveloper } from '@/utils/developers';
import { aggregateMuscleActivation } from '@/utils/muscleMap';
import { buildMuscleShareImage } from '@/composables/useMuscleShare';
import { rarityBorderClass, rarityCssClass, rarityLabel as rarityLabelUtil } from '@/utils/rarity';

const props = defineProps({
    activity: { type: Object, required: true },
    highlighted: { type: Boolean, default: false }
});

const muscleActivation = computed(() => aggregateMuscleActivation(props.activity.exercises));
const hasMuscleData = computed(() => Object.keys(muscleActivation.value).length > 0);

const emit = defineEmits(['toggleLike', 'viewProfile', 'commentAdded', 'compare', 'challenge']);

const authStore = useAuthStore();
const i18n = useI18nStore();
const notificationStore = useNotificationStore();
const router = useRouter();

const windowWidth = ref(typeof window !== 'undefined' ? window.innerWidth : 1200);
const handleResize = () => { windowWidth.value = window.innerWidth; };
onMounted(() => { window.addEventListener('resize', handleResize); });
onUnmounted(() => { window.removeEventListener('resize', handleResize); });

const showComments = ref(false);
const commentText = ref('');
const comments = ref([]);
const loadingComments = ref(false);
const feedbacks = ref([]);
const showDetails = ref(false);
const showAllExercises = ref(false);
const editing = ref(false);
const showItemModal = ref(false);
const selectedItem = ref(null);
const loadingItem = ref(false);
const submittingComment = ref(false);

const statLabels = {
  str: i18n.t('stat_name_str'),
  pwr: i18n.t('stat_name_pwr'),
  end: i18n.t('stat_name_end'),
  agi: i18n.t('stat_name_agi'),
  vig: i18n.t('stat_name_vig'),
  dex: i18n.t('stat_name_dex'),
  int: i18n.t('stat_name_int'),
  fth: i18n.t('stat_name_fth'),
  cha: i18n.t('stat_name_cha'),
  multiplier: i18n.t('stat_name_multiplier'),
  crit_chance: i18n.t('stat_name_crit_chance'),
  crit_damage: i18n.t('stat_name_crit_damage'),
  duration: i18n.t('stat_name_duration'),
};

const openItemDetails = async (item) => {
  if (!item || !item.name) return;
  
  // Set data immediately. With the new feed backend, this should already contain stats and description.
  selectedItem.value = { ...item };
  showItemModal.value = true;
  
  // Only fetch if we're missing crucial info (like description or stats)
  if (!item.description || !item.stats) {
    loadingItem.value = true;
    try {
      const itemId = item.id || item.item_id;
      if (itemId) {
        const res = await axios.get(`/api/shop/item/${itemId}`);
        selectedItem.value = res.data;
      }
    } catch (e) {
      console.error('Error fetching full item details:', e);
    } finally {
      loadingItem.value = false;
    }
  } else {
    loadingItem.value = false;
  }
};

const getRarityLabel = (rarity) => rarityLabelUtil(rarity);

const whenLabel = computed(() => {
    const date = new Date(props.activity.created_at || props.activity.date);
    if (Number.isNaN(date.getTime())) return '';
    const locale = i18n.locale === 'es' ? 'es-ES' : 'en-GB';
    const time = date.toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit' });
    const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    const days = Math.round((startOfDay(new Date()) - startOfDay(date)) / 86400000);
    if (days === 0) return i18n.t('feed_today_at', { time });
    if (days === 1) return i18n.t('feed_yesterday_at', { time });
    return date.toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' });
});

const formatNumber = (n) => Number(n || 0).toLocaleString(i18n.locale === 'es' ? 'es-ES' : 'en-GB', { maximumFractionDigits: 1 });

const exerciseList = computed(() => props.activity.exercises || []);
const visibleExercises = computed(() => showAllExercises.value || showDetails.value ? exerciseList.value : exerciseList.value.slice(0, 3));

const exerciseAmount = (ex) => ex.unit === 'seconds' ? `${formatDuration(ex.count)} ·` : `${formatNumber(ex.count)} ${i18n.t('ui_reps').toLowerCase()} ·`;

const sessionStats = computed(() => {
    const a = props.activity;
    const volume = exerciseList.value.reduce((sum, ex) => sum + (ex.unit === 'seconds' ? 0 : Number(ex.count || 0) * Number(ex.added_weight || 0)), 0);
    const records = exerciseList.value.filter(ex => ex.is_pr).length;
    return [
        // «≈» cuando parte de la duración sale de estimar repeticiones.
        exerciseList.value.length && { key: 'duration', label: i18n.t('feed_duration'), value: `${exerciseList.value.some(ex => ex.unit !== 'seconds') ? '≈ ' : ''}${formatDuration(workoutSeconds(exerciseList.value))}` },
        Number(a.total_reps_today) > 0 && { key: 'reps', label: i18n.t('session_reps'), value: formatNumber(a.total_reps_today) },
        volume > 0 && { key: 'volume', label: i18n.t('feed_volume'), value: `${formatNumber(Math.round(volume))} kg` },
        Number(a.total_damage_today) > 0 && { key: 'damage', label: i18n.t('ui_dmg'), value: formatNumber(a.total_damage_today), accent: true },
        records > 0 && { key: 'records', label: i18n.t('feed_records'), value: records },
    ].filter(Boolean);
});

const sharePost = async () => {
  const text = i18n.locale === 'es'
    ? `Mira este entrenamiento de ${props.activity.user_name} en Reppy!`
    : `Check out this training by ${props.activity.user_name} on Reppy!`;
  const url = `${window.location.origin}/${i18n.locale}/social?user=${props.activity.user_id}&date=${props.activity.date}`;
  // Many targets drop the `url` field when a file is attached, so fold the link
  // into the text too — that way the exact-workout link always travels along.
  const textWithLink = `${text} ${url}`;

  // Try to attach a rendered image of the worked-muscle map.
  let file = null;
  try {
    file = await buildMuscleShareImage(props.activity, i18n.locale);
  } catch (e) { logInfo('Muscle image failed', e); }

  if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'Reppy', text: textWithLink, url });
      return;
    } catch (e) {
      if (e?.name === 'AbortError') return;
      logInfo('File share failed', e);
    }
  }

  if (navigator.share) {
    try {
      await navigator.share({ title: 'Reppy Activity', text, url });
      return;
    } catch (e) {
      if (e?.name === 'AbortError') return;
      logInfo('Share failed', e);
    }
  }

  // No share targets: download the image (if any) and copy the link.
  if (file) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(file);
    a.download = file.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(a.href);
  }
  try {
    await navigator.clipboard.writeText(`${text} ${url}`);
    // Make the silent download explicit so the user knows an image was saved.
    const copiedMsg = i18n.t('ui_link_copied') || (i18n.locale === 'es' ? 'Enlace copiado' : 'Link copied');
    notificationStore.addNotification({
      type: 'success',
      message: file
        ? (i18n.locale === 'es' ? `Imagen descargada · ${copiedMsg}` : `Image downloaded · ${copiedMsg}`)
        : copiedMsg,
    });
  } catch (e) { logInfo('Copy failed', e); }
};

const calculateStatLevel = (xp) => {
    if (!xp) return 1;
    return Math.floor(Math.sqrt(xp / 50)) + 1;
};

const xpGains = computed(() => {
    const gains = [];
    if (!props.activity.exercises) return gains;
    
    const stats = { str: 0, end: 0, agi: 0 };
    props.activity.exercises.forEach(ex => {
        const stat = getAttributeName(ex.exercise_type).toLowerCase();
        stats[stat] += Math.ceil(ex.count / 5);
    });
    
    Object.entries(stats).forEach(([stat, amount]) => {
        if (amount > 0) gains.push({ stat: stat.toUpperCase(), amount });
    });
    return gains;
});

const rankingBadges = computed(() => {
    const badges = [];
    if (props.activity.global_rank) {
        badges.push({
            icon: Trophy,
            text: i18n.t('ui_rank_global', { rank: props.activity.global_rank }),
            class: 'bg-amber-500/10 text-amber-500 border-amber-500/20'
        });
    }
    if (props.activity.exercise_ranks) {
        props.activity.exercise_ranks.forEach(r => {
            if (badges.length < 3) {
                badges.push({
                    icon: Medal,
                    text: i18n.t('ui_rank_exercise', { rank: r.rank, exercise: i18n.t(r.exercise_type) }),
                    class: 'bg-primary-500/10 text-primary-500 border-primary-500/20'
                });
            }
        });
    }
    return badges;
});

const streakLabel = computed(() => {
    const days = Number(props.activity.real_streak) || 0;
    const label = i18n.locale === 'es' ? 'dias de racha' : 'day streak';
    return `${days} ${label}`;
});

const latestComment = computed(() => {
    if (comments.value.length > 0) return comments.value[0];
    return null;
});

// Human-readable exercise name. Never leak a raw `hevy_<templateId>` slug from
// unmapped Hevy imports (issue #294) — show a generic label instead.
const exerciseLabel = (ex) => {
    const looksLikeHevySlug = (s) => typeof s === 'string' && /^hevy_/i.test(s);
    const tk = ex.title_key;
    if (tk && !looksLikeHevySlug(tk)) return tk.startsWith('ex_') ? i18n.t(tk) : tk;
    if (looksLikeHevySlug(tk) || looksLikeHevySlug(ex.exercise_type)) return i18n.t('ex_imported_generic');
    return i18n.t(ex.exercise_type) || ex.exercise_type;
};

const getAttributeName = (type) => {
    const types = {
        pullups: 'STR', chinups: 'STR', weighted_pullups: 'STR', muscleups: 'STR',
        pushups: 'END', squats: 'END', lunges: 'END',
        dips: 'AGI', handstand: 'AGI', legraises: 'AGI'
    };
    return types[type] || 'STR';
};

const exerciseEffectiveCount = (exercise) => {
    const count = Number(exercise?.count || 0);
    return exercise?.unit === 'seconds' ? Math.max(0, Math.round(count / 10)) : count;
};

const getSlotIcon = (slot) => {
    switch(slot) {
        case 'head': return Crown;
        case 'weapon': return Sword;
        case 'armor': return Shield;
        case 'boots': return Footprints;
        default: return Scan;
    }
};

// Antes sólo miraba 'epic' (nunca 'especial'), así que la mayoría de los items
// especiales del feed se pintaban con el estilo de común.
const getRarityClass = (rarity, part = 'text') =>
    part === 'border' ? rarityBorderClass(rarity) : rarityCssClass(rarity);

const addFeedback = (text, type = 'xp') => {
  const id = Date.now();
  const cls = type === 'coins' ? 'bg-amber-500/20 border-amber-500/50 text-amber-500' : 'bg-primary-500/20 border-primary-500/50 text-primary-500';
  feedbacks.value.push({ id, text, class: cls });
  setTimeout(() => {
    feedbacks.value = feedbacks.value.filter(f => f.id !== id);
  }, 1000);
};

const toggleLike = () => {
  if (!authStore.isAuthenticated) {
    promptLogin();
    return;
  }
  if (navigator.vibrate) navigator.vibrate(8);
  if (!props.activity.user_has_liked) addFeedback('+5 CRÉDITOS', 'coins');
  emit('toggleLike');
};

const promptLogin = () => {
  router.push({ name: 'login', params: { lang: i18n.locale } });
};

const challengeUser = () => {
  if (!authStore.isAuthenticated) {
    promptLogin();
    return;
  }
  emit('challenge', props.activity);
};

const submitComment = async () => {
    if (!authStore.isAuthenticated) {
        promptLogin();
        return;
    }
    if (!commentText.value.trim() || submittingComment.value) return;
    submittingComment.value = true;
    try {
        const res = await axios.post('/api/social-feed/comment', {
            targetUserId: props.activity.user_id,
            date: props.activity.date,
            content: commentText.value
        });
        
        // Prevent local duplication if fetchComments is about to run or has run
        const isDuplicate = comments.value.some(c => c.id === res.data.id);
        if (!isDuplicate) {
            comments.value.push(res.data); // Use push to add at the end, or unshift if you want newest first
        }
        
        commentText.value = '';
        props.activity.comment_count = (Number(props.activity.comment_count) || 0) + 1;
        addFeedback('+20 XP CARISMA', 'xp');
        authStore.fetchProfile();
        emit('commentAdded');
    } catch (e) {
        console.error('Error adding comment:', e);
    } finally {
        submittingComment.value = false;
    }
};

const fetchComments = async () => {
    if (!props.activity.summary_id) return;
    loadingComments.value = true;
    try {
        const res = await axios.get(`/api/social-feed/comments/${props.activity.summary_id}`);
        comments.value = res.data;
    } catch (e) { console.error('Error:', e); }
    finally { loadingComments.value = false; }
};

watch(showComments, (val) => {
    if (val && comments.value.length === 0) fetchComments();
});

// Vista previa del último comentario (solo si hay alguno)
onMounted(() => {
    if (Number(props.activity.comment_count) > 0) fetchComments();
});
</script>

<style scoped>
.action-btn {
  display: flex;
  min-height: 40px;
  align-items: center;
  gap: 0.4rem;
  border-radius: var(--os-radius);
  padding: 0 0.7rem;
  font-size: 0.875rem;
  color: hsl(var(--muted));
}
.action-btn:hover { background: hsla(var(--foreground) / 0.05); color: hsl(var(--foreground)); }

.detail-chip {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  border-radius: var(--os-radius);
  border: 1px solid var(--os-line-strong);
  padding: 0.25rem 0.5rem;
  font-size: 0.75rem;
  color: hsl(var(--muted));
}

.social-card {
  border-radius: var(--os-radius-card);
  overflow: hidden;
  position: relative;
}

.is-critical {
  border-color: rgba(245, 158, 11, 0.4) !important;
}

.floating-data-enter-active {
  animation: float-up-fade 1s cubic-bezier(0.165, 0.84, 0.44, 1) forwards;
}

@keyframes float-up-fade {
  0% { transform: translateY(0); opacity: 0; }
  20% { opacity: 1; }
  100% { transform: translateY(-60px); opacity: 0; }
}

.custom-scrollbar::-webkit-scrollbar { width: 3px; }
.custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
.custom-scrollbar::-webkit-scrollbar-thumb { background: hsla(var(--muted) / 0.1); border-radius: 10px; }

/* Acotado a .social-card: App.vue también pone `has-custom-bg` en el contenedor
   raíz cuando el perfil tiene fondo, y sin esto el texto de TODAS las tarjetas
   del feed se volvía blanco sobre fondo claro. */
.social-card.has-custom-bg {
  background: rgba(0, 0, 0, 0.9) !important;
  color: white !important;
}

.social-card.has-custom-bg .text-foreground,
.social-card.has-custom-bg [class*="text-foreground/"] {
  color: white !important;
}

.social-card.has-custom-bg .text-muted,
.social-card.has-custom-bg [class*="text-muted/"] {
  color: rgba(255, 255, 255, 0.6) !important;
}

.social-card.has-custom-bg .text-primary-500 {
  color: hsl(var(--primary)) !important;
}
</style>
