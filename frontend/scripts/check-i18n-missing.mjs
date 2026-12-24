#!/usr/bin/env node
// Falla (exit 1) si es.js y en.js no tienen las mismas claves, o si el código usa una que no
// existe: `t()` devuelve la propia clave y es lo que se vería en pantalla.
// Mira los literales de `i18n.t(…)` / `i18nStore.t(…)`, incluidas las dos ramas de un ternario, y los
// de `i18n.tn(…)`, que además necesita la clave en singular (`…_one`).
// Las claves que se construyen ('npc_faction_' + id) o llegan en una variable no se comprueban.
import { readdirSync, readFileSync } from 'fs';
import { fileURLToPath, pathToFileURL } from 'url';
import { dirname, resolve, join } from 'path';

const here = dirname(fileURLToPath(import.meta.url));
const src = resolve(here, '../src');
const locales = {};
for (const l of ['es', 'en']) {
  locales[l] = (await import(pathToFileURL(resolve(src, 'locales', `${l}.js`)).href)).default;
}

/** Primer argumento de la llamada que empieza en `from` (justo después del paréntesis). */
const firstArgument = (text, from) => {
  let depth = 0;
  let quote = '';
  for (let i = from; i < text.length; i++) {
    const char = text[i];
    if (quote) {
      if (char === quote && text[i - 1] !== '\\') quote = '';
    } else if ('\'"`'.includes(char)) quote = char;
    else if ('([{'.includes(char)) depth++;
    else if (depth > 0 && ')]}'.includes(char)) depth--;
    else if (depth === 0 && (char === ')' || char === ',')) return text.slice(from, i);
  }
  return '';
};

/** Literales que pueden ser la clave: no los que se comparan (`tipo === 'coins' ? …`), los de otra
 *  llamada ni los trozos de una clave que se construye con `+` o con una plantilla. */
const literals = (argument) => {
  const outer = argument.replace(/`[^`]*`/g, '``').replace(/\([^()]*\)/g, '()');
  return [...outer.matchAll(/([=!]==?\s*|\+\s*)?(['"])([\w.-]+)\2(\s*\+)?/g)].filter(m => !m[1] && !m[4]).map(m => m[3]);
};

const used = new Map(); // clave -> primer fichero
const walk = (dir) => {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) { if (e.name !== 'locales') walk(p); continue; }
    if (!/\.(vue|js)$/.test(e.name)) continue;
    const text = readFileSync(p, 'utf8');
    for (const call of text.matchAll(/\bi18n\w*\.(tn?)\(/g)) {
      for (const key of literals(firstArgument(text, call.index + call[0].length))) {
        for (const form of call[1] === 'tn' ? [key, `${key}_one`] : [key]) {
          if (!used.has(form)) used.set(form, p);
        }
      }
    }
  }
};
walk(src);

let failed = false;
const report = (lang, keys) => {
  if (!keys.length) return;
  failed = true;
  console.error(`\n✗ ${lang}.js: faltan ${keys.length} clave(s):`);
  keys.forEach(([key, where]) => console.error(`   ${key}  (${where})`));
};
for (const [lang, other] of [['es', 'en'], ['en', 'es']]) {
  report(lang, [
    ...[...used].filter(([key]) => !(key in locales[lang])).map(([key, file]) => [key, `usada en ${file.replace(src, 'src')}`]),
    ...Object.keys(locales[other]).filter(key => !(key in locales[lang]) && !used.has(key)).map(key => [key, `está en ${other}.js`]),
  ]);
}
if (failed) process.exit(1);
console.log(`✓ es.js y en.js tienen las mismas ${Object.keys(locales.es).length} claves y no falta ninguna de las ${used.size} que usa el código`);
