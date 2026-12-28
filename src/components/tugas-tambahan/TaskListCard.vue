<script setup>
import { computed } from 'vue'
import { ArrowRight, CalendarClock, MapPin } from '@lucide/vue'

const props = defineProps({
  task: {
    type: Object,
    required: true,
  },
  statusLabel: {
    type: String,
    required: true,
  },
  statusTone: {
    type: String,
    required: true,
  },
  meta: {
    type: String,
    default: '',
  },
  actionLabel: {
    type: String,
    default: 'Buka',
  },
})

const emit = defineEmits(['open'])

const prioritasMap = {
  tinggi: { label: 'Tinggi', tone: 'bg-danger-soft text-danger' },
  sedang: { label: 'Sedang', tone: 'bg-[#fbf3df] text-[#8a5a0b]' },
  rendah: { label: 'Rendah', tone: 'bg-brand-50 text-brand' },
}

const prioritas = computed(
  () => prioritasMap[props.task?.prioritas] || prioritasMap.sedang,
)

function formatDate(value, options = {}) {
  if (!value) return '—'
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    ...options,
  }).format(new Date(value))
}
</script>

<template>
  <article class="rounded-3xl border border-line bg-white p-4 shadow-soft">
    <div class="flex items-start justify-between gap-2">
      <div class="min-w-0">
        <p class="text-[9px] font-semibold tracking-wider text-muted uppercase">
          {{ task.kode }}
        </p>
        <h3 class="mt-1 text-[12.5px] leading-snug font-extrabold">
          {{ task.judul }}
        </h3>
      </div>
      <span
        class="shrink-0 rounded-full px-2 py-1 text-[9px] font-bold"
        :class="statusTone"
      >
        {{ statusLabel }}
      </span>
    </div>

    <div class="mt-2.5 flex flex-wrap gap-1.5">
      <span
        class="rounded-full px-2 py-1 text-[9px] font-semibold"
        :class="prioritas.tone"
      >
        Prioritas {{ prioritas.label }}
      </span>
      <span
        class="inline-flex items-center gap-1 rounded-full bg-paper px-2 py-1 text-[9px] font-semibold text-muted"
      >
        <CalendarClock class="h-3 w-3" aria-hidden="true" />
        {{ formatDate(task.tenggatWaktu) }}
      </span>
      <span
        class="inline-flex items-center gap-1 rounded-full bg-paper px-2 py-1 text-[9px] font-semibold text-muted"
      >
        <MapPin class="h-3 w-3" aria-hidden="true" />
        {{ task.bidang }}
      </span>
    </div>

    <p class="mt-2.5 line-clamp-2 text-[10.5px] leading-relaxed text-muted">
      {{ task.ringkasan }}
    </p>

    <div
      class="mt-3 flex items-center justify-between gap-3 border-t border-line/80 pt-3"
    >
      <p class="min-w-0 truncate text-[9.5px] font-semibold text-muted">
        {{ meta }}
      </p>
      <button
        type="button"
        class="pressable inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-xl bg-brand px-3 text-[10.5px] font-bold text-paper"
        @click="emit('open', task)"
      >
        {{ actionLabel }}
        <ArrowRight class="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </div>
  </article>
</template>
