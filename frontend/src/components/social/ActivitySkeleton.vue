<template>
  <div class="os-card animate-pulse p-4 sm:p-6" aria-hidden="true">
    <div class="flex items-center gap-4">
      <i class="bone h-[68px] w-[68px] rounded-full"></i>
      <div class="flex-1 space-y-2.5"><i class="bone h-5 w-32"></i><i class="bone h-3 w-44"></i></div>
    </div>
    <div class="mt-5 flex gap-8"><i v-for="i in 3" :key="i" class="bone h-9 w-16"></i></div>
    <div class="mt-5 space-y-3">
      <div v-for="i in 2" :key="i" class="flex items-center gap-3"><i class="bone h-12 w-12"></i><i class="bone h-4 w-40"></i></div>
    </div>
  </div>
</template>

<style scoped>
.bone { display: block; border-radius: 6px; background: var(--os-panel-raised); }
.bone.rounded-full { border-radius: 9999px; }
</style>
