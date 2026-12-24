import { defineStore } from 'pinia';

export const useI18nStore = defineStore('i18n', {
  state: () => ({
    locale: '',
    messages: {
      en: null,
      es: null
    },
    isLoaded: false
  }),
  actions: {
    async init() {
      if (import.meta.env.SSR) {
        this.locale = 'es';
      } else {
        // El último idioma usado (se elige en Ajustes) y, la primera vez, el del navegador. Es el que
        // se pone a las direcciones que no lo llevan: la app instalada, los avisos del móvil…
        const last = localStorage.getItem('locale');
        this.locale = ['es', 'en'].includes(last) ? last : (/^es/i.test(navigator.language) ? 'es' : 'en');
      }

      // 2. Initial Load
      await this.loadLocale(this.locale);
      this.isLoaded = true;
    },

    async loadLocale(lang) {
      if (this.messages[lang]) return;

      try {
        const module = await import(`../locales/${lang}.js`);
        this.messages[lang] = module.default;
      } catch (error) {
        console.error(`Failed to load locale: ${lang}`, error);
        // Fallback to English if ES fails
        if (lang === 'es') await this.loadLocale('en');
      }
    },

    async setLocale(newLocale) {
      await this.loadLocale(newLocale);
      this.locale = newLocale;
      if (!import.meta.env.SSR) {
        localStorage.setItem('locale', newLocale);
        
        // Update HTML lang attribute
        document.documentElement.setAttribute('lang', newLocale);
      }
    },

    t(key, params = {}) {
      if (!this.messages[this.locale]) return key;
      
      let text = this.messages[this.locale][key] || key;
      
      // Basic parameter replacement if needed (e.g. {name}). No con `replace`: un nombre con «$&»
      // se interpretaría como un patrón.
      Object.keys(params).forEach(p => {
        text = text.split(`{${p}}`).join(params[p]);
      });
      
      return text;
    },

    /** Un número como se escribe en este idioma: 12.345,6 o 12,345.6. También con cuatro cifras. */
    n(value, decimals = 1) {
      return (Number(value) || 0).toLocaleString(this.locale === 'es' ? 'es-ES' : 'en-GB', { maximumFractionDigits: decimals, useGrouping: 'always' });
    },

    /** «12,5 %» o «12.5%». */
    pct(value, decimals = 1) {
      return `${this.n(value, decimals)}${this.locale === 'es' ? '\u00a0' : ''}%`;
    },

    /** Con cantidad: `clave_one` si es 1 y `clave` en otro caso. `{n}` sale con separador de miles. */
    tn(key, n, params = {}) {
      return this.t(Number(n) === 1 ? `${key}_one` : key, { n: this.n(n), ...params });
    },

    /** Un texto que la base de datos guarda en los dos idiomas ({ es, en }), o en uno solo. */
    pick(value) {
      return (typeof value === 'object' ? value?.[this.locale] || value?.es || value?.en : value) || '';
    },

    /** «esto, eso y aquello» */
    list(parts) {
      return new Intl.ListFormat(this.locale || 'es', { type: 'conjunction' }).format(parts);
    }
  }
});
