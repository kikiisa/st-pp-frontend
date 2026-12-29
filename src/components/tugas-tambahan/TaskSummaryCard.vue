<script setup>
import { computed } from 'vue'
import {
  Building2,
  CalendarClock,
  Clock,
  Flag,
  MapPin,
} from '@lucide/vue'

const props = defineProps({
  task: {
    type: Object,
    required: true,
  },
})

const prioritasMap = {
  tinggi: { label: 'Prioritas Tinggi', tone: 'bg-danger-soft text-danger' },
  sedang: {
    label: 'Prioritas Sedang',
    tone: 'bg-[#fbf3df] text-[#8a5a0b]',
  },
  rendah: { label: 'Prioritas Rendah', tone: 'bg-brand-50 text-brand' },
}

const statusMap = {
  belum_selesai: { label: 'Proses', tone: 'bg-[#fbf3df] text-[#8a5a0b]' },
  selesai: { label: 'Selesai', tone: 'bg-[#e7f3ee] text-ok' },
}

const prioritas = computed(
  () => prioritasMap[props.task?.prioritas] || prioritasMap.sedang,
)
const status = computed(
  () => statusMap[props.task?.status] || statusMap.belum_selesai,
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
  <section
    class="rounded-3xl border border-line bg-white p-4 shadow-soft"
    aria-label="Ringkasan tugas"
  >
    <div class="flex items-start justify-between gap-2">
      <div class="min-w-0">
        <p
          class="text-[9px] font-semibold tracking-wider text-muted uppercase"
        >
          {{ task.kode }}
        </p>
        <h2 class="mt-1 text-[15px] leading-snug font-extrabold">
          {{ task.judul }}
        </h2>
      </div>
      <span
        class="shrink-0 rounded-full px-2.5 py-1 text-[9.5px] font-bold"
        :class="status.tone"
      >
        {{ status.label }}
      </span>
    </div>

    <p class="mt-2.5 text-[10.5px] leading-relaxed text-muted">
      {{ task.ringkasan }}
    </p>

    <div class="mt-3 flex flex-wrap gap-1.5">
      <span
        class="inline-flex items-center gap-1 rounded-full px-2 py-1 text-[9px] font-semibold"
        :class="prioritas.tone"
      >
        <Flag class="h-3 w-3" aria-hidden="true" />
        {{ prioritas.label }}
      </span>
      <span
        class="inline-flex items-center gap-1 rounded-full bg-paper px-2 py-1 text-[9px] font-semibold text-muted"
      >
        <Building2 class="h-3 w-3" aria-hidden="true" />
        {{ task.opd }}
      </span>
      <span
        class="inline-flex items-center gap-1 rounded-full bg-paper px-2 py-1 text-[9px] font-semibold text-muted"
      >
        <MapPin class="h-3 w-3" aria-hidden="true" />
        {{ task.bidang }}
      </span>
      <span
        class="inline-flex items-center gap-1 rounded-full bg-paper px-2 py-1 text-[9px] font-semibold text-muted"
      >
        <CalendarClock class="h-3 w-3" aria-hidden="true" />
        Mulai {{ formatDate(task.tanggalMulai) }}
      </span>
      <span
        class="inline-flex items-center gap-1 rounded-full bg-paper px-2 py-1 text-[9px] font-semibold text-muted"
      >
        <Clock class="h-3 w-3" aria-hidden="true" />
        Tenggat
        {{
          formatDate(task.tenggatWaktu, {
            hour: '2-digit',
            minute: '2-digit',
          })
        }}
      </span>
    </div>
  </section>
</template>
