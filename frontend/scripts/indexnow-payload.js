// Deja preparado el aviso a IndexNow (Bing y otros; ChatGPT busca sobre todo en
// Bing) con las URL que cambian en este despliegue: las que en el sitemap nuevo
// no están o tienen otro <lastmod> que en el publicado. No avisa de nada: eso lo
// hace indexnow-ping.sh cuando la versión nueva ya se está sirviendo.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { BASE_URL } from '../src/data/seoMeta.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'node_modules/.cache/indexnow.json');
const KEY = '8542fbbd5bc1fc75844042edb526a0a8';

const parse = (xml) => new Map([...xml.matchAll(/<url>([\s\S]*?)<\/url>/g)]
  .map(([, u]) => [u.match(/<loc>([^<]+)/)[1], u.match(/<lastmod>([^<]+)/)?.[1]]));

let urlList = [];
try {
  // Sin los perfiles de atleta: cambian a diario y aportan poco.
  for (const file of ['sitemap-pages.xml', 'sitemap-blog.xml']) {
    const res = await fetch(`${BASE_URL}/${file}`, { signal: AbortSignal.timeout(15000) });
    if (!res.ok) throw new Error(`${file} → HTTP ${res.status}`);
    const live = parse(await res.text());
    const next = parse(fs.readFileSync(path.join(root, 'public', file), 'utf8'));
    urlList.push(...[...next].filter(([loc, lastmod]) => live.get(loc) !== lastmod).map(([loc]) => loc));
  }
} catch (e) {
  console.warn(`[IndexNow] Sin aviso en este despliegue: ${e.message}`);
  urlList = [];
}

fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, JSON.stringify({
  host: new URL(BASE_URL).host, key: KEY, keyLocation: `${BASE_URL}/${KEY}.txt`, urlList,
}));
console.log(`[IndexNow] ${urlList.length} URL nuevas o cambiadas para avisar tras el despliegue`);
