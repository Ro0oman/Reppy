<template>
  <div class="max-w-7xl mx-auto px-4 py-3 md:py-6 space-y-3 md:space-y-5 animate-in relative z-10 pb-24 min-w-0 overflow-x-clip">
    <!-- Premium Armory Header -->
    <div class="relative">
      <div class="flex items-center justify-between gap-3">
        <div class="flex min-w-0 flex-col gap-1 sm:flex-row sm:items-baseline sm:gap-3">
          <h1 class="text-2xl md:text-4xl font-bold text-foreground tracking-tighter leading-none">
            {{ i18n.t('inv_title') }}
          </h1>
          <p class="text-xs font-semibold text-muted">
            {{ i18n.t('inv_items_count', { n: totalInventoryItems }) }}<template v-if="collection">
              · {{ collection.missing > 0
                ? i18n.t('inv_collection_missing', { n: collection.missing, total: collection.total })
                : i18n.t('inv_collection_complete') }}</template>
          </p>
        </div>
        <div class="flex shrink-0 items-center gap-2">
          <router-link :to="{ name: 'codex' }" class="flex items-center gap-2 bg-surface/10 hover:bg-surface/20 border border-white/5 px-3 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all text-muted hover:text-foreground">
            <BookOpen class="w-4 h-4 text-primary-500" />
            <span class="hidden sm:inline">{{ i18n.t('nav_codex') }}</span>
          </router-link>
          <button
            v-if="hasAnyChest"
            @click="openBestChest"
            class="lg:hidden shrink-0 flex items-center gap-2 px-3 py-2 rounded-xl bg-primary-500/15 border border-primary-500/30 text-xs font-black uppercase tracking-widest text-primary-400">
            <Sparkles class="w-3.5 h-3.5" />
            x{{ totalChestCount }}
          </button>
        </div>
      </div>
    </div>
    <!-- Tabs Navigation (Redesigned for separation) -->
    <div class="sticky top-16 z-40 py-2 px-2 -mx-2 rounded-2xl border border-white/5 bg-background/70 backdrop-blur-xl flex flex-wrap items-center gap-2 md:gap-4">
      <button @click="activeTab = 'combat'; activeStashTab = 'all'; playZip()" 
              class="flex-1 sm:flex-none min-w-0 px-3 md:px-8 py-3 rounded-2xl text-[10px] font-black uppercase tracking-[0.15em] sm:tracking-[0.3em] transition-all border outline-none whitespace-nowrap"
              :class="activeTab === 'combat' ? 'bg-primary-500 text-white border-primary-400 shadow-lg shadow-primary-500/20' : 'bg-surface/10 text-muted/60 border-white/5 hover:border-white/10 hover:text-foreground'">
        {{ i18n.t('inv_tab_combat') }}
      </button>
      <button @click="activeTab = 'customization'; activeStashTab = 'all'; playZip()" 
              class="flex-1 sm:flex-none min-w-0 px-3 md:px-8 py-3 rounded-2xl text-[10px] font-black uppercase tracking-[0.15em] sm:tracking-[0.3em] transition-all border outline-none"
              :class="activeTab === 'customization' ? 'bg-purple-600 text-white border-purple-500 shadow-lg shadow-purple-500/20' : 'bg-surface/10 text-muted/60 border-white/5 hover:border-white/10 hover:text-foreground'">
        {{ i18n.t('inv_tab_customization') }}
      </button>
    </div>

    <!-- LOADOUT DECK (Clash-Royale style, top priority) -->
    <div v-if="activeTab === 'combat' && combatView === 'gear'" class="flex gap-1 rounded-xl border border-border bg-surface p-1 w-fit">
      <button type="button" class="rounded-lg px-4 py-2 text-sm font-medium bg-primary-500/10 text-primary-500">{{ i18n.t('inv_view_gear') }}</button>
      <button type="button" class="rounded-lg px-4 py-2 text-sm font-medium text-muted hover:text-foreground" @click="combatView = 'stash'">{{ i18n.t('inv_view_stash') }}</button>
    </div>
    <div v-else-if="activeTab === 'combat'" class="flex gap-1 rounded-xl border border-border bg-surface p-1 w-fit">
      <button type="button" class="rounded-lg px-4 py-2 text-sm font-medium text-muted hover:text-foreground" @click="combatView = 'gear'">{{ i18n.t('inv_view_gear') }}</button>
      <button type="button" class="rounded-lg px-4 py-2 text-sm font-medium bg-primary-500/10 text-primary-500">{{ i18n.t('inv_view_stash') }}</button>
    </div>

    <GearLoadout v-if="activeTab === 'combat' && combatView === 'gear'" :inventory="inventory" :combat-stats="combatStats" @equip="toggleEquip" />

    <div v-if="!(activeTab === 'combat' && combatView === 'gear')" class="bg-surface/10 rounded-2xl border border-white/5 backdrop-blur-xl p-3 md:p-4"
         :class="{ 'ring-1 ring-primary-500/30': dragState.active }">
      <div class="flex items-center justify-between mb-2.5">
        <p class="text-[10px] font-black text-muted uppercase tracking-[0.25em]">{{ equippedSummaryTitle }}</p>
        <p class="text-[10px] font-black uppercase tracking-widest transition-colors"
           :class="dragState.active ? 'text-primary-400 animate-pulse' : 'text-primary-500'">
          {{ dragState.active ? i18n.t('inv_drag_hint') : (equippedSummaryCount + '/' + equippedSummaryItems.length) }}
        </p>
      </div>
      <div class="flex gap-1.5 sm:gap-3 justify-center">
        <div
          v-for="slot in equippedSummaryItems"
          :key="slot.type"
          :data-slot-type="slot.type"
          @click="!justDragged && slot.item && openItemDetails(slot.item)"
          class="relative flex-1 min-w-0 max-w-[120px] aspect-[4/5] rounded-xl sm:rounded-2xl border-2 flex flex-col items-center justify-center gap-1 pt-4 pb-2 px-0.5 sm:px-1.5 transition-all duration-200 select-none cursor-pointer shadow-lg"
          :class="[
            dragState.active && dragState.item?.type === slot.type
              ? 'border-primary-500 bg-primary-500/20 scale-105 shadow-primary-500/30 ' + (dragState.hoverType === slot.type ? 'ring-2 ring-primary-400' : 'animate-pulse')
              : slot.item ? ('bg-gradient-to-b from-white/[0.07] to-white/[0.02] hover:brightness-125 ' + rarityBorder(slot.item.rarity)) : 'border-dashed border-white/15 bg-white/[0.02] hover:border-primary-500/30'
          ]">
          <span class="absolute top-1 inset-x-0 text-center text-[7px] font-black uppercase tracking-widest text-muted/60 truncate px-1">{{ slot.label }}</span>
          <template v-if="slot.item">
            <ItemIcon v-if="COMBAT_SLOT_TYPES.includes(slot.item.type)" :name="slot.item.svg_key" :type="slot.item.type" class-name="w-10 h-10 sm:w-12 sm:h-12 text-primary-400" />
            <component v-else :is="slot.icon" class="w-9 h-9 text-purple-400" />
            <span class="text-[10px] sm:text-xs font-black uppercase leading-tight line-clamp-2 w-full break-words text-center text-foreground/90">{{ slot.item.name }}</span>
            <Check class="absolute top-1 right-1 w-3 h-3 text-blue-400" />
          </template>
          <template v-else>
            <component :is="slot.icon" class="w-7 h-7 text-muted/25" />
            <Plus class="w-4 h-4 text-muted/40" />
          </template>
        </div>
      </div>
    </div>

    <div v-if="!(activeTab === 'combat' && combatView === 'gear')" class="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-8 items-start">
      <!-- LEFT PANEL: Character & Stats (lg:col-span-5) -->
      <div class="lg:col-span-5 space-y-6 lg:sticky lg:top-24">
        
        <!-- COMBAT SIDEBAR -->
        <div v-if="activeTab === 'combat'" class="space-y-4 md:space-y-6">
          <!-- Compact Stats Strip (de-emphasized) -->
          <div class="flex items-center gap-2 px-3 py-2 rounded-xl bg-surface/10 border border-white/5">
            <div class="flex items-center gap-1.5 flex-1 min-w-0">
              <Sword class="w-3.5 h-3.5 text-primary-500 shrink-0" />
              <span class="text-xs font-black text-muted uppercase tracking-widest truncate">{{ i18n.t('inv_total_power') }}</span>
              <span class="text-sm font-bold text-foreground tabular-nums ml-auto" :class="{ 'animate-bump': recentlyEquipped }">{{ combatStats.minDamage }}-{{ combatStats.maxDamage }}</span>
            </div>
            <div class="w-px h-4 bg-white/10"></div>
            <div class="flex items-center gap-1.5 flex-1 min-w-0">
              <Activity class="w-3.5 h-3.5 text-emerald-500 shrink-0" />
              <span class="text-xs font-black text-muted uppercase tracking-widest truncate">{{ i18n.t('inv_crit_prob') }}</span>
              <span class="text-sm font-bold text-emerald-400 tabular-nums ml-auto" :class="{ 'animate-bump': recentlyEquipped }">{{ combatStats.critChance }}%</span>
            </div>
          </div>
          <!-- Active Effects Display -->
          <ActiveEffects />

          <!-- Character Diagram (Sidebar Compact) -->
          <div class="hidden lg:flex relative w-full aspect-[4/5] max-w-[320px] mx-auto items-center justify-center bg-surface/5 rounded-2xl border border-white/5 backdrop-blur-lg overflow-hidden">
             <!-- Background FX -->
             <div class="absolute inset-0 bg-[radial-gradient(circle_at_center,hsl(var(--primary) / 0.05)_0%,transparent_70%)] animate-pulse"></div>
             
             <!-- Center Silhouette -->
             <div class="relative z-10 opacity-20 transform scale-125">
               <Users class="w-32 h-32 text-white" />
             </div>

             <!-- Helmet (Top) -->
             <div class="absolute top-8 left-1/2 -translate-x-1/2" :class="{ 'animate-pulse-fast scale-110': equippingSlot === 'head' }">
                <div @click="getEquippedItem('head') && openItemDetails(getEquippedItem('head'))"
                     class="w-20 h-20 relative group rounded-2xl bg-surface/40 border border-white/10 p-2 flex flex-col items-center justify-center gap-1 transition-all hover:bg-white/10 overflow-hidden cursor-pointer shadow-2xl backdrop-blur-xl">
                  <div class="absolute top-1 left-1.5 text-[5px] font-black text-muted/40 uppercase tracking-widest z-10">{{ i18n.t('inv_slot_helmet') }}</div>
                  <div v-if="getEquippedItem('head')" class="flex flex-col items-center gap-1 relative z-20">
                     <ItemIcon :name="getEquippedItem('head').svg_key" type="head" class-name="w-8 h-8 text-primary-500 group-hover:scale-110 transition-transform" />
                     <span class="text-[6px] font-black text-foreground uppercase truncate w-16 text-center">{{ getEquippedItem('head').name }}</span>
                  </div>
                  <Construction v-else class="w-6 h-6 text-muted opacity-20" />
                  <div v-if="getEquippedItem('head')" class="absolute inset-0 rounded-2xl border border-primary-500/40 pointer-events-none"></div>
                </div>
             </div>
             
             <!-- Weapon (Left) -->
             <div class="absolute top-1/2 left-4 -translate-y-1/2" :class="{ 'animate-pulse-fast scale-110': equippingSlot === 'weapon' }">
               <div @click="getEquippedItem('weapon') && openItemDetails(getEquippedItem('weapon'))"
                    class="w-20 h-20 relative group rounded-2xl bg-surface/40 border border-white/10 p-2 flex flex-col items-center justify-center gap-1 transition-all hover:bg-white/10 overflow-hidden cursor-pointer shadow-2xl backdrop-blur-xl">
                 <div class="absolute top-1 left-1.5 text-[5px] font-black text-muted/40 uppercase tracking-widest z-10">{{ i18n.t('inv_slot_weapon') }}</div>
                 <div v-if="getEquippedItem('weapon')" class="flex flex-col items-center gap-1 relative z-20">
                    <ItemIcon :name="getEquippedItem('weapon').svg_key" type="weapon" class-name="w-8 h-8 text-primary-500 group-hover:scale-110 transition-transform" />
                    <span class="text-[6px] font-black text-foreground uppercase truncate w-16 text-center">{{ getEquippedItem('weapon').name }}</span>
                 </div>
                 <Sword v-else class="w-6 h-6 text-muted opacity-20" />
                 <div v-if="getEquippedItem('weapon')" class="absolute inset-0 rounded-2xl border border-primary-500/40 pointer-events-none"></div>
               </div>
             </div>
             
             <!-- Armor (Right) -->
             <div class="absolute top-1/2 right-4 -translate-y-1/2" :class="{ 'animate-pulse-fast scale-110': equippingSlot === 'armor' }">
               <div @click="getEquippedItem('armor') && openItemDetails(getEquippedItem('armor'))"
                    class="w-20 h-20 relative group rounded-2xl bg-surface/40 border border-white/10 p-2 flex flex-col items-center justify-center gap-1 transition-all hover:bg-white/10 overflow-hidden cursor-pointer shadow-2xl backdrop-blur-xl">
                 <div class="absolute top-1 left-1.5 text-[5px] font-black text-muted/40 uppercase tracking-widest z-10">{{ i18n.t('inv_slot_armor') }}</div>
                 <div v-if="getEquippedItem('armor')" class="flex flex-col items-center gap-1 relative z-20">
                    <ItemIcon :name="getEquippedItem('armor').svg_key" type="armor" class-name="w-8 h-8 text-primary-500 group-hover:scale-110 transition-transform" />
                    <span class="text-[6px] font-black text-foreground uppercase truncate w-16 text-center">{{ getEquippedItem('armor').name }}</span>
                 </div>
                 <Shield v-else class="w-6 h-6 text-muted opacity-20" />
                 <div v-if="getEquippedItem('armor')" class="absolute inset-0 rounded-2xl border border-primary-500/40 pointer-events-none"></div>
               </div>
             </div>

             <!-- Boots (Bottom) -->
             <div class="absolute bottom-8 left-1/2 -translate-x-1/2" :class="{ 'animate-pulse-fast scale-110': equippingSlot === 'boots' }">
               <div @click="getEquippedItem('boots') && openItemDetails(getEquippedItem('boots'))"
                    class="w-20 h-20 relative group rounded-2xl bg-surface/40 border border-white/10 p-2 flex flex-col items-center justify-center gap-1 transition-all hover:bg-white/10 overflow-hidden cursor-pointer shadow-2xl backdrop-blur-xl">
                 <div class="absolute top-1 left-1.5 text-[5px] font-black text-muted/40 uppercase tracking-widest z-10">{{ i18n.t('inv_slot_boots') }}</div>
                 <div v-if="getEquippedItem('boots')" class="flex flex-col items-center gap-1 relative z-20">
                    <ItemIcon :name="getEquippedItem('boots').svg_key" type="boots" class-name="w-8 h-8 text-primary-500 group-hover:scale-110 transition-transform" />
                    <span class="text-[6px] font-black text-foreground uppercase truncate w-16 text-center">{{ getEquippedItem('boots').name }}</span>
                 </div>
                 <Footprints v-else class="w-6 h-6 text-muted opacity-20" />
                 <div v-if="getEquippedItem('boots')" class="absolute inset-0 rounded-2xl border border-primary-500/40 pointer-events-none"></div>
               </div>
             </div>
          </div>

          <!-- Base Stats Grid (Sidebar) -->
          <div class="hidden lg:block p-6 rounded-xl bg-surface/10 border border-white/5 backdrop-blur-xl">
             <p class="text-xs font-black text-muted uppercase tracking-[0.3em] mb-4 flex items-center gap-2">
               <span class="w-1.5 h-1.5 rounded-full bg-primary-500"></span>
               {{ i18n.t('ui_base_attrs') }}
             </p>
             <div class="grid grid-cols-2 gap-2">
               <div v-for="(val, stat) in equippedStats" :key="stat" v-show="val > 0 && stat !== 'multiplier' && stat !== 'crit_chance' && stat !== 'crit_damage'" 
                    class="flex items-center justify-between p-2.5 bg-white/[0.02] rounded-xl border border-white/5 transition-all hover:bg-white/[0.05]">
                 <span class="text-[10px] font-black text-muted/60 uppercase tracking-widest">{{ statLabels[stat] || stat }}</span>
                 <span class="text-xs font-black text-primary-500 tabular-nums" :class="{ 'animate-bump': recentlyEquipped }">+{{ val }}</span>
               </div>
             </div>
          </div>

          <!-- Modules (Compact Chests) -->
          <div v-if="authStore.user?.level_chests > 0 || authStore.user?.boss_chests > 0 || authStore.user?.legendary_chests > 0" class="hidden lg:block space-y-2">
            <div v-if="authStore.user?.legendary_chests > 0" @click="handleOpenLegendaryChest"
                 class="flex items-center justify-between p-4 rounded-2xl bg-amber-500/10 border border-amber-500/20 group cursor-pointer hover:bg-amber-500/20 transition-all">
              <div class="flex items-center gap-3">
                <Trophy class="w-5 h-5 text-amber-500" />
                <span class="text-[10px] font-black text-amber-400 uppercase tracking-widest">{{ authStore.user.legendary_chests }} {{ i18n.t('inv_vault_legendary') }}</span>
              </div>
              <Sparkles class="w-4 h-4 text-amber-500 animate-pulse" />
            </div>
            <div v-if="authStore.user?.epic_chests > 0" @click="handleOpenEpicChest"
                 class="flex items-center justify-between p-4 rounded-2xl bg-purple-500/10 border border-purple-500/20 group cursor-pointer hover:bg-purple-500/20 transition-all">
              <div class="flex items-center gap-3">
                <Archive class="w-5 h-5 text-purple-500" />
                <span class="text-[10px] font-black text-purple-400 uppercase tracking-widest">{{ authStore.user.epic_chests }} {{ i18n.t('inv_vault_epic') }}</span>
              </div>
              <Sparkles class="w-4 h-4 text-purple-500 animate-pulse" />
            </div>
            <div v-if="authStore.user?.level_chests > 0" @click="handleOpenLevelChest"
                 class="flex items-center justify-between p-4 rounded-2xl bg-cyan-500/10 border border-cyan-500/20 group cursor-pointer hover:bg-cyan-500/20 transition-all">
              <div class="flex items-center gap-3">
                <TrendingUp class="w-5 h-5 text-cyan-500" />
                <span class="text-[10px] font-black text-cyan-400 uppercase tracking-widest">{{ authStore.user.level_chests }} {{ i18n.t('inv_vault_evolution') }}</span>
              </div>
              <ChevronRight class="w-4 h-4 text-cyan-500" />
            </div>
            <div v-if="authStore.user?.boss_chests > 0" @click="handleOpenChest"
                 class="flex items-center justify-between p-4 rounded-2xl bg-primary-500/10 border border-primary-500/20 group cursor-pointer hover:bg-primary-500/20 transition-all">
              <div class="flex items-center gap-3">
                <Archive class="w-5 h-5 text-primary-500" />
                <span class="text-[10px] font-black text-primary-400 uppercase tracking-widest">{{ authStore.user.boss_chests }} {{ i18n.t('inv_vault_decrypted') }}</span>
              </div>
              <Sparkles class="w-4 h-4 text-primary-500 animate-pulse" />
            </div>
          </div>
        </div>

        <!-- CUSTOMIZATION SIDEBAR -->
        <div v-if="activeTab === 'customization'" class="space-y-4 md:space-y-6">
           <div class="p-5 md:p-8 rounded-xl md:rounded-2xl bg-surface/10 border border-white/5 backdrop-blur-xl text-center space-y-5 md:space-y-6">
               <div class="relative inline-block isolate z-[1]">
                <AvatarFrame :src="authStore.user?.avatar_url" :border-css="authStore.user?.border_css" :size="120" />
                <div class="absolute -bottom-2 inset-x-0 rounded-full bg-cyan-100/95 ">
                  <span v-if="authStore.user?.title_name" class=" mt-[10px] px-4 py-1.5 rounded-full   text-[10px] font-black uppercase italic tracking-tighter shadow-lg" :class="authStore.user?.title_css">
                    {{ authStore.user?.title_name }}
                  </span>
                </div>
              </div>
              <div class="space-y-1">
                <h3 class="text-xl md:text-2xl font-bold text-white  tracking-tighter ">{{ authStore.user?.username }}</h3>
                <p class="text-xs font-black text-muted uppercase tracking-[0.4em]">{{ i18n.t('inv_loadout_identity') }}</p>
              </div>
           </div>

           <div class="grid grid-cols-2 gap-3">
             <div v-for="slot in loadoutSlots" :key="slot.type" 
                  @click="getEquippedItem(slot.type) && openItemDetails(getEquippedItem(slot.type))"
                  class="p-4 rounded-2xl bg-surface/10 border border-white/5 flex flex-col items-center justify-center gap-2 group cursor-pointer hover:bg-white/5 transition-all">
                <component :is="slot.icon" class="w-5 h-5 text-muted/40 group-hover:text-purple-400 transition-colors" />
                <span class="text-[10px] font-black text-muted uppercase tracking-widest">{{ slot.label }}</span>
                <div v-if="getEquippedItem(slot.type)" class="w-full h-1 bg-purple-500/40 rounded-full mt-1"></div>
             </div>
           </div>
        </div>
      </div>

      <!-- RIGHT PANEL: Item Stash (lg:col-span-7) -->
      <div class="lg:col-span-7 space-y-4 md:space-y-6">
        <!-- Nexus Item Stash Header & Filters -->
        <div class="bg-surface/10 rounded-xl md:rounded-2xl border border-white/5 backdrop-blur-xl p-3 md:p-5">
          <div class="sticky top-32 z-30 mb-4 md:mb-6 p-2.5 rounded-2xl border border-white/10 bg-background/80 backdrop-blur-xl">
            <div class="flex items-stretch gap-2 md:gap-3">
              <!-- Category Dropdown -->
              <div class="flex-1 min-w-0 relative z-50">
                <button @click="showDropdown = !showDropdown; showRarityDropdown = false"
                        class="flex items-center gap-2 px-3 md:px-4 py-3 bg-surface/40 border border-white/10 rounded-xl text-[10px] font-black uppercase tracking-widest hover:border-primary-500/30 transition-all w-full justify-between shadow-lg">
                  <div class="flex items-center gap-2 min-w-0">
                    <component :is="categories.find(c => c.id === activeStashTab)?.icon || Archive" class="w-4 h-4 text-primary-500 shrink-0" />
                    <span class="text-foreground truncate">{{ i18n.t(categories.find(c => c.id === activeStashTab)?.label) || categories.find(c => c.id === activeStashTab)?.label }}</span>
                  </div>
                  <ChevronDown class="w-4 h-4 text-muted transition-transform shrink-0" :class="{ 'rotate-180': showDropdown }" />
                </button>
                <Transition enter-active-class="transition duration-200 ease-out" enter-from-class="transform scale-95 opacity-0 -translate-y-2" enter-to-class="transform scale-100 opacity-100 translate-y-0" leave-active-class="transition duration-150 ease-in" leave-from-class="transform scale-100 opacity-100 translate-y-0" leave-to-class="transform scale-95 opacity-0 -translate-y-2">
                  <div v-if="showDropdown" class="absolute top-full left-0 mt-2 w-full bg-surface/95 backdrop-blur-lg border border-white/10 rounded-2xl shadow-2xl overflow-hidden py-2 z-[60] max-h-72 overflow-y-auto no-scrollbar">
                    <button v-for="cat in categories" :key="cat.id" @click="activeStashTab = cat.id; showDropdown = false"
                            class="w-full flex items-center gap-3 px-4 py-3 text-[10px] font-black uppercase tracking-widest transition-all text-left"
                            :class="activeStashTab === cat.id ? 'bg-primary-500 text-white' : 'text-muted hover:bg-white/5 hover:text-foreground'">
                      <component :is="cat.icon" class="w-3.5 h-3.5" />
                      {{ i18n.t(cat.label) }}
                    </button>
                  </div>
                </Transition>
              </div>

              <!-- Rarity Dropdown -->
              <div class="flex-1 min-w-0 relative z-40">
                <button @click="showRarityDropdown = !showRarityDropdown; showDropdown = false"
                        class="flex items-center gap-2 px-3 md:px-4 py-3 bg-surface/40 border border-white/10 rounded-xl text-[10px] font-black uppercase tracking-widest hover:border-primary-500/30 transition-all w-full justify-between shadow-lg">
                  <span class="truncate" :class="selectedRarity === 'all' ? 'text-foreground' : (rarities.find(r => r.id === selectedRarity)?.activeClass.split(' ').find(c => c.startsWith('text-')) || 'text-foreground')">
                    {{ i18n.t(rarities.find(r => r.id === selectedRarity)?.label) }}
                  </span>
                  <ChevronDown class="w-4 h-4 text-muted transition-transform shrink-0" :class="{ 'rotate-180': showRarityDropdown }" />
                </button>
                <Transition enter-active-class="transition duration-200 ease-out" enter-from-class="transform scale-95 opacity-0 -translate-y-2" enter-to-class="transform scale-100 opacity-100 translate-y-0" leave-active-class="transition duration-150 ease-in" leave-from-class="transform scale-100 opacity-100 translate-y-0" leave-to-class="transform scale-95 opacity-0 -translate-y-2">
                  <div v-if="showRarityDropdown" class="absolute top-full right-0 mt-2 w-full bg-surface/95 backdrop-blur-lg border border-white/10 rounded-2xl shadow-2xl overflow-hidden py-2 z-[60]">
                    <button v-for="rarity in rarities" :key="rarity.id" @click="selectedRarity = rarity.id; showRarityDropdown = false"
                            class="w-full flex items-center px-4 py-3 text-[10px] font-black uppercase tracking-widest transition-all text-left"
                            :class="selectedRarity === rarity.id ? 'bg-primary-500 text-white' : 'text-muted hover:bg-white/5 hover:text-foreground'">
                      {{ i18n.t(rarity.label) }}
                    </button>
                  </div>
                </Transition>
              </div>
            </div>
          </div>

          <!-- Stash Inventory Grid -->
          <div v-if="loading" class="py-24 flex flex-col items-center justify-center gap-4">
             <div class="w-12 h-12 border-4 border-primary-500/20 border-t-primary-500 rounded-full animate-spin"></div>
             <p class="text-[10px] font-black text-muted uppercase tracking-[0.4em] animate-pulse">{{ i18n.t('inv_sync_stash') }}</p>
          </div>

          <!-- CHESTS category: chests rendered as item-like cards -->
          <div v-else-if="activeStashTab === 'chests'" class="space-y-6">
            <div class="flex items-center gap-4">
              <span class="text-[10px] font-black text-primary-500 uppercase tracking-[0.4em] whitespace-nowrap">{{ i18n.t('shop_cat_chests') }}</span>
              <div class="h-px flex-1 bg-gradient-to-r from-white/10 to-transparent"></div>
            </div>

            <div v-if="chestCards.length === 0" class="py-20 text-center space-y-4">
              <Gift class="w-14 h-14 mx-auto text-muted/20" />
              <h3 class="text-base font-black text-muted/40 tracking-tight uppercase">{{ i18n.t('inv_no_chests') }}</h3>
            </div>

            <div v-else class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-4 xl:grid-cols-5 gap-2 sm:gap-4">
              <div v-for="chest in chestCards" :key="chest.id"
                @click="chest.open()"
                class="nexus-item group relative flex flex-col min-h-[154px] sm:min-h-[180px] rounded-[1.25rem] sm:rounded-[1.5rem] border transition-all duration-300 cursor-pointer hover:scale-[1.02]"
                :class="chest.cardClass">
                <div class="relative h-20 sm:h-28 flex items-center justify-center p-3 sm:p-4 bg-black/40 rounded-t-2xl overflow-hidden">
                  <component :is="chest.icon" class="w-10 h-10 sm:w-12 sm:h-12 transition-transform duration-500 group-hover:scale-110" :class="chest.iconClass" />
                  <span class="absolute top-2 right-2 px-1.5 py-0.5 rounded-full bg-black/70 border border-white/15 text-[10px] font-black tabular-nums" :class="chest.iconClass">×{{ chest.count }}</span>
                  <Sparkles class="absolute bottom-2 left-2 w-3.5 h-3.5 animate-pulse" :class="chest.iconClass" />
                </div>
                <div class="p-2.5 sm:p-3 bg-surface/60 border-t border-white/5 flex-1 flex flex-col justify-between">
                  <div>
                    <span class="text-[10px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded border" :class="chest.rarityClass">{{ chest.rarity }}</span>
                    <h4 class="mt-1.5 text-xs sm:text-[10px] font-black text-foreground truncate uppercase tracking-wide">{{ chest.label }}</h4>
                  </div>
                  <div class="mt-2 w-full rounded-lg bg-white/5 border border-white/10 py-1.5 text-center text-[10px] font-black uppercase tracking-widest text-foreground/80 group-hover:bg-white/10 transition">
                    {{ i18n.t('inv_open_chest') }}
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div v-else-if="inventory.length === 0" class="py-24 text-center space-y-6">
            <Package class="w-16 h-16 mx-auto text-muted/20" />
            <h3 class="text-xl font-black   text-muted/40 tracking-tighter">{{ i18n.t('inv_empty_title') }}</h3>
          </div>

          <div v-else class="space-y-6">
            <div v-for="(items, type) in groupedItems" :key="type" class="space-y-6">
              <!-- Category Separator -->
              <div class="flex items-center gap-4">
                <span class="text-[10px] font-black text-primary-500 uppercase tracking-[0.4em] whitespace-nowrap">{{ i18n.t('ui_' + type) || type }}</span>
                <div class="h-px flex-1 bg-gradient-to-r from-white/10 to-transparent"></div>
              </div>

              <!-- Compact Item Grid -->
              <div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-4 xl:grid-cols-5 gap-2 sm:gap-4">
                <div v-for="item in items" :key="item.id"
                  @mouseenter="markSeen(item)"
                  class="nexus-item group relative flex flex-col min-h-[154px] sm:min-h-[180px] rounded-[1.25rem] sm:rounded-[1.5rem] border transition-all duration-300"
                  :class="[
                    getCardClass(item),
                    item.rarity === 'cosmico' ? 'cosmic-card' : ''
                  ]">
                     <!-- Item Preview -->
                     <div class="relative h-20 sm:h-28 flex items-center justify-center p-3 sm:p-4 bg-black/40 rounded-t-2xl cursor-pointer overflow-hidden select-none"
                          :style="isDraggableItem(item) ? { touchAction: 'none' } : {}"
                          :class="{ 'opacity-30': dragState.item && dragState.item.id === item.id && dragState.active }"
                          @pointerdown="onItemPointerDown($event, item)"
                          @contextmenu.prevent
                          @click="!justDragged && openItemDetails(item)">
                        <div class="absolute inset-x-0 h-px bg-primary-500/20 top-0 group-hover:top-full transition-all duration-[1.5s] ease-linear pointer-events-none z-10"></div>
                        
                        <div class="transform group-hover:scale-110 transition-transform duration-500">
                          <ItemIcon v-if="['head', 'weapon', 'armor', 'boots', 'consumable'].includes(item.type)" :name="item.svg_key" :type="item.type" class-name="w-10 h-10 sm:w-12 sm:h-12 text-primary-500" />
                          <div v-else-if="item.type === 'title'" class="text-[10px] font-black italic uppercase" :class="item.css_value">{{ item.name }}</div>
                          <AvatarFrame v-else-if="item.type === 'border'" :src="authStore.user?.avatar_url" :border-css="item.css_value" :size="50" />
                          <div v-else-if="item.type === 'background'" class="w-full h-full absolute inset-0"><BackgroundEffect :background-css="item.css_value" is-preview class="!absolute !inset-0" /></div>
                          <div v-else-if="item.type === 'post_background'" class="h-14 w-14 sm:h-16 sm:w-16"><PostBackgroundPreview :css-class="item.css_value" /></div>
                          <Package v-else class="w-8 h-8 sm:w-10 sm:h-10 text-muted/40" />
                        </div>

                        <div v-if="item.is_new" class="absolute top-2 left-2 px-1.5 py-0.5 rounded-full bg-primary-500 text-[6px] font-black text-white uppercase tracking-widest animate-pulse border border-white/20 z-10">NEW</div>
                        <div v-if="isUpgrade(item)" class="absolute top-2 right-2 px-1.5 py-0.5 bg-emerald-500 text-white text-[6px] font-black uppercase tracking-widest rounded shadow-lg animate-pulse z-10">
                           {{ i18n.t('shop_upgrade_badge') || 'MEJORA' }}
                        </div>
                     </div>

                     <!-- Item Details -->
                     <div class="p-2.5 sm:p-3 bg-surface/60 border-t border-white/5 flex-1 flex flex-col justify-between">
                        <div>
                          <div class="flex items-center justify-between mb-1.5">
                             <span class="text-[10px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded border" :class="getRarityClass(item.rarity)">{{ getRarityLabel(item.rarity) }}</span>
                             <Check v-if="isEquipped(item)" class="w-3 h-3 text-blue-500" />
                          </div>
                          <h4 class="text-xs sm:text-[10px] font-black text-foreground truncate uppercase tracking-wide mb-1">{{ item.name }}</h4>
                          <div v-if="item.stats" class="hidden sm:flex flex-wrap gap-1">
                             <span v-for="(val, stat) in item.stats" :key="stat" v-show="val > 0 && stat !== 'duration' && stat !== 'multiplier' && stat !== 'damage_multiplier'" class="text-[10px] font-black text-primary-500/80 uppercase">+{{ val }} {{ statLabels[stat] || stat }}</span>
                          </div>
                        </div>

                     </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>


    <!-- Chest Opening Modal Overlay -->
    <ChestOpening 
      v-if="showChestModal" 
      :show="showChestModal" 
      :reward="chestReward" 
      :reel-items="reelItems" 
      @close="closeChestModal" 
    />

    <button
      v-if="hasAnyChest && !showChestModal"
      @click="openBestChest"
      class="lg:hidden fixed bottom-[calc(6.75rem+env(safe-area-inset-bottom))] left-4 right-4 z-[45] px-4 py-3 rounded-2xl bg-primary-500 text-white text-[10px] font-black uppercase tracking-[0.25em] border border-primary-400 shadow-2xl shadow-primary-500/30">
      {{ i18n.t('inv_vault_ready') }} x{{ totalChestCount }}
    </button>

    <!-- Item Details Modal (Issue #135) -->
    <!-- Item Details Modal -->
    <Teleport to="body">
      <Transition name="modal-fade">
        <div v-if="showItemModal && selectedItem" class="fixed inset-0 z-[1000] flex items-end sm:items-center justify-center p-0 sm:p-4">
          <!-- Backdrop -->
          <div class="cursor-pointer absolute inset-0 bg-black/90 backdrop-blur-md" @click="showItemModal = false"></div>
          
          <!-- Modal Content -->
          <div class="relative w-full max-w-none sm:max-w-xl h-[88vh] sm:h-auto bg-[#0a0a0a] border border-white/10 rounded-t-[28px] sm:rounded-[32px] overflow-hidden shadow-[0_30px_100px_rgba(0,0,0,0.9)] animate-modal-in flex flex-col sm:max-h-[90vh]">
            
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
              <!-- Visual Preview Area -->
              <div class="aspect-video bg-black/40 rounded-[22px] border border-white/5 flex items-center justify-center relative overflow-hidden group shadow-inner">
                 <!-- Background Glow -->
                 <div class="absolute inset-0 blur-3xl opacity-20 pointer-events-none" :class="getRarityClass(selectedItem.rarity).split(' ')[0].replace('text-', 'bg-')"></div>
                 
                 <div class="transform group-hover:scale-110 transition-transform duration-1000">
                    <ItemIcon v-if="['head', 'weapon', 'armor', 'boots'].includes(selectedItem.type)" :name="selectedItem.svg_key" :type="selectedItem.type" class-name="w-24 h-24 sm:w-32 sm:h-32 text-primary-500 drop-shadow-2xl" />
                    <FlaskConical v-else-if="selectedItem.type === 'consumable'" class="w-24 h-24 sm:w-32 sm:h-32 text-primary-500 animate-pulse drop-shadow-2xl" />
                    <div v-else-if="selectedItem.type === 'title'" class="text-xl sm:text-4xl font-bold   tracking-tighter text-center px-6 leading-tight" :class="selectedItem.css_value">{{ selectedItem.name }}</div>
                    <AvatarFrame v-else-if="selectedItem.type === 'border'" :src="authStore.user?.avatar_url" :border-css="selectedItem.css_value" :size="windowWidth < 640 ? 120 : 180" />
                    <div v-else-if="selectedItem.type === 'background' || selectedItem.type === 'post_background'" class="w-40 h-40 sm:w-56 sm:h-56 rounded-[22px] overflow-hidden border border-white/10 relative shadow-2xl">
                       <BackgroundEffect v-if="selectedItem.type === 'background'" :background-css="selectedItem.css_value" is-preview class="!absolute !inset-0 !w-full !h-full" />
                       <PostBackgroundPreview v-else :css-class="selectedItem.css_value" />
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
                    <div v-for="(val, key) in selectedItem.stats" v-show="key !== 'duration'" :key="key" class="p-4 bg-white/5 rounded-2xl border border-white/5 flex flex-col gap-1">
                      <p class="text-[10px] font-black text-primary-500/60 uppercase tracking-widest">{{ statLabels[key] || key.replace('_', ' ') }}</p>
                      <p class="text-xl font-black text-white italic tabular-nums">
                        {{ (key === 'multiplier' || key === 'damage_multiplier') ? 'x' : '+' }}{{ val }}{{ key.includes('percent') || key.includes('chance') ? '%' : '' }}
                      </p>
                    </div>
                  </div>
                </div>

                <!-- Duration (consumables only) -->
                <div v-if="selectedItem.type === 'consumable'" class="flex items-center justify-between p-6 bg-white/5 rounded-[22px] border border-white/5">
                  <div class="flex items-center gap-3">
                    <Timer class="w-4 h-4 text-muted" />
                    <span class="text-[10px] font-black text-muted uppercase tracking-widest">{{ i18n.t('inv_duration') }}</span>
                  </div>
                  <span class="px-4 py-1.5 rounded-xl border border-primary-500/30 bg-primary-500/10 text-primary-400 text-[10px] font-black uppercase tracking-widest shadow-lg">
                    {{ formatDuration(selectedItem.stats?.duration || 3600) }}
                  </span>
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
            </div>

            <!-- Modal Footer (Fixed) -->
            <div class="p-6 md:p-8 bg-black/60 border-t border-white/10 shrink-0 relative z-10">
              <div class="flex flex-col sm:flex-row gap-4">
                <!-- ONLY for Consumables or explicit custom type -->
                <button v-if="selectedItem.type === 'consumable' || selectedItem.type === 'custom'"
                  @click="handleActivate(selectedItem); showItemModal = false"
                  :disabled="isPotionTypeActive(selectedItem)"
                  class="flex-1 py-5 rounded-[22px] bg-primary-500 text-white font-black text-sm uppercase tracking-[0.2em] transition-all shadow-2xl shadow-primary-500/20 active:scale-95 disabled:opacity-40 disabled:grayscale">
                  {{ isPotionTypeActive(selectedItem) ? i18n.t('inv_already_active') : i18n.t('inv_activate_module') }} (x{{ selectedItem.quantity || 1 }})
                </button>

                <!-- For Combat Gear ONLY (not consumable, not bundle, not customization items) -->
                <button v-else-if="selectedItem.type !== 'bundle' && !['title', 'border', 'background', 'post_background', 'avatar'].includes(selectedItem.type)" 
                  @click="toggleEquip(selectedItem); showItemModal = false"
                  class="flex-1 py-5 rounded-[22px] font-black text-sm uppercase tracking-[0.2em] transition-all shadow-2xl active:scale-95 flex items-center justify-center gap-3"
                  :class="isEquipped(selectedItem) ? 'bg-white/5 text-muted border border-white/10' : 'bg-blue-600 text-white hover:bg-blue-500 shadow-blue-600/30'">
                  {{ isEquipped(selectedItem) ? i18n.t('inv_unlink_artifact') : i18n.t('inv_link_artifact') }}
                  <component :is="isEquipped(selectedItem) ? X : Check" class="w-4 h-4" />
                </button>

                <!-- Customization Items (title, border, background, avatar) -->
                <button v-else-if="['title', 'border', 'background', 'post_background', 'avatar'].includes(selectedItem.type)"
                  @click="toggleEquip(selectedItem); showItemModal = false"
                  class="flex-1 py-5 rounded-[22px] font-black text-sm uppercase tracking-[0.2em] transition-all shadow-2xl active:scale-95 flex items-center justify-center gap-3"
                  :class="isEquipped(selectedItem) ? 'bg-purple-500/20 text-purple-300 border border-purple-500/40' : 'bg-purple-600 text-white hover:bg-purple-500 shadow-purple-600/30'">
                  {{ isEquipped(selectedItem) ? i18n.t('inv_unlink_artifact') : i18n.t('inv_link_artifact') }}
                  <component :is="isEquipped(selectedItem) ? X : Check" class="w-4 h-4" />
                </button>

                <button @click="showItemModal = false" class="px-10 py-5 bg-white/5 hover:bg-white/10 border border-white/10 rounded-[22px] text-[10px] font-black uppercase tracking-widest text-zinc-400 transition-all active:scale-95">
                  {{ i18n.t('inv_close') }}
                </button>
              </div>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>

    <!-- Floating Drop Bar (appears only while dragging — keeps slots reachable on mobile) -->
    <Teleport to="body">
      <Transition name="modal-fade">
        <div v-if="dragState.active"
             class="fixed top-0 inset-x-0 z-[1900] px-3 pt-[calc(0.5rem+env(safe-area-inset-top))] pb-2 bg-background/95 backdrop-blur-xl border-b border-primary-500/20 shadow-2xl shadow-black/50">
          <p class="text-center text-xs font-black uppercase tracking-[0.35em] text-primary-400 mb-2 animate-pulse">{{ i18n.t('inv_drag_hint') }}</p>
          <div class="flex gap-2 justify-center max-w-md mx-auto">
            <div v-for="slot in equippedSummaryItems" :key="'drop-' + slot.type"
                 :data-slot-type="slot.type"
                 class="flex-1 min-w-0 max-w-[88px] aspect-square rounded-xl border-2 flex flex-col items-center justify-center gap-0.5 transition-all duration-150"
                 :class="dragState.item?.type === slot.type
                   ? (dragState.hoverType === slot.type ? 'border-primary-400 bg-primary-500/30 scale-110 ring-2 ring-primary-400 shadow-lg shadow-primary-500/40' : 'border-primary-500 bg-primary-500/15 animate-pulse')
                   : 'border-white/10 bg-white/[0.03] opacity-40'">
              <ItemIcon v-if="slot.item && COMBAT_SLOT_TYPES.includes(slot.item.type)" :name="slot.item.svg_key" :type="slot.item.type" class-name="w-6 h-6 text-primary-400" />
              <component v-else :is="slot.icon" class="w-5 h-5" :class="dragState.item?.type === slot.type ? 'text-primary-400' : 'text-muted/40'" />
              <span class="text-[7px] font-black uppercase tracking-widest truncate w-full text-center px-0.5" :class="dragState.item?.type === slot.type ? 'text-foreground' : 'text-muted/40'">{{ slot.label }}</span>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>

    <!-- Drag Ghost (Clash-Royale style) -->
    <Teleport to="body">
      <div v-if="dragState.active && dragState.item"
           class="fixed z-[2000] pointer-events-none -translate-x-1/2 -translate-y-1/2 w-20 h-20 rounded-2xl border-2 border-primary-500 bg-surface/90 backdrop-blur-xl shadow-2xl shadow-primary-500/40 flex items-center justify-center rotate-3 scale-110"
           :style="{ left: dragState.x + 'px', top: dragState.y + 'px' }">
        <ItemIcon v-if="COMBAT_SLOT_TYPES.includes(dragState.item.type)" :name="dragState.item.svg_key" :type="dragState.item.type" class-name="w-12 h-12 text-primary-400" />
        <Package v-else class="w-10 h-10 text-purple-400" />
      </div>
    </Teleport>

    <!-- Comparison Modal -->
    <CompareModal
      v-if="comparisonState.show"
      :show="comparisonState.show"
      :new-item="comparisonState.newItem"
      :current-item="comparisonState.currentItem"
      @close="comparisonState.show = false"
      @equip="handleEquipFromCompare"
    />
    
  </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted, computed, watch } from 'vue';
