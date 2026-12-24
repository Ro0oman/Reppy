import { createRouter, createWebHistory } from 'vue-router'
import { useAuthStore } from './stores/auth'
import { useI18nStore } from './stores/i18n'
import { trackPageview } from './utils/analytics'
import { applySeo } from './utils/seoHead'
import { SEO_PAGES, canonicalRedirect, metaForPath } from './data/seoMeta'

// Lazy load components to optimize the landing performance
const Landing = () => import('./components/pages/Landing.vue')
const Dashboard = () => import('./components/pages/Dashboard.vue')
const BattleView = () => import('./components/pages/BattleView.vue')
const CampaignMapView = () => import('./components/pages/CampaignMapView.vue')
const NodeBattleView = () => import('./components/pages/NodeBattleView.vue')
const BestiaryView = () => import('./components/pages/BestiaryView.vue')
const AchievementsView = () => import('./components/pages/AchievementsView.vue')
const RoutinesView = () => import('./components/pages/RoutinesView.vue')
const Social = () => import('./components/pages/Social.vue')
const Shop = () => import('./components/pages/Shop.vue')
const Inventory = () => import('./components/pages/Inventory.vue')
const Profile = () => import('./components/pages/Profile.vue')
const Login = () => import('./components/pages/Login.vue')
const AdminPanel = () => import('./components/pages/AdminPanel.vue')
const Notifications = () => import('./components/pages/Notifications.vue')
const BlogList = () => import('./components/pages/BlogList.vue')
const Codex = () => import('./components/pages/Codex.vue')
const PvpBattleView = () => import('./components/pages/PvpBattleView.vue')
const Missions = () => import('./components/pages/Missions.vue')
const NotFound = () => import('./components/pages/NotFound.vue')
const LandingPage = () => import('./components/pages/LandingPage.vue')
const PublicProfile = () => import('./components/pages/PublicProfile.vue')

// Páginas públicas de producto: una ruta por entrada de seoMeta.js (slug español,
// con el inglés de alias). El título y la descripción también salen de ahí.
const landingRoutes = SEO_PAGES
  .filter((page) => page.key !== 'home' && page.key !== 'blog')
  .map((page) => ({
    path: page.slugs.es,
    alias: page.slugs.en,
    component: LandingPage,
    name: `seo-${page.key}`,
    props: { page: page.key }
  }))

export const routes = [
  // Redirección adaptativa de la raíz basada en detección de idioma
  {
    path: '/',
    redirect: () => {
      const i18n = useI18nStore();
      return `/${i18n.locale || 'es'}`;
    }
  },
  // Referral join link — /join?ref=CODE → login in signup mode preserving ref
  {
    path: '/join',
    redirect: (to) => {
      const i18n = useI18nStore();
      return { path: `/${i18n.locale || 'es'}/login`, query: { mode: 'signup', ref: to.query.ref } };
    }
  },
  {
    path: '/:lang(es|en)',
    children: [
      { 
        path: '', 
        component: Landing, 
        name: 'landing'
      },
      { 
        path: 'login', 
        component: Login, 
        name: 'login',
        meta: { title: 'Login | Reppy' }
      },
      {
        path: 'dashboard',
        component: Dashboard,
        name: 'dashboard',
        meta: { requiresAuth: true, titleKey: 'nav_dashboard' }
      },
      {
        path: 'rutinas',
        component: RoutinesView,
        name: 'routines',
        meta: { requiresAuth: true, titleKey: 'nav_routines' }
      },
      {
        path: 'batalla',
        component: BattleView,
        name: 'battle',
        meta: { requiresAuth: true, titleKey: 'nav_train' }
      },
      {
        path: 'campana',
        component: CampaignMapView,
        name: 'campaign-map',
        meta: { requiresAuth: true, titleKey: 'campaign_title' }
      },
      {
        path: 'campana/batalla',
        component: NodeBattleView,
        name: 'campaign-battle',
        meta: { requiresAuth: true, titleKey: 'campaign_title' }
      },
      {
        path: 'campana/bestiario',
        component: BestiaryView,
        name: 'campaign-bestiary',
        meta: { requiresAuth: true, titleKey: 'bestiary_title' }
      },
      {
        path: 'logros',
        component: AchievementsView,
        name: 'achievements',
        meta: { requiresAuth: true, titleKey: 'ach_title' }
      },
      { 
        path: 'social', 
        component: Social, 
        name: 'social'
      },
      { 
        path: 'shop', 
        component: Shop, 
        name: 'shop',
        meta: { requiresAuth: true, titleKey: 'nav_shop' }
      },
      { 
        path: 'codex', 
        component: Codex, 
        name: 'codex',
        meta: { requiresAuth: true, titleKey: 'nav_codex' }
      },
      { 
        path: 'inventory', 
        component: Inventory, 
        name: 'inventory',
        meta: { requiresAuth: true, titleKey: 'nav_inventory' }
      },
      { 
        path: 'profile/:userId?', 
        component: Profile, 
        name: 'profile', 
        props: true,
        meta: { titleKey: 'nav_profile' }
      },
      { 
        path: 'admin', 
        component: AdminPanel, 
        name: 'admin',
        meta: { requiresAuth: true, requiresAdmin: true, title: 'Admin Panel | Reppy' }
      },
      { 
        path: 'notifications', 
        component: Notifications, 
        name: 'notifications',
        meta: { requiresAuth: true, titleKey: 'notif_dropdown_title' }
      },
      { 
        path: 'pvp/:id', 
        component: PvpBattleView, 
        name: 'pvp',
        meta: { requiresAuth: true, titleKey: 'pvp_page_title' }
      },
      { 
        path: 'missions', 
        component: Missions, 
        name: 'missions',
        meta: { requiresAuth: true, titleKey: 'nav_missions' }
      },
      ...landingRoutes,
      { 
        path: 'blog', 
        component: BlogList, 
        name: 'blog-list'
      },
      {
        // Post consolidado en la guía pilar (nginx devuelve el 301 real para crawlers)
        path: 'blog/rutina-pike-pushups',
        redirect: to => `/${to.params.lang || 'es'}/blog/pike-push-ups-guia-definitiva`
      },
      {
        // URL huérfana indexada por Google (/en/blog/Manual) → guía real
        path: 'blog/Manual',
        redirect: to => `/${to.params.lang || 'es'}/blog/manual-inicio-calistenia`
      },
      {
        path: 'blog/:slug',
        component: () => import('./components/pages/BlogView.vue'),
        name: 'blog-post'
      },
      {
        path: 'atleta/:username',
        alias: 'athlete/:username',
        component: PublicProfile,
        name: 'public-profile',
        props: true,
        meta: { ownSeo: true }
      }
    ]
  },
  {
    path: '/:pathMatch(.*)*',
    component: NotFound,
    name: 'not-found',
    meta: { titleKey: 'not_found_title' }
  }
];

