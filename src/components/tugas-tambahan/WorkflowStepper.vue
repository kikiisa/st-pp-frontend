<script setup>
import { Check } from '@lucide/vue'

const props = defineProps({
  current: {
    type: Number,
    default: 1,
  },
})

const steps = [
  { id: 1, label: 'Disposisi Kadis', caption: 'Penerima & catatan' },
  { id: 2, label: 'Penunjukan Tim', caption: 'Pilih pelaksana' },
  { id: 3, label: 'Laporan Akhir', caption: 'Ringkasan & evidence' },
]

function stateOf(stepId) {
  if (stepId < props.current) return 'done'
  if (stepId === props.current) return 'active'
  return 'todo'
}
</script>

<template>
  <ol class="grid grid-cols-3 gap-2" aria-label="Tahapan tugas tambahan">
    <li v-for="step in steps" :key="step.id" class="min-w-0">
      <div class="flex items-center gap-1.5">
        <span
          class="grid h-6 w-6 shrink-0 place-items-center rounded-full text-[10px] font-extrabold"
          :class="{
            'bg-[#e7f3ee] text-ok': stateOf(step.id) === 'done',
            'bg-brand text-paper': stateOf(step.id) === 'active',
            'bg-paper text-muted ring-1 ring-line': stateOf(step.id) === 'todo',
          }"
        >
          <Check
            v-if="stateOf(step.id) === 'done'"
            class="h-3.5 w-3.5"
            aria-hidden="true"
          />
          <span v-else>{{ step.id }}</span>
        </span>
        <span
          v-if="step.id < 3"
          class="h-px flex-1"
          :class="stateOf(step.id) === 'done' ? 'bg-ok/40' : 'bg-line'"
          aria-hidden="true"
        ></span>
      </div>
      <p
        class="mt-1.5 text-[9px] leading-tight font-bold"
        :class="
          stateOf(step.id) === 'todo' ? 'text-muted' : 'text-ink'
        "
      >
        {{ step.label }}
      </p>
      <p class="mt-0.5 text-[8px] leading-tight text-muted">
        {{ step.caption }}
      </p>
    </li>
  </ol>
</template>