import { 
  Package, Frame, Type, Check, Sparkles, Archive, TrendingUp, 
  Dumbbell, Sword, Heart, Brain, Church, Trophy, ExternalLink, Activity, X, 
  ChevronDown, Flame, BookOpen, Swords, Info, ChevronRight, Users, Shield, Footprints,
  FlaskConical, Timer, Construction, Plus, Gift
} from 'lucide-vue-next';
import { useRoute } from 'vue-router';
import { useAuthStore } from '@/stores/auth';
import { useShopStore } from '@/stores/shop';
import { useI18nStore } from '@/stores/i18n';
import { useNotificationStore } from '@/stores/notification';
import AvatarFrame from '@/components/ui/AvatarFrame.vue';
import BackgroundEffect from '@/components/system/BackgroundEffect.vue';
import ChestOpening from '@/components/shop/ChestOpening.vue';
import ChestIcon from '@/components/ui/ChestIcon.vue';
import CompareModal from '@/components/modals/CompareModal.vue';
import ActiveEffects from '@/components/ui/ActiveEffects.vue';
import axios from 'axios';
import { useAudio } from '@/composables/useAudio';
import { isItemUpgrade, normalizeStats } from '@/composables/useItemUpgrade';
import ItemIcon from '@/components/ui/ItemIcon.vue';
import GearLoadout from '@/components/inventory/GearLoadout.vue';
import PostBackgroundPreview from '@/components/shop/PostBackgroundPreview.vue';
import { buildActiveBoosts } from '@/utils/activeBuffs';
import { normalizeRarity, rarityBadgeClass, rarityBorderClass, rarityCssClass, rarityLabel as rarityLabelUtil } from '@/utils/rarity';

