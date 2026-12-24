// Genera `src/blogIndex.json`: lo que hace falta para listar los artículos (título, resumen, imagen,
// minutos de lectura), sin su texto, que es el ~95 % del peso. Lo usan la portada, la lista del blog,
// el Códice y `src/blogPosts.js`, que descarga el texto de cada artículo al abrirlo.
//
// Se ejecuta en el `build` justo detrás de `sync-blog`. El resultado se versiona
// para que `vite dev` funcione sin tener que correr el script a mano.

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const SRC = path.join(__dirname, '..', 'src', 'blogPosts.json');
const OUT = path.join(__dirname, '..', 'src', 'blogIndex.json');
const WORDS_PER_MINUTE = 200;

const posts = JSON.parse(fs.readFileSync(SRC, 'utf8'));

const index = posts.map(({ locales = {}, ...post }) => ({
  ...post,
  locales: Object.fromEntries(
    Object.entries(locales).map(([lang, { title, seoTitle, excerpt, content }]) => [
      lang,
      { title, seoTitle, excerpt, minutes: Math.max(1, Math.round(content.split(/\s+/).length / WORDS_PER_MINUTE)) },
    ])
  ),
}));

fs.writeFileSync(OUT, JSON.stringify(index));

const kb = (file) => Math.round(fs.statSync(file).size / 1024);
console.log(`[blog-index] ${posts.length} posts · ${kb(SRC)} KB → ${kb(OUT)} KB`);
