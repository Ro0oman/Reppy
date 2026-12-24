<template>
  <div class="min-h-screen bg-background selection:bg-primary/30 overflow-x-hidden flex flex-col items-center text-foreground relative">
    <!-- Navigation -->
    <nav class="w-full max-w-7xl px-6 py-8 flex items-center justify-between z-50 animate-in">
      <router-link :to="`/${i18n.locale}`" class="flex items-center gap-3 group">
        <div class="w-8 h-8 bg-primary rounded-xl flex items-center justify-center font-bold text-white shadow-lg shadow-primary/20 transition-transform group-hover:scale-110">R</div>
        <span class="text-xl font-black tracking-tight text-foreground  ">Reppy</span>
      </router-link>
    </nav>

    <!-- Main Content Area -->
    <main class="max-w-7xl w-full px-6 py-24 space-y-32">
      <h1 class="sr-only">{{ i18n.locale === 'es' ? 'Blog de Calistenia y Entrenamiento de Reppy' : 'Reppy Calisthenics and Training Blog' }}</h1>

      <!-- Hero Post -->
      <div v-if="featuredPost" class="animate-in">
        <router-link 
          :to="`/${i18n.locale}/blog/${postSlugFor(featuredPost, i18n.locale)}`"
          class="relative group block w-full aspect-[21/9] md:aspect-[3/1] rounded-2xl overflow-hidden border border-white/10 shadow-2xl bg-surface-dark/10"
        >
          <img
            :src="featuredPost.image"
            :alt="featuredPost.locales[i18n.locale]?.title || featuredPost.locales.en.title"
            class="w-full h-full object-cover transition-transform duration-1000 group-hover:scale-105"
            loading="eager"
            fetchpriority="high"
            width="1200"
            height="400"
            @load="loadedImages[featuredPost.slug] = true"
          />
          <div class="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-transparent"></div>
          <div class="absolute bottom-0 left-0 p-8 md:p-16 space-y-4 max-w-3xl">
            <div class="flex items-center gap-4">
              <span class="px-3 py-1 bg-primary text-xs font-black uppercase tracking-widest rounded-full">{{ categoryLabel(featuredPost.category) }}</span>
              <span class="text-[10px] font-bold text-white/60 uppercase tracking-widest">{{ i18n.locale === 'es' ? 'APRENDER' : 'LEARN' }}</span>
            </div>
            <h2 class="text-3xl md:text-6xl font-bold text-white tracking-tighter   leading-none group-hover:text-primary transition-colors">
              {{ featuredPost.locales[i18n.locale]?.title || featuredPost.locales.en.title }}
            </h2>
            <p class="text-lg text-white/70 font-medium line-clamp-2 max-w-xl">
              {{ featuredPost.locales[i18n.locale]?.excerpt || featuredPost.locales.en.excerpt }}
            </p>
          </div>
        </router-link>
      </div>

      <!-- Blog Grid -->
      <div v-if="gridPosts.length > 0" class="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-24">
        <template v-for="(post, index) in gridPosts" :key="post.slug">
          <!-- Inject Conversion Card in the middle of the first page -->
          <div v-if="currentPage === 1 && index === 2" class="col-span-full md:col-span-2 py-12">
            <div class="relative p-12 md:p-20 rounded-2xl overflow-hidden border border-white/10 bg-surface-dark/40 group">
              <div class="absolute inset-0 bg-primary/5 blur-[100px] -translate-x-1/2"></div>
              <div class="relative z-10 flex flex-col md:flex-row items-center justify-between gap-12">
                <div class="space-y-6 text-center md:text-left">
                  <h3 class="text-4xl md:text-6xl font-bold  tracking-tighter  leading-none">
                    {{ i18n.locale === 'es' ? '¿QUIERES MÁS FUERZA?' : 'WANT MORE STRENGTH?' }}
                  </h3>
                  <p class="text-xl text-muted font-medium max-w-md">
                    {{ i18n.locale === 'es' 
                        ? 'Entrena con misiones RPG, sube de nivel y compite con la comunidad.' 
                        : 'Train with RPG missions, level up, and compete with the community.' 
                    }}
                  </p>
                </div>
                <button @click="router.push(`/${i18n.locale}/login`)" class="btn-reppy !px-16 !py-5 !text-lg shadow-[0_20px_60px_hsl(var(--primary) / 0.3)] transform hover:scale-110 active:scale-95 transition-all">
                  {{ i18n.locale === 'es' ? 'JUGAR GRATIS' : 'PLAY FREE' }}
                </button>
              </div>
            </div>
          </div>

          <router-link 
            :to="`/${i18n.locale}/blog/${postSlugFor(post, i18n.locale)}`" 
            class="group space-y-8 animate-in"
          >
            <div class="relative aspect-video rounded-2xl overflow-hidden border border-white/5 bg-surface-dark/10 shadow-2xl">
              <img
                :src="post.image"
                :alt="post.locales[i18n.locale]?.title || post.locales.en.title"
                class="w-full h-full object-cover transition-all duration-1000 group-hover:scale-105"
                :class="loadedImages[post.slug] ? 'opacity-100' : 'opacity-0'"
                loading="lazy"
                width="800"
                height="450"
                @load="loadedImages[post.slug] = true"
              />
              <div class="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity"></div>
            </div>

            <div class="space-y-4 px-2">
              <div class="flex items-center gap-4 text-[10px] font-black uppercase tracking-[0.3em] text-primary">
                <span>{{ categoryLabel(post.category) }}</span>
                <span class="opacity-20">•</span>
                <span class="text-muted">{{ post.date }}</span>
              </div>
              <h3 class="text-3xl font-bold text-foreground group-hover:text-primary transition-colors leading-tight tracking-tight  ">
                {{ post.locales[i18n.locale]?.title || post.locales.en.title }}
              </h3>
              <p class="text-lg text-muted/60 leading-relaxed font-medium line-clamp-2">
                {{ post.locales[i18n.locale]?.excerpt || post.locales.en.excerpt }}
              </p>
              <div class="pt-4 flex items-center gap-2 text-xs font-black text-primary uppercase tracking-widest group-hover:gap-4 transition-all">
                {{ i18n.locale === 'es' ? 'APRENDER' : 'LEARN MORE' }}
                <ArrowRight class="w-4 h-4" />
              </div>
            </div>
          </router-link>
        </template>
      </div>

      <!-- Pagination -->
      <div v-if="totalPages > 1" class="pt-24 flex items-center justify-center gap-8">
        <button 
          @click="prevPage" :disabled="currentPage === 1"
          class="p-4 rounded-full border border-white/10 hover:bg-white/5 disabled:opacity-20 transition-all"
        >
          <ChevronLeft class="w-6 h-6" />
        </button>
        <span class="text-[10px] font-black tracking-[0.5em] text-muted uppercase">{{ i18n.t('blog_page_of', { page: currentPage, total: totalPages }) }}</span>
        <button 
          @click="nextPage" :disabled="currentPage === totalPages"
          class="p-4 rounded-full border border-white/10 hover:bg-white/5 disabled:opacity-20 transition-all"
        >
          <ChevronRight class="w-6 h-6" />
        </button>
      </div>

      <!-- Índice completo: el paginador son botones y un buscador no los pulsa -->
      <nav class="space-y-10" :aria-label="i18n.t('blog_all_title')">
        <h2 class="text-3xl font-bold tracking-tight md:text-4xl">{{ i18n.t('blog_all_title') }}</h2>
        <div class="grid grid-cols-1 gap-x-12 gap-y-10 md:grid-cols-2 lg:grid-cols-3">
          <section v-for="group in postsByCategory" :key="group.category" class="space-y-3">
            <h3 class="text-sm font-semibold text-primary">{{ categoryLabel(group.category) }}</h3>
            <ul class="space-y-2">
              <li v-for="p in group.posts" :key="p.slug">
                <router-link :to="blogMeta(p, i18n.locale).path" class="leading-snug text-muted transition-colors hover:text-foreground">{{ blogMeta(p, i18n.locale).heading }}</router-link>
              </li>
            </ul>
          </section>
        </div>
      </nav>

    </main>

    <!-- Final conversion section -->
    <section class="w-full py-32 border-t border-white/5 bg-surface-dark/5 text-center">
      <div class="max-w-4xl mx-auto px-6 space-y-6">
        <div class="space-y-6">
          <h2 class="text-5xl md:text-7xl font-bold  tracking-tighter  leading-none">
            {{ i18n.locale === 'es' ? 'EL PRÓXIMO HIT ES EL TUYO' : 'THE NEXT HIT IS YOURS' }}
          </h2>
          <p class="text-xl text-muted font-medium max-w-xl mx-auto">
            {{ i18n.locale === 'es' 
                ? 'Registra tu próxima sesión en Reppy: cada repetición sube a tu personaje y pega al jefe de la comunidad.' 
                : 'Log your next session in Reppy: every rep levels up your character and hits the community boss.' 
            }}
          </p>
        </div>
        <div class="flex flex-col sm:flex-row items-center justify-center gap-6">
          <button @click="router.push(`/${i18n.locale}/login`)" class="w-full sm:w-auto btn-reppy !px-16 !py-5 !text-lg">
            {{ i18n.locale === 'es' ? 'EMPEZAR AHORA' : 'START NOW' }}
          </button>
          <router-link :to="`/${i18n.locale}`" class="text-xs font-black uppercase tracking-widest text-muted hover:text-foreground transition-colors">
            {{ i18n.locale === 'es' ? 'VER LANDING' : 'VIEW LANDING' }}
          </router-link>
        </div>
      </div>
    </section>

    <!-- Sticky Bottom CTA (Mobile Only for Guests) -->
    <div v-if="!authStore.isAuthenticated" 
         class="md:hidden fixed bottom-6 left-4 right-4 z-[100] animate-in slide-in-from-bottom-20 duration-1000 delay-1000">
       <button @click="router.push(`/${i18n.locale}/login`)" class="w-full btn-reppy !py-5 shadow-[0_20px_50px_hsl(var(--primary) / 0.4)]">
         {{ i18n.t('start_free') }}
       </button>
    </div>

    <footer class="py-12 w-full flex flex-col items-center gap-8 opacity-40">
      <div class="text-[10px] font-black uppercase tracking-[0.5em] text-muted">REPPY ECOSYSTEM &copy; 2026</div>
    </footer>
  </div>