const { playZip, playEquipBlip, playClickBlip } = useAudio();
const authStore = useAuthStore();
const shopStore = useShopStore();
const i18n = useI18nStore();
const route = useRoute();
const emit = defineEmits(['start', 'viewProfile']);
const notificationStore = useNotificationStore();
const inventory = computed(() => shopStore.inventory);
const loading = computed(() => shopStore.loading);
const totalInventoryItems = computed(() => inventory.value.length);
const currentTime = ref(new Date());
const equippingSlot = ref(null);
const recentlyEquipped = ref(false);
let timerInterval = null;

function isUpgrade(item, specificStat = null) {
  if (!item) return false;
  const stats = normalizeStats(item.stats);
  if (!stats || Object.keys(stats).length === 0) return false;
  const equipped = getEquippedItem(item.type);
  return isItemUpgrade({ item, equippedItem: equipped, specificStat });
}

const activePotions = computed(() => buildActiveBoosts(authStore.user, currentTime.value, i18n));

const combatStats = ref({
  total: 0,
  base: 0,
  gear: 0,
  buff: 0,
  multiplier: 1.0,
  critChance: 0,
  minDamage: 0,
  maxDamage: 0
});

const fetchStats = async () => {
  try {
    const res = await axios.get('/api/reps/stats');
    if (res.data.combatPower) {
      combatStats.value = {
        total: res.data.combatPower.total,
        base: res.data.combatPower.base,
        gear: res.data.combatPower.gear,
        buff: res.data.combatPower.buff,
        multiplier: res.data.combatPower.multiplier,
        critChance: res.data.combatPower.critChance,
        minDamage: res.data.combatPower.minDamage,
        maxDamage: res.data.combatPower.maxDamage
      };
    }
  } catch (e) {
    console.error('Error fetching combat stats:', e);
  }
};

