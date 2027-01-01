<script setup>
import { APP_VERSION_LABEL } from '../version'

defineProps({
  // 'dark' untuk latar gelap (splash), 'light' untuk latar terang.
  tone: {
    type: String,
    default: 'light',
  },
  compact: {
    type: Boolean,
    default: false,
  },
})
</script>

<template>
  <footer
    class="text-center"
    :class="compact ? 'pt-1' : 'pt-2'"
    aria-label="Versi aplikasi"
  >
    <p
      :class="[
        compact ? 'text-[8.5px]' : 'text-[9px]',
        tone === 'dark' ? 'text-paper/45' : 'text-muted',
      ]"
    >
      ST-PP {{ APP_VERSION_LABEL }}
    </p>
  </footer>
</template>
