<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import {
  ArrowLeft,
  CalendarDays,
  Clock3,
  FileText,
  LoaderCircle,
  TriangleAlert,
} from '@lucide/vue'
import AppShell from '../components/AppShell.vue'
import BottomNav from '../components/BottomNav.vue'
import { getKegiatanTambahan } from '../services/kegiatanTambahan.service'
import { normalizeError } from '../services/error'

function monthValue(date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  return `${year}-${month}`
}

function formatDate(value) {
  if (!value) return '—'
  return new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date(`${value}T00:00:00`))
}

const route = useRoute()
const requestedPeriod = route.query.bulan
const initialPeriod =
  typeof requestedPeriod === 'string' && /^\d{4}-\d{2}$/.test(requestedPeriod)
    ? requestedPeriod
    : monthValue(new Date())
const selectedPeriod = ref(initialPeriod)
const items = ref([])
const meta = ref({ total: 0 })
const loading = ref(true)
const error = ref('')

const periodOptions = computed(() => {
  const current = new Date()
  return Array.from({ length: 12 }, (_, index) => {
    const date = new Date(current.getFullYear(), current.getMonth() - index, 1)
    const value = monthValue(date)
    return {
      value,
      label: new Intl.DateTimeFormat('id-ID', {
        month: 'long',
        year: 'numeric',
      }).format(date),
    }
  })
})

const selectedPeriodLabel = computed(
  () => periodOptions.value.find((item) => item.value === selectedPeriod.value)?.label,
)

async function loadKegiatan() {
  loading.value = true
  error.value = ''
  try {
    const result = await getKegiatanTambahan(selectedPeriod.value)
    items.value = result.items
    meta.value = result.meta
  } catch (err) {
    error.value = normalizeError(err).message
  } finally {
    loading.value = false
  }
}

onMounted(loadKegiatan)
watch(selectedPeriod, loadKegiatan)
</script>

<template>
  <AppShell>
    <header class="enter flex shrink-0 items-center gap-2.5 px-5 pt-5 pb-2">
      <RouterLink
        :to="{ name: 'beranda' }"
        class="icon-btn -ml-2"
        aria-label="Kembali ke beranda"
      >
        <ArrowLeft class="h-5 w-5" aria-hidden="true" />
      </RouterLink>
      <div class="min-w-0 flex-1">
        <p class="eyebrow">Agenda instansi</p>
        <h1 class="mt-0.5 truncate text-lg font-extrabold tracking-[-.02em]">
          Kegiatan Tambahan
        </h1>
      </div>
    </header>

    <main class="app-scroll flex-1 overflow-y-auto px-5 pt-2 pb-8">
      <section class="enter rounded-3xl border border-line bg-white p-4 shadow-soft">
        <label for="periode-kegiatan" class="text-[10px] font-bold text-muted">
          Pilih periode
        </label>
        <select
          id="periode-kegiatan"
          v-model="selectedPeriod"
          class="mt-1.5 h-11 w-full rounded-xl border border-line bg-paper px-3 text-[12px] font-bold text-ink outline-none transition focus:border-brand"
        >
          <option v-for="period in periodOptions" :key="period.value" :value="period.value">
            {{ period.label }}
          </option>
        </select>
        <p class="mt-2 text-[10px] text-muted">
          {{ meta.total || 0 }} kegiatan pada {{ selectedPeriodLabel }}
        </p>
      </section>

      <div
        v-if="error"
        class="enter mt-3 flex items-start gap-2 rounded-2xl border border-danger/20 bg-danger-soft/60 p-3 text-[11px] leading-relaxed text-danger"
        role="alert"
      >
        <TriangleAlert class="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{{ error }}</span>
      </div>

      <div
        v-if="loading"
        class="mt-10 flex items-center justify-center gap-2 text-[11px] font-semibold text-muted"
      >
        <LoaderCircle class="h-4 w-4 animate-spin text-brand" aria-hidden="true" />
        Memuat kegiatan tambahan…
      </div>

      <section v-else class="enter mt-4 space-y-3" aria-label="Daftar kegiatan tambahan">
        <article
          v-for="item in items"
          :key="item.id"
          class="rounded-3xl border border-line bg-white p-4 shadow-soft"
        >
          <div class="flex items-start gap-3">
            <span class="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand">
              <CalendarDays class="h-4 w-4" aria-hidden="true" />
            </span>
            <div class="min-w-0 flex-1">
              <h2 class="text-[13px] leading-snug font-extrabold">{{ item.namaKegiatan }}</h2>
              <p class="mt-1 text-[10.5px] text-muted">{{ formatDate(item.tanggal) }}</p>
            </div>
          </div>
          <p class="mt-3 inline-flex items-center gap-1.5 rounded-full bg-paper px-2.5 py-1 text-[10px] font-semibold text-muted">
            <Clock3 class="h-3.5 w-3.5 text-brand" aria-hidden="true" />
            {{ item.jamMulai }}–{{ item.jamSelesai }} WITA
          </p>
          <p v-if="item.keterangan" class="mt-3 flex gap-1.5 text-[10.5px] leading-relaxed text-muted">
            <FileText class="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand" aria-hidden="true" />
            {{ item.keterangan }}
          </p>
        </article>

        <div
          v-if="!items.length"
          class="rounded-3xl border border-line bg-white p-6 text-center text-[11px] text-muted shadow-soft"
        >
          Belum ada kegiatan tambahan pada periode ini.
        </div>
      </section>
    </main>

    <BottomNav />
  </AppShell>
</template>