// Watch for potion expiry to refresh combat stats in Armory
watch(() => activePotions.value.length, (newLen, oldLen) => {
  if (newLen < oldLen) {
    fetchStats();
    authStore.fetchProfile();
  }
});

const POTION_STAT_KEYS = ['str', 'dex', 'end', 'vig', 'int', 'fth'];

const isPotionTypeActive = (item) => {
  if (!item || !item.stats) return false;
  const user = authStore.user;
  if (!user) return false;
  const now = currentTime.value;

  // Damage-multiplier potion already running?
  if ((item.stats.multiplier || item.stats.damage_multiplier)
      && user.damage_multiplier_expiry && new Date(user.damage_multiplier_expiry) > now) {
    return true;
  }
  // Stat potion: any of its stats already buffed?
  const buffs = user.stat_buffs || {};
  for (const k of POTION_STAT_KEYS) {
    if ((item.stats[k] || item.stats[`${k}_bonus`]) && buffs[k] && new Date(buffs[k].expiry) > now) {
      return true;
    }
  }
  return false;
};


const activeTab = ref('combat'); 
const activeStashTab = ref('all');
const combatView = ref('gear');
const showDropdown = ref(false);
const showRarityDropdown = ref(false);
const selectedRarity = ref('all');

const categories = computed(() => {
  if (activeTab.value === 'combat') {
    return [
      { id: 'all', label: 'shop_cat_all', icon: Archive },
      { id: 'chests', label: 'shop_cat_chests', icon: Gift },
      { id: 'head', label: 'shop_cat_head', icon: Construction },
      { id: 'weapon', label: 'shop_cat_weapons', icon: Sword },
      { id: 'armor', label: 'shop_cat_armor', icon: Shield },
      { id: 'boots', label: 'shop_cat_boots', icon: Footprints },
      { id: 'consumable', label: 'shop_cat_consumables', icon: Flame },
      { id: 'bundle', label: 'shop_cat_bundles', icon: Package }
    ];
  } else {
    return [
      { id: 'all', label: 'shop_cat_all', icon: Archive },
      { id: 'title', label: 'shop_tab_titles', icon: Type },
      { id: 'border', label: 'shop_tab_borders', icon: Frame },
      { id: 'avatar', label: 'shop_tab_avatars', icon: Users },
      { id: 'post_background', label: 'shop_tab_post_backgrounds', icon: Activity },
      { id: 'background', label: 'shop_tab_backgrounds', icon: Sparkles }
    ];
  }
});