</template>

<script setup>
import { blogCategoryLabel } from '@/utils/blogCategory';
import { ref, computed, reactive, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { blogPosts } from '@/blogIndex';
import { postSlugFor } from '@/blogSlugs';
import { blogMeta } from '@/data/seoMeta';
import { useI18nStore } from '@/stores/i18n';
import { useAuthStore } from '@/stores/auth';
import { ChevronLeft, ChevronRight, ArrowRight } from 'lucide-vue-next';

const router = useRouter();
const i18n = useI18nStore();
const categoryLabel = (slug) => blogCategoryLabel(i18n, slug);
const authStore = useAuthStore();

const isRead = (slug) => {
  if (!authStore.user || !authStore.user.read_blogs) return false;
  return authStore.user.read_blogs.includes(slug);
};

const currentPage = ref(1);
const postsPerPage = 6;
const loadedImages = reactive({});

const handleImageError = (event, slug) => {
  loadedImages[slug] = true;
  event.target.src = 'https://images.unsplash.com/photo-1597452485669-2c7bb5fef90d?auto=format&fit=crop&w=800&q=60';
};

const sortedPosts = computed(() => {
  const now = new Date();
  const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  
  return blogPosts
    .filter(post => post.date <= todayStr)
    .sort((a, b) => {
      if (a.isPillar && !b.isPillar) return -1;
      if (!a.isPillar && b.isPillar) return 1;
      return new Date(b.date) - new Date(a.date);
    });
});

const postsByCategory = computed(() => {
  const groups = new Map();
  for (const p of sortedPosts.value) groups.set(p.category, [...(groups.get(p.category) || []), p]);
  return [...groups].map(([category, posts]) => ({ category, posts })).sort((a, b) => b.posts.length - a.posts.length);
});

const featuredPost = computed(() => sortedPosts.value[0]);

const gridPosts = computed(() => {
  const all = [...sortedPosts.value];
  if (all.length === 0) return [];
  
  // If we are on page 1, skip the first post (featured)
  if (currentPage.value === 1) {
    const remaining = all.slice(1);
    return remaining.slice(0, postsPerPage);
  } else {
    const start = (currentPage.value - 1) * postsPerPage;
    return all.slice(start, start + postsPerPage);
  }
});

const totalPages = computed(() => {
  if (sortedPosts.value.length <= 1) return 1;
  // Subtract the featured post from the count for the first page
  return Math.ceil((sortedPosts.value.length - 1) / postsPerPage);
});

const nextPage = () => {
  if (currentPage.value < totalPages.value) {
    currentPage.value++;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
};

const prevPage = () => {
  if (currentPage.value > 1) {
    currentPage.value--;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
};

onMounted(() => {
  window.scrollTo(0, 0);
});
</script>

<style scoped>
.animate-in { animation: fadeIn 0.8s cubic-bezier(0.16, 1, 0.3, 1) forwards; }
@keyframes fadeIn { from { opacity: 0; transform: translateY(30px); } to { opacity: 1; transform: translateY(0); } }
.bg-background { background-color: #0c0d0d; }
</style>
