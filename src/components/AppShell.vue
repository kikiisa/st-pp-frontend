<script setup>
defineProps({
  shellClass: {
    type: String,
    default: 'bg-paper',
  },
})
</script>

<template>
  <div class="ambient" aria-hidden="true" />

  <div class="relative z-10 flex min-h-[100dvh] justify-center sm:px-6 sm:py-6">
    <div
      class="app-shell relative flex h-[100dvh] w-full max-w-[430px] flex-col overflow-hidden sm:h-[calc(100dvh-3rem)] sm:rounded-[2.25rem] sm:shadow-lift sm:ring-1 sm:ring-ink/10"
      :class="shellClass"
    >
      <slot />
    </div>
  </div>
</template>