// Route Guards
export function setupRouterGuards(router) {
  router.beforeEach(async (to, from, next) => {
    const authStore = useAuthStore()
    const i18n = useI18nStore()
    
    // 0. Ruta sin idioma (/social, /contador-dominadas) → la misma con el idioma actual
    if (!to.params.lang && to.path !== '/') {
      const localized = `/${i18n.locale || 'es'}${to.path}`;
      if (router.resolve(localized).name !== 'not-found') {
        return next({ path: localized, query: to.query, hash: to.hash });
      }
    }

    // Páginas fusionadas y slugs del otro idioma (/es/pull-up-counter) → la URL buena.
    // nginx hace el mismo 301 para quien llega de fuera.
    const canonicalPath = canonicalRedirect(to.path);
    if (canonicalPath) {
      return next({ path: canonicalPath, query: to.query, hash: to.hash, replace: true });
    }

    // 1. Sync language from URL if present
    if (to.params.lang) {
      await i18n.setLocale(to.params.lang)
    }

    // 1b. El texto de un artículo se descarga antes de enseñarlo.
    const article = to.name === 'blog-post' ? await (await import('./blogPosts')).openArticle(to.params.slug, to.params.lang || 'es') : null;
    if (article?.redirect) return next({ path: article.redirect, replace: true });

    // 2. Metadatos. Solo se indexan las páginas de seoMeta.js y los artículos; los perfiles
    // públicos ponen los suyos (meta.ownSeo) cuando saben qué están enseñando.
    const currentLang = to.params.lang || i18n.locale || 'es'
    if (!to.meta.ownSeo) {
      const seo = article?.seo || metaForPath(to.path) || {
        title: to.meta.titleKey ? `${i18n.t(to.meta.titleKey)} | Reppy` : (to.meta.title || 'Reppy'),
        description: i18n.t('landing_hero_subtitle'),
        noindex: true
      };
      applySeo({ path: to.path, ...seo });
    }

    const isAuthenticated = authStore.isAuthenticated
    const needsAuth = to.meta.requiresAuth || (to.name === 'profile' && !to.params.userId)

    if (needsAuth && !isAuthenticated) {
      // `next`: tras entrar se vuelve a la página que se pedía (un aviso, un duelo…).
      next({ name: 'login', params: { lang: currentLang }, query: { next: to.fullPath } })
    } else if (to.name === 'landing' && isAuthenticated) {
      // Con sesión, la raíz abre Entrenar (decisión de producto, oct 2026): lo primero es registrar.
      next({ name: 'dashboard', params: { lang: currentLang } })
    } else if (to.name === 'login' && isAuthenticated) {
      // Fresh login / signup → Dashboard, where logging + onboarding live (activation).
      next({ name: 'dashboard', params: { lang: currentLang } })
    } else if (to.meta.requiresAdmin && (!authStore.user || !authStore.user.is_admin)) {
      next({ name: 'dashboard', params: { lang: currentLang } })
    } else {
      next()
    }
  })

  // GA4: una vista por navegación (incluida la primera). El tag de index.html va con
  // `send_page_view: false`, así que sin esto la SPA solo mediría la carga inicial.
  router.afterEach((to) => {
    trackPageview(to.fullPath);
  });

  // Handle dynamic import failures (chunk loading errors)
  router.onError((error) => {
    const errorMessages = [
      'Failed to fetch dynamically imported module',
      'Importing a module script failed',
      'error loading dynamically imported module'
    ];
    
    if (errorMessages.some(msg => error.message?.includes(msg))) {
      // Check if we already tried to reload recently to avoid infinite loops
      const lastReload = sessionStorage.getItem('last-chunk-error-reload');
      const now = Date.now();
      
      // If we reloaded less than 10 seconds ago, don't reload again to avoid infinite loops
      if (lastReload && (now - parseInt(lastReload)) < 10000) {
        console.error('Dynamic import failed repeatedly. Please check your connection.');
        return;
      }
      
      sessionStorage.setItem('last-chunk-error-reload', now.toString());
      
      // Show a small notification before reloading if possible, or just reload
      // Given we are in the router guard, we might not have easy access to the store here
      // but a simple reload is the most robust fix for this specific issue.
      window.location.reload();
    }
  });
}