// Chests surfaced as item-like cards under the "Cofres" category.
const chestCards = computed(() => {
  const u = authStore.user || {};
  const defs = [
    { id: 'legendary', count: u.legendary_chests || 0, label: i18n.t('inv_vault_legendary'), rarity: i18n.t('rarity_legendary'), icon: Trophy,
      cardClass: 'border-amber-500/30 bg-amber-500/5', iconClass: 'text-amber-400', rarityClass: 'text-amber-400 border-amber-500/40', open: handleOpenLegendaryChest },
    { id: 'epic', count: u.epic_chests || 0, label: i18n.t('inv_vault_epic'), rarity: i18n.t('rarity_special'), icon: Archive,
      cardClass: 'border-purple-500/30 bg-purple-500/5', iconClass: 'text-purple-400', rarityClass: 'text-purple-400 border-purple-500/40', open: handleOpenEpicChest },
    { id: 'level', count: u.level_chests || 0, label: i18n.t('inv_vault_evolution'), rarity: i18n.t('rarity_rare'), icon: TrendingUp,
      cardClass: 'border-cyan-500/30 bg-cyan-500/5', iconClass: 'text-cyan-400', rarityClass: 'text-cyan-400 border-cyan-500/40', open: handleOpenLevelChest },
    { id: 'boss', count: u.boss_chests || 0, label: i18n.t('inv_vault_decrypted'), rarity: i18n.t('rarity_common'), icon: Gift,
      cardClass: 'border-primary-500/30 bg-primary-500/5', iconClass: 'text-primary-400', rarityClass: 'text-primary-400 border-primary-500/40', open: handleOpenChest },
  ];
  return defs.filter(c => c.count > 0);
});

