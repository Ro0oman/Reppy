import { defineStore } from 'pinia';
import axios from 'axios';

// Campaign state: the data-driven RPG map + the player's active run and engaged
// node. Mirrors backend/campaign.js (/status, /map, /engage/:nodeId).
export const useCampaignStore = defineStore('campaign', {
  state: () => ({
    run: null,
    engaged: null,      // { node, enemy, progress, rates, weakness_bonus } — the single active target
    map: null,          // { run, paths, zones, nodes, edges, quests }
    bestiary: null,     // { total, discovered, enemies: [...] }
    prestigeStatus: null, // requisitos + lo que se perdería (GET /prestige-status)
    loadingStatus: false,
    loadingMap: false,
    engaging: false,
  }),

  getters: {
    hasEngaged: (s) => !!s.engaged,
    nodesByZone: (s) => {
      const out = {};
      for (const n of s.map?.nodes || []) (out[n.zone_id] ||= []).push(n);
      return out;
    },
  },

  actions: {
    async fetchStatus(force = false) {
      if (this.loadingStatus && !force) return;
      this.loadingStatus = true;
      try {
        const { data } = await axios.get('/api/campaign/status');
        this.run = data.run;
        this.engaged = data.engaged;
      } catch (e) {
        console.error('[campaign] fetchStatus failed', e);
      } finally {
        this.loadingStatus = false;
      }
    },

    /** Devuelve si se ha podido cargar. */
    async fetchMap(force = false) {
      if (this.loadingMap && !force) return true;
      this.loadingMap = true;
      try {
        const { data } = await axios.get('/api/campaign/map');
        this.map = data;
        this.run = data.run;
        return true;
      } catch (e) {
        console.error('[campaign] fetchMap failed', e);
        return false;
      } finally {
        this.loadingMap = false;
      }
    },

    async fetchPrestigeStatus() {
      try {
        const { data } = await axios.get('/api/campaign/prestige-status');
        this.prestigeStatus = data;
        return data;
      } catch (e) {
        console.error('[campaign] fetchPrestigeStatus failed', e);
        return null;
      }
    },

    async prestige(relicItemId = null) {
      try {
        const { data } = await axios.post('/api/campaign/prestige', { relic_item_id: relicItemId });
        this.prestigeStatus = null;
        return { ok: true, body: data };
      } catch (e) {
        return { ok: false, body: e.response?.data || { message: 'Error' } };
      }
    },

    async choosePath(path) {
      try {
        const { data } = await axios.post('/api/campaign/choose-path', { path });
        if (this.run) this.run.path = data.path;
        return { ok: true, body: data };
      } catch (e) {
        return { ok: false, body: e.response?.data || { message: 'Error' } };
      }
    },

    async fetchNpc(slug) {
      try {
        const { data } = await axios.get(`/api/campaign/npcs/${slug}`);
        return data; // { npc, quests }
      } catch (e) {
        console.error('[campaign] fetchNpc failed', e);
        return null;
      }
    },

    async acceptQuest(questId) {
      try {
        const { data } = await axios.post(`/api/campaign/quests/${questId}/accept`);
        return { ok: true, body: data };
      } catch (e) {
        return { ok: false, body: e.response?.data || { message: 'Error' } };
      }
    },

    async claimQuest(questId) {
      try {
        const { data } = await axios.post(`/api/campaign/quests/${questId}/claim`);
        return { ok: true, body: data };
      } catch (e) {
        return { ok: false, body: e.response?.data || { message: 'Error' } };
      }
    },

    /** Devuelve si se ha podido cargar. */
    async fetchBestiary() {
      try {
        const { data } = await axios.get('/api/campaign/bestiary');
        this.bestiary = data;
        return true;
      } catch (e) {
        console.error('[campaign] fetchBestiary failed', e);
        return false;
      }
    },

    // Engage a node. Returns { ok, body }. On success the engaged target is set.
    async engage(nodeId) {
      this.engaging = true;
      try {
        const { data } = await axios.post(`/api/campaign/engage/${nodeId}`);
        const { run, ...engaged } = data;
        this.engaged = engaged;
        this.run = { ...this.run, ...run };
        return { ok: true, body: data };
      } catch (e) {
        return { ok: false, body: e.response?.data || { message: 'Error' } };
      } finally {
        this.engaging = false;
      }
    },

    // Apply the campaign slice of a POST /api/reps response to the engaged target.
    applyLoggedResult(campaign) {
      if (!campaign || !this.engaged) return;
      const p = this.engaged.progress;
      if (campaign.cleared) {
        p.current_hp = 0;
      } else if (campaign.killed) {
        // Next enemy in a pack: HP resets to full, kills advances.
        p.current_hp = p.total_hp;
        p.kills = (p.kills || 0) + 1;
      } else {
        p.current_hp = Math.max(0, p.current_hp - campaign.damage);
      }
    },
  },
});
