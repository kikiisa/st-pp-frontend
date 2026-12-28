<script setup>
import { computed, ref } from 'vue'
import { Braces, ChevronDown } from '@lucide/vue'

const props = defineProps({
  payload: {
    type: Object,
    required: true,
  },
})

const open = ref(false)
const json = computed(() => JSON.stringify(props.payload, null, 2))
</script>

<template>
  <details
    class="mt-5 rounded-2xl border border-line bg-white/70"
    @toggle="open = $event.target.open"
  >
    <summary
      class="flex cursor-pointer list-none items-center justify-between gap-2 px-3.5 py-3 text-[9.5px] font-bold text-muted"
    >
      <span class="flex items-center gap-1.5">
        <Braces class="h-3.5 w-3.5 text-brand" aria-hidden="true" />
        Payload JSON (real-time)
      </span>
      <ChevronDown
        class="h-3.5 w-3.5 transition-transform"
        :class="open ? 'rotate-180' : ''"
        aria-hidden="true"
      />
    </summary>
    <pre
      v-if="open"
      class="app-scroll max-h-64 overflow-auto border-t border-line/80 px-3.5 py-3 text-[9px] leading-relaxed text-ink/80"
      >{{ json }}</pre
    >
  </details>
</template>