const rarities = [
  { id: 'all', label: 'rarity_all', activeClass: 'bg-primary-500 text-white border-primary-500 shadow-lg shadow-primary-500/20' },
  { id: 'common', label: 'rarity_common', activeClass: 'bg-zinc-800 text-white border-zinc-700' },
  { id: 'rare', label: 'rarity_rare', activeClass: 'bg-blue-600 text-white border-blue-500 shadow-lg shadow-blue-500/20' },
  { id: 'especial', label: 'rarity_special', activeClass: 'bg-purple-600 text-white border-purple-500 shadow-lg shadow-purple-500/20' },
  { id: 'legendary', label: 'rarity_legendary', activeClass: 'bg-orange-600 text-white border-orange-500 shadow-lg shadow-orange-500/20' },
  { id: 'calistenico', label: 'rarity_calisthenic', activeClass: 'bg-[#ccff00] text-black border-[#ccff00] shadow-lg shadow-[#ccff00]/20' },
  { id: 'cosmico', label: 'rarity_cosmico', activeClass: 'bg-blue-500 text-white border-blue-400 shadow-lg shadow-blue-500/30' }
];

const selectedStat = ref(null);
const openCategories = ref({}); // tracks open/closed state per category type

const comparisonState = ref({
  show: false,
  newItem: null,
  currentItem: null
});

const showItemModal = ref(false);
const selectedItem = ref(null);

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
  damage_multiplier: i18n.t('stat_name_damage_multiplier'),
  crit_chance: i18n.t('stat_name_crit_chance'),
  crit_damage: i18n.t('stat_name_crit_damage'),
  duration: i18n.t('stat_name_duration'),
};

// Consumable buff length. Mirrors the backend default (shop.js uses
// stats.duration || 3600), so what we show matches what activation actually grants.
const formatDuration = (seconds) => {
  const s = Number(seconds) || 0;
  if (s <= 0) return '—';
  const hours = Math.floor(s / 3600);
  const minutes = Math.round((s % 3600) / 60);
  if (hours > 0) return minutes ? `${hours} h ${minutes} min` : `${hours} h`;
  return `${minutes} min`;
};

const getStatDiff = (stat, newValue) => {
  if (!authStore.user || !selectedItem.value) return 0;
  
  const equippedItem = getEquippedItem(selectedItem.value.type);
  if (!equippedItem || !equippedItem.stats) return newValue;
  
  const oldVal = equippedItem.stats[stat] || 0;
  return newValue - oldVal;
};

const openItemDetails = (item) => {
  if (!item) return;
  selectedItem.value = item;
  showItemModal.value = true;
};

const getRarityBadge = (item) => ({
  label: rarityLabelUtil(item?.rarity),
  classes: rarityBadgeClass(item?.rarity),
});

const startComparison = (item) => {
  comparisonState.value = {
    show: true,
    newItem: item,
    currentItem: getEquippedItem(item.type)
  };
};

const handleEquipFromCompare = async (item) => {
  comparisonState.value.show = false;
  await toggleEquip(item);
};

const toggleCategory = (type) => {
  // default is open (undefined = truthy), so first click closes
  const isOpening = openCategories.value[type] === false;
  openCategories.value[type] = isOpening ? true : false;
  
  if (isOpening) {
    markCategorySeen(type);
  }
};

const gearSlots = computed(() => [
  { type: 'head', label: i18n.t('inv_slot_helmet') || 'HELMET', icon: Construction }, // Using Construction for Helmet
  { type: 'weapon', label: i18n.t('inv_slot_weapon') || 'WEAPON', icon: Sword },
  { type: 'armor', label: i18n.t('inv_slot_armor') || 'ARMOR', icon: Shield },
  { type: 'boots', label: i18n.t('inv_slot_boots') || 'BOOTS', icon: Footprints } // Need to import these icons
]);

const loadoutSlots = computed(() => [
  { type: 'title', label: i18n.t('shop_tab_titles'), icon: Type },
  { type: 'border', label: i18n.t('shop_tab_borders'), icon: Frame },
  { type: 'avatar', label: i18n.t('shop_tab_avatars'), icon: Users },
  { type: 'post_background', label: i18n.t('shop_tab_post_backgrounds'), icon: Activity },
  { type: 'background', label: i18n.t('shop_tab_backgrounds'), icon: Sparkles }
]);

const equippedSummaryTitle = computed(() => (i18n.locale === 'es' ? 'Equipados' : 'Equipped'));
const equippedEmptyLabel = computed(() => (i18n.locale === 'es' ? 'Vacio' : 'Empty'));

const getSlotIcon = (type) => {
  const allSlots = [...gearSlots.value, ...loadoutSlots.value];
  return allSlots.find(s => s.type === type)?.icon || Package;
};

function getEquippedItem(type) {
  const equippedIdMap = {
    head: authStore.user?.equipped_head_id,
    weapon: authStore.user?.equipped_weapon_id,
    armor: authStore.user?.equipped_armor_id,
    boots: authStore.user?.equipped_boots_id,
    title: authStore.user?.equipped_title_id,
    border: authStore.user?.equipped_border_id,
    background: authStore.user?.equipped_background_id,
    post_background: authStore.user?.equipped_post_background_id,
    avatar: authStore.user?.equipped_avatar_id
  };
  const id = equippedIdMap[type];
  if (!id) return null;
  return inventory.value.find(item => (item.item_id || item.id) === id);
}

const equippedSummaryItems = computed(() => {
  const sourceSlots = activeTab.value === 'combat' ? gearSlots.value : loadoutSlots.value;
  return sourceSlots.map((slot) => ({
    ...slot,
    item: getEquippedItem(slot.type)
  }));
});

const equippedSummaryCount = computed(() => equippedSummaryItems.value.filter((slot) => !!slot.item).length);

const equippedStats = computed(() => {
  const stats = {
    str: 0,
    dex: 0,
    end: 0,
    vig: 0,
    int: 0,
    fth: 0,
    cha: 0,
    multiplier: 0,
    crit_chance: 0,
    crit_damage: 0
  };
  
  const slots = ['head', 'weapon', 'armor', 'boots'];
  slots.forEach(slot => {
    const item = getEquippedItem(slot);
    if (item && item.stats) {
      Object.entries(item.stats).forEach(([stat, val]) => {
        if (stats[stat] !== undefined) {
          stats[stat] += val;
        }
      });
    }
  });
  
  return stats;
});

const rpgStats = computed(() => [
  {
    key: 'str',
    name: i18n.t('codex_str_name'),
    quote: i18n.t('codex_str_quote'),
    description: i18n.t('codex_str_desc'),
    action: i18n.t('codex_str_action'),
    xpKey: 'str_xp',
    lvlKey: 'str_lvl',
    xpIntoKey: 'str_xp_into_level',
    xpForKey: 'str_xp_for_next_level',
    icon: Dumbbell,
    color: 'text-orange-500',
    borderColor: 'border-orange-500',
    bgLight: 'bg-orange-500/10',
    gradient: 'from-orange-500 to-red-600',
    effectLabel: i18n.t('battle_overhaul_str_desc'),
    links: [{ label: i18n.locale === 'es' ? 'ENTRENAR FUERZA' : 'TRAIN STRENGTH', to: '/?exercise=weighted_pullups', icon: Construction }]
  },
  {
    key: 'dex',
    name: i18n.t('codex_dex_name'),
    quote: i18n.t('codex_dex_quote'),
    description: i18n.t('codex_dex_desc'),
    action: i18n.t('codex_dex_action'),
    xpKey: 'dex_xp',
    lvlKey: 'dex_lvl',
    xpIntoKey: 'dex_xp_into_level',
    xpForKey: 'dex_xp_for_next_level',
    icon: Sword,
    color: 'text-cyan-400',
    borderColor: 'border-cyan-400',
    bgLight: 'bg-cyan-400/10',
    gradient: 'from-cyan-400 to-blue-500',
    effectLabel: i18n.t('battle_overhaul_dex_desc'),
    links: [{ label: i18n.locale === 'es' ? 'MEJORAR TÉCNICA' : 'IMPROVE TECHNIQUE', to: '/?exercise=muscleups', icon: Swords }]
  },
  {
    key: 'end',
    name: i18n.t('codex_end_name'),
    quote: i18n.t('codex_end_quote'),
    description: i18n.t('codex_end_desc'),
    action: i18n.t('codex_end_action'),
    xpKey: 'end_xp',
    lvlKey: 'end_lvl',
    xpIntoKey: 'end_xp_into_level',
    xpForKey: 'end_xp_for_next_level',
    icon: Activity,
    color: 'text-green-400',
    borderColor: 'border-green-400',
    bgLight: 'bg-green-400/10',
    gradient: 'from-green-400 to-emerald-600',
    effectLabel: i18n.t('battle_overhaul_end_desc'),
    links: [{ label: i18n.locale === 'es' ? 'AUMENTAR VOLUMEN' : 'BOOST VOLUME', to: '/?exercise=pushups', icon: TrendingUp }]
  },
  {
    key: 'vig',
    name: i18n.t('codex_vig_name'),
    quote: i18n.t('codex_vig_quote'),
    description: i18n.t('codex_vig_desc'),
    action: i18n.t('codex_vig_action'),
    xpKey: 'vig_xp',
    lvlKey: 'vig_lvl',
    xpIntoKey: 'vig_xp_into_level',
    xpForKey: 'vig_xp_for_next_level',
    icon: Heart,
    color: 'text-red-500',
    borderColor: 'border-red-500',
    bgLight: 'bg-red-500/10',
    gradient: 'from-red-500 to-cyan-600',
    effectLabel: i18n.t('battle_overhaul_vig_desc'),
    links: [{ label: i18n.locale === 'es' ? 'MANTENER RACHA' : 'KEEP STREAK', to: '/', icon: Flame }]
  },
  {
    key: 'int',
    name: i18n.t('codex_int_name'),
    quote: i18n.t('codex_int_quote'),
    description: i18n.t('codex_int_desc'),
    action: i18n.t('codex_int_action'),
    xpKey: 'int_xp',
    lvlKey: 'int_lvl',
    xpIntoKey: 'int_xp_into_level',
    xpForKey: 'int_xp_for_next_level',
    icon: Brain,
    color: 'text-blue-400',
    borderColor: 'border-blue-400',
    bgLight: 'bg-blue-400/10',
    gradient: 'from-blue-400 to-blue-600',
    effectLabel: i18n.t('battle_overhaul_int_desc'),
    links: [{ label: i18n.locale === 'es' ? 'GANAR CONOCIMIENTO' : 'ACQUIRE KNOWLEDGE', to: '/blog', icon: BookOpen }]
  },
  {
    key: 'fth',
    name: i18n.t('codex_fth_name'),
    quote: i18n.t('codex_fth_quote'),
    description: i18n.t('codex_fth_desc'),
    action: i18n.t('codex_fth_action'),
    xpKey: 'fth_xp',
    lvlKey: 'fth_lvl',
    xpIntoKey: 'fth_xp_into_level',
    xpForKey: 'fth_xp_for_next_level',
    icon: Church,
    color: 'text-yellow-400',
    borderColor: 'border-yellow-400',
    bgLight: 'bg-yellow-400/10',
    gradient: 'from-yellow-400 to-orange-500',
    effectLabel: i18n.t('battle_overhaul_fth_desc'),
    links: [{ label: i18n.locale === 'es' ? 'UNIRSE AL RAID' : 'JOIN RAID', to: '/', icon: Sparkles }]
  },
  {
    key: 'cha',
    name: i18n.t('codex_cha_name'),
    quote: i18n.t('codex_cha_quote'),
    description: i18n.t('codex_cha_desc'),
    action: i18n.t('codex_cha_action'),
    xpKey: 'cha_xp',
    lvlKey: 'cha_lvl',
    xpIntoKey: 'cha_xp_into_level',
    xpForKey: 'cha_xp_for_next_level',
    icon: Sparkles,
    color: 'text-cyan-400',
    borderColor: 'border-cyan-400',
    bgLight: 'bg-cyan-400/10',
    gradient: 'from-cyan-400 to-cyan-600',
    effectLabel: i18n.t('battle_overhaul_cha_desc'),
    links: [{ label: i18n.locale === 'es' ? 'CONECTAR' : 'CONNECT', to: '/social', icon: Users }]
  }
]);

