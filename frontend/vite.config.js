import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import fs from 'fs'
import path from 'path'
import blogArticles from './scripts/blog/plugin.js'
import { SEO_PAGES, blogMeta, pathFor } from './src/data/seoMeta.js'
import { loadAthletes } from './scripts/athletes.js'

const apiProxyTarget = process.env.VITE_API_PROXY_TARGET || 'http://127.0.0.1:5001';

// https://vite.dev/config/
export default defineConfig({
  plugins: [vue(), blogArticles(path.resolve(__dirname, 'src/blogPosts.json'))],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  css: {
    postcss: './postcss.config.cjs',
    transformer: 'postcss',
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (id.includes('vue') || id.includes('pinia')) return 'vendor-vue';
            if (id.includes('lucide') || id.includes('confetti')) return 'vendor-ui';
            // pusher-js aparte: `stores/socket.js` lo importa en diferido, pero si
            // cae en `vendor` (que precargan todas las páginas) el split no sirve
            // de nada y la landing pública se baja el realtime igualmente.
            if (id.includes('pusher-js')) return 'vendor-pusher';
            return 'vendor';
          }
        }
      }
    },
    chunkSizeWarningLimit: 1000,
    cssCodeSplit: true,
  },
  esbuild: {
    drop: ['console', 'debugger'],
  },
  server: {
    proxy: {
      '/api': {
        target: apiProxyTarget,
        changeOrigin: true
      }
    }
  },
  ssgOptions: {
    script: 'async',
    formatting: 'minify',
    async includedRoutes() {
      const posts = JSON.parse(fs.readFileSync('./src/blogPosts.json', 'utf8'));
      const athletes = await loadAthletes();
      // PublicProfile.vue los lee de aquí al prerenderizar (mismo proceso de node).
      globalThis.__SSG_ATHLETES__ = Object.fromEntries(athletes.map(a => [a.username, a]));

      // La raíz (/) no se prerenderiza: nginx la redirige a /es o /en, y así
      // dist/index.html se queda como carcasa vacía para las rutas de la app (.boot).
      return ['es', 'en'].flatMap(lang => [
        ...SEO_PAGES.map(page => pathFor(page.key, lang)),
        `/${lang}/social`,
        ...posts.filter(post => post.slug).map(post => blogMeta(post, lang).path),
        ...athletes.map(a => `/${lang === 'en' ? 'en/athlete' : 'es/atleta'}/${a.username}`),
      ]);
    },
    onFinished() {
      console.log('🚀 [SSG] Static Site Generation complete.')
    }
  }
})