const showChestModal = ref(false);
const openingChest = ref(false);
const chestReward = ref(null);
const reelItems = ref([]);

// Scroll lock when modal is active
watch([selectedStat, showChestModal], ([newStat, newChest]) => {
  if (newStat || newChest) {
    document.body.style.overflow = 'hidden';
  } else {
    document.body.style.overflow = '';
  }
});

const handleOpenChest = async () => {
  if (openingChest.value || authStore.user.boss_chests <= 0) return;
  openingChest.value = true;
  try {
    const res = await axios.post('/api/boss/open-chest');
    chestReward.value = res.data;
    reelItems.value = res.data.reel_items;
    showChestModal.value = true;
  } catch (error) {
    notificationStore.notify(error.response?.data?.message || 'Error al abrir cofre', 'error');
  } finally {
    openingChest.value = false;
  }
};

const handleOpenLegendaryChest = async () => {
  if (openingChest.value || authStore.user.legendary_chests <= 0) return;
  openingChest.value = true;
  try {
    const res = await axios.post('/api/boss/open-legendary-chest');
    chestReward.value = res.data;
    reelItems.value = res.data.reel_items;
    showChestModal.value = true;
  } catch (error) {
    notificationStore.notify(error.response?.data?.message || 'Error al abrir cofre legendario', 'error');
  } finally {
    openingChest.value = false;
  }
};

const handleOpenEpicChest = async () => {
  if (openingChest.value || authStore.user.epic_chests <= 0) return;
  openingChest.value = true;
  try {
    const res = await axios.post('/api/boss/open-epic-chest');
    chestReward.value = res.data;
    reelItems.value = res.data.reel_items;
    showChestModal.value = true;
  } catch (error) {
    notificationStore.notify(error.response?.data?.message || 'Error al abrir cofre épico', 'error');
  } finally {
    openingChest.value = false;
  }
};

const handleOpenLevelChest = async () => {
  if (openingChest.value) return;
  openingChest.value = true;
  try {
    const res = await axios.post('/api/boss/open-level-chest');
    chestReward.value = res.data.reward;
    reelItems.value = res.data.reel_items;
    showChestModal.value = true;
    if (authStore.user) authStore.user.level_chests--;
  } catch (err) { notificationStore.notify('Level chest decryption failed', 'error'); }
  finally { openingChest.value = false; }
};

const closeChestModal = async () => {
  showChestModal.value = false;
  await fetchInventory();
  await authStore.fetchProfile();
};

// Cuántos objetos distintos faltan por conseguir (sin consumibles ni lotes).
const collection = ref(null);
const fetchCollection = async () => {
  try {
    const { data } = await axios.get('/api/users/inventory/collection');
    collection.value = data;
  } catch (_) { collection.value = null; }
};

const fetchInventory = async () => {
  try {
    await Promise.all([shopStore.fetchInventory(true), fetchCollection()]);
  } catch (err) { console.error('Inventory sync error:', err); }
};

const groupedItems = computed(() => {
  const groups = {};
  let filtered = inventory.value;
  
  if (activeTab.value === 'combat') {
    filtered = filtered.filter(i => !i.is_customizable);
  } else {
    filtered = filtered.filter(i => i.is_customizable);
  }

  // Category filter
  if (activeStashTab.value !== 'all') {
    // Direct type match (head, weapon, etc)
    filtered = filtered.filter(i => i.type === activeStashTab.value);
  }

  // Rarity filter
  if (selectedRarity.value !== 'all') {
    // normalizeRarity absorbe los alias (epic→especial, cosmic→cosmico, …).
    filtered = filtered.filter(i => normalizeRarity(i.rarity) === normalizeRarity(selectedRarity.value));
  }

  filtered.forEach(item => {
    if (!groups[item.type]) groups[item.type] = [];
    groups[item.type].push(item);
  });
  return groups;
});

const isEquipped = (item) => {
  const id = item.item_id || item.id;
  if (item.type === 'head') return authStore.user?.equipped_head_id === id;
  if (item.type === 'weapon') return authStore.user?.equipped_weapon_id === id;
  if (item.type === 'armor') return authStore.user?.equipped_armor_id === id;
  if (item.type === 'boots') return authStore.user?.equipped_boots_id === id;
  if (item.type === 'title') return authStore.user?.equipped_title_id === id;
  if (item.type === 'border') return authStore.user?.equipped_border_id === id;
  if (item.type === 'background') return authStore.user?.equipped_background_id === id;
  if (item.type === 'post_background') return authStore.user?.equipped_post_background_id === id;
  if (item.type === 'avatar') return authStore.user?.equipped_avatar_id === id;
  return false;
};

const toggleEquip = async (item) => {
  const alreadyEquipped = isEquipped(item);
  const realId = item.item_id || item.id;
  const targetId = alreadyEquipped ? 0 : realId;
  playEquipBlip();
  try {
    await axios.post(`/api/shop/equip/${targetId}?type=${item.type}`);
    if (item.type === 'head') authStore.user.equipped_head_id = alreadyEquipped ? null : realId;
    else if (item.type === 'weapon') authStore.user.equipped_weapon_id = alreadyEquipped ? null : realId;
    else if (item.type === 'armor') authStore.user.equipped_armor_id = alreadyEquipped ? null : realId;
    else if (item.type === 'boots') authStore.user.equipped_boots_id = alreadyEquipped ? null : realId;
    else if (item.type === 'title') { authStore.user.equipped_title_id = alreadyEquipped ? null : realId; authStore.user.title_css = alreadyEquipped ? '' : item.css_value; authStore.user.title_name = alreadyEquipped ? '' : item.name; }
    else if (item.type === 'border') { authStore.user.equipped_border_id = alreadyEquipped ? null : realId; authStore.user.border_css = alreadyEquipped ? '' : item.css_value; }
    else if (item.type === 'background') { authStore.user.equipped_background_id = alreadyEquipped ? null : realId; authStore.user.background_css = alreadyEquipped ? '' : item.css_value; }
    else if (item.type === 'post_background') { authStore.user.equipped_post_background_id = alreadyEquipped ? null : realId; authStore.user.post_background_css = alreadyEquipped ? '' : item.css_value; }
    else if (item.type === 'avatar') { authStore.user.equipped_avatar_id = alreadyEquipped ? null : realId; authStore.user.avatar_css = alreadyEquipped ? '' : item.css_value; }
    
    // TACTILE FEEDBACK LOGIC
    equippingSlot.value = item.type;
    recentlyEquipped.value = true;
    setTimeout(() => {
      equippingSlot.value = null;
      recentlyEquipped.value = false;
    }, 400);

    // Refresh stats to show immediate impact in Armory Dashboard
    await authStore.fetchProfile();
    await fetchStats();
    
    notificationStore.notify(alreadyEquipped ? (i18n.locale === 'es' ? 'Desequipado' : 'Unequipped') : (i18n.locale === 'es' ? 'Equipado' : 'Equipped'), 'success');
  } catch (err) { notificationStore.notify(i18n.locale === 'es' ? 'Error al equipar' : 'Equip failed', 'error'); }
};

// --- Clash-Royale-style drag & drop equip ---
const COMBAT_SLOT_TYPES = ['head', 'weapon', 'armor', 'boots'];
const isDraggableItem = (item) => !!item && !isConsumableItem(item) && item.type !== 'bundle';

const rarityBorder = (rarity) => rarityBorderClass(rarity);

const dragState = ref({ active: false, item: null, x: 0, y: 0, hoverType: null });
const justDragged = ref(false);
let dragStartX = 0;
let dragStartY = 0;

const onItemPointerDown = (e, item) => {
  if (!isDraggableItem(item)) return;
  dragStartX = e.clientX;
  dragStartY = e.clientY;
  dragState.value = { active: false, item, x: e.clientX, y: e.clientY, hoverType: null };
  window.addEventListener('pointermove', onDragMove);
  window.addEventListener('pointerup', onDragEnd);
};

const onDragMove = (e) => {
  const st = dragState.value;
  if (!st.item) return;
  if (!st.active) {
    const dist = Math.hypot(e.clientX - dragStartX, e.clientY - dragStartY);
    if (dist < 8) return;
    st.active = true;
    document.body.style.userSelect = 'none';
  }
  st.x = e.clientX;
  st.y = e.clientY;
  const el = document.elementFromPoint(e.clientX, e.clientY);
  st.hoverType = el?.closest('[data-slot-type]')?.getAttribute('data-slot-type') || null;
};

const onDragEnd = async () => {
  window.removeEventListener('pointermove', onDragMove);
  window.removeEventListener('pointerup', onDragEnd);
  document.body.style.userSelect = '';
  const { active, item, hoverType } = dragState.value;
  dragState.value = { active: false, item: null, x: 0, y: 0, hoverType: null };
  if (!item || !active) return;
  justDragged.value = true;
  setTimeout(() => { justDragged.value = false; }, 50);
  if (hoverType === item.type && !isEquipped(item)) {
    await toggleEquip(item);
  }
};

const handleActivate = async (item) => {
  try {
    const realId = item.item_id || item.id;
    const res = await axios.post(`/api/shop/activate/${realId}`);
    notificationStore.notify(res.data.message, 'success');
    await fetchInventory();
    await authStore.fetchProfile();
    await fetchStats(); // Refresh combat stats for immediate feedback
  } catch (err) {
    notificationStore.notify(err.response?.data?.message || 'Error al activar', 'error');
  }
};

const totalChestCount = computed(() => {
  const user = authStore.user || {};
  return (
    (user.legendary_chests || 0) +
    (user.epic_chests || 0) +
    (user.level_chests || 0) +
    (user.boss_chests || 0)
  );
});

const hasAnyChest = computed(() => totalChestCount.value > 0);

const openBestChest = async () => {
  if (authStore.user?.legendary_chests > 0) return handleOpenLegendaryChest();
  if (authStore.user?.epic_chests > 0) return handleOpenEpicChest();
  if (authStore.user?.level_chests > 0) return handleOpenLevelChest();
  if (authStore.user?.boss_chests > 0) return handleOpenChest();
};

const isConsumableItem = (item) => item?.type === 'consumable' || item?.type === 'custom';

const isPrimaryActionDisabled = (item) => isConsumableItem(item) && isPotionTypeActive(item);

const getPrimaryActionLabel = (item) => {
  if (isConsumableItem(item)) {
    return isPotionTypeActive(item) ? i18n.t('inv_already_active') : i18n.t('inv_activate_module');
  }
  return isEquipped(item) ? i18n.t('inv_unlink_artifact') : i18n.t('btn_equip');
};

const handlePrimaryItemAction = async (item) => {
  if (isConsumableItem(item)) {
    await handleActivate(item);
    return;
  }
  await toggleEquip(item);
};

const markCategorySeen = async (type) => {
  const newItems = groupedItems.value[type]?.filter(i => i.is_new) || [];
  if (newItems.length === 0) return;
  
  try {
    // Mark all as seen sequentially to be safe, though parallel is faster
    await Promise.all(newItems.map(item => markSeen(item)));
    // After marking all as seen, refresh the main profile flag
    await authStore.fetchProfile();
  } catch (e) {
    console.error('Error marking category as seen:', e);
  }
};

const getCardClass = (item) => {
  if (isEquipped(item)) return 'ring-2 ring-blue-500 border-transparent bg-blue-500/5 cursor-pointer';
  // If not owned or not unlocked, show gray - but be sure it's not from the user inventory
  if (!item.owned && !item.is_unlocked) return 'opacity-60 grayscale';
  // `cosmico` caía en el gris del default por no estar contemplado aquí.
  if (normalizeRarity(item.rarity) === 'common') return 'border-gray-700 opacity-80 bg-background/20 cursor-pointer';
  return `${rarityBorderClass(item.rarity)} cursor-pointer`;
};

const getRarityClass = (rarity) => rarityCssClass(rarity);

// `cosmico` devolvía 'CÓSMICO' fijo en español pese a existir `rarity_cosmico`.
const getRarityLabel = (rarity) => rarityLabelUtil(rarity);

const markSeen = async (item) => {
  if (!item.is_new) return;
  try { 
    await axios.post(`/api/shop/mark-seen/${item.id}`); 
    item.is_new = false; 
    // Silently refresh profile to update navbar dot
    authStore.fetchProfile();
  } 
  catch (e) { console.error('Signalling error:', e); }
};

const hasNewInventoryOverall = computed(() => {
  return (authStore.user?.boss_chests > 0 || authStore.user?.legendary_chests > 0 || authStore.user?.has_new_inventory);
});

onMounted(async () => {
  // Deep-link: ?cat=chests (or any combat category) lands on that filter;
  // ?tab=customization opens the loadout/customization tab.
  const cat = route.query.cat;
  if (typeof cat === 'string' && cat) {
    activeTab.value = 'combat';
    activeStashTab.value = cat;
  } else if (route.query.tab === 'customization') {
    activeTab.value = 'customization';
    activeStashTab.value = 'all';
  }

  await Promise.all([fetchInventory(), authStore.fetchProfile(), fetchStats()]);

  timerInterval = setInterval(() => {
    currentTime.value = new Date();
  }, 1000);
});

onUnmounted(() => {
  if (timerInterval) clearInterval(timerInterval);
});
</script>

<style scoped>
.font-tight { font-family: 'Inter Tight', sans-serif; }
.animate-in { animation: fadeIn 0.8s cubic-bezier(0.16, 1, 0.3, 1); }

@keyframes fadeIn { from { opacity: 0; transform: translateY(15px); } to { opacity: 1; transform: translateY(0); } }

.fade-enter-active, .fade-leave-active { transition: opacity 0.3s ease; }
.fade-enter-from, .fade-leave-to { opacity: 0; }

/* Tactical Stat Cards */
.tactical-stat-card {
  position: relative;
  overflow: hidden;
  transition: all 0.4s cubic-bezier(0.23, 1, 0.32, 1);
}
.tactical-stat-card:hover {
  transform: translateY(-5px);
  background: rgba(255, 255, 255, 0.05);
  box-shadow: 0 15px 30px -10px rgba(0, 0, 0, 0.5);
}

/* Nexus Stash Slots */
.nexus-item {
  cursor: pointer;
  background: rgba(20, 20, 20, 0.4);
  backdrop-filter: blur(20px);
  overflow: hidden;
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.3);
}

.nexus-item:hover {
  transform: translateY(-5px);
  background: rgba(30, 30, 30, 0.6);
  box-shadow: 0 20px 40px rgba(0, 0, 0, 0.5);
}



/* Rarity Effects */
.rarity-common { --item-glow: rgba(148, 163, 184, 0.3); }
.rarity-rare { --item-glow: rgba(96, 165, 250, 0.3); }
.rarity-especial { --item-glow: rgba(168, 85, 247, 0.3); }
.rarity-legendary { --item-glow: rgba(245, 158, 11, 0.4); }
.rarity-calistenico { --item-glow: rgba(204, 255, 0, 0.5); }

/* Animations */
@keyframes bump {
  0% { transform: scale(1); }
  50% { transform: scale(1.4) translateY(-2px); color: #fff; text-shadow: 0 0 10px rgba(255,255,255,0.8); }
  100% { transform: scale(1); }
}
.animate-bump {
  animation: bump 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275);
}

@keyframes pulse-fast {
  0%, 100% { transform: scale(1); box-shadow: 0 0 0 transparent; }
  50% { transform: scale(1.05); box-shadow: 0 0 30px hsl(var(--primary) / 0.8); }
}
.animate-pulse-fast {
  animation: pulse-fast 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275);
}

@keyframes scan {
  from { top: -10%; }
  to { top: 110%; }
}
.animate-scan {
  animation: scan 4s linear infinite;
}

@keyframes shimmer {
  0% { transform: translateX(-100%); }
  100% { transform: translateX(100%); }
}
.animate-shimmer {
  animation: shimmer 2s infinite linear;
}

/* Deep selects for items in slots */
:deep(.nexus-item h4) {
  transition: color 0.3s ease;
}

/* Chest Buttons */
.tactical-chest-button {
  transition: all 0.3s ease;
}
.tactical-chest-button:hover {
  transform: translateY(-3px);
  box-shadow: 0 10px 40px -10px rgba(0, 0, 0, 0.6);
}
.tactical-chest-button:active {
  transform: scale(0.98);
}

/* ── Cosmic card: conic-gradient spinning border ── */
.cosmic-card {
  position: relative;
  border-color: transparent !important;
  overflow: visible !important;
  box-shadow:
    0 0 18px rgba(167, 139, 250, 0.55),
    0 0 40px rgba(56, 189, 248, 0.30),
    0 0 70px rgba(244, 114, 182, 0.20);
  animation: cosmic-card-glow 3s ease-in-out infinite;
}
.cosmic-card::before {
  content: "";
  position: absolute;
  inset: -3px;
  z-index: -1;
  border-radius: 1.6rem;
  background: conic-gradient(from var(--cosmic-angle, 0deg), #a78bfa, #38bdf8, #f472b6, #c084fc, #38bdf8, #f472b6, #a78bfa);
  animation: cosmic-card-spin 2s linear infinite;
  filter: blur(0.5px);
}
.cosmic-card::after {
  content: "";
  position: absolute;
  inset: 3px;
  z-index: 0;
  border-radius: 1.35rem;
  background: #0a0a0a;
}
.cosmic-card > * {
  position: relative;
  z-index: 1;
}

@property --cosmic-angle {
  syntax: '<angle>';
  initial-value: 0deg;
  inherits: false;
}
@keyframes cosmic-card-spin {
  to { --cosmic-angle: 360deg; }
}
@keyframes cosmic-card-glow {
  0%, 100% { box-shadow: 0 0 18px rgba(167,139,250,0.55), 0 0 40px rgba(56,189,248,0.30), 0 0 70px rgba(244,114,182,0.20); }
  33%       { box-shadow: 0 0 25px rgba(56,189,248,0.70),  0 0 55px rgba(244,114,182,0.40), 0 0 90px rgba(167,139,250,0.25); }
  66%       { box-shadow: 0 0 25px rgba(244,114,182,0.70), 0 0 55px rgba(167,139,250,0.40), 0 0 90px rgba(56,189,248,0.25); }
}

/* Slide Down Transition for categories */
.slide-down-enter-active, .slide-down-leave-active {
  transition: all 0.4s cubic-bezier(0.16, 1, 0.3, 1);
  max-height: 2000px;
}
.slide-down-enter-from, .slide-down-leave-to {
  opacity: 0;
  max-height: 0;
  transform: translateY(-20px);
}
</style>
