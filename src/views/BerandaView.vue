<script setup>
import { computed, onMounted, ref } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import {
  ArrowRight,
  Bell,
  CalendarClock,
  CalendarDays,
  ChevronDown,
  CircleCheck,
  ClipboardList,
  Clock,
  Info,
  LifeBuoy,
  ListChecks,
  LoaderCircle,
  MapPin,
  Percent,
  RefreshCw,
  RotateCcwClock,
  ShieldCheck,
  Target,
  TriangleAlert,
  X,
} from '@lucide/vue'
import AppShell from '../components/AppShell.vue'
import BottomNav from '../components/BottomNav.vue'
import { useAuthStore } from '../stores/auth'
import { getEstimasi } from '../services/tpp.service'
import { getNotifikasi, markNotifRead } from '../services/notifikasi.service'
import { getTugasTambahan } from '../services/tugasTambahan.service'
import { getKegiatanTambahan } from '../services/kegiatanTambahan.service'
import { normalizeError } from '../services/error'

const auth = useAuthStore()
const router = useRouter()

const ringkasan = ref(null)
const loading = ref(true)
const loadError = ref('')
const notifItems = ref([])
const notifMeta = ref({ belumDibaca: 0 })
const notifLoading = ref(false)
const notifError = ref('')
const tugasItems = ref([])
const tugasMeta = ref({ total: 0, belumSelesai: 0 })
const tugasLoading = ref(false)
const tugasError = ref('')
const kegiatanItems = ref([])
const kegiatanMeta = ref({ total: 0 })
const kegiatanLoading = ref(false)
const kegiatanError = ref('')

function monthValue(date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  return `${year}-${month}`
}

const kegiatanPeriod = ref(monthValue(new Date()))
const kegiatanPeriods = computed(() => {
  const current = new Date()
  return Array.from({ length: 12 }, (_, index) => {
    const date = new Date(current.getFullYear(), current.getMonth() - index, 1)
    return {
      value: monthValue(date),
      label: new Intl.DateTimeFormat('id-ID', {
        month: 'long',
        year: 'numeric',
      }).format(date),
    }
  })
})

const initials = computed(() => {
  const name = auth.displayName || ''
  const parts = name.split(' ').filter(Boolean).slice(0, 2)
  return parts.map((part) => part[0]).join('').toUpperCase() || 'RA'
})

const amount = ref(0)
const rupiah = (value) => 'Rp ' + new Intl.NumberFormat('id-ID').format(value ?? 0)
const rupiahOrDash = (value) =>
  value === null || value === undefined ? '—' : rupiah(value)

function formatDate(value, options = {}) {
  if (!value) return '—'
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    ...options,
  }).format(new Date(value))
}

function animateAmount(target) {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  if (reduce || !target) {
    amount.value = target || 0
    return
  }
  const started = performance.now()
  const duration = 1100
  const tick = (now) => {
    const progress = Math.min(1, (now - started) / duration)
    const eased = 1 - Math.pow(1 - progress, 3)
    amount.value = Math.round((target * eased) / 500) * 500
    if (progress < 1) {
      requestAnimationFrame(tick)
    } else {
      amount.value = target
    }
  }
  requestAnimationFrame(tick)
}

const notifDialog = ref(null)
const openNotif = () => {
  notifDialog.value?.showModal()
  loadNotifikasi()
}
const closeNotif = () => notifDialog.value?.close()

const iconByKode = {
  TERLAMBAT_PRESENSI: Clock,
  CAPAIAN_SKP: Target,
  PPH21: Percent,
  TUGAS: ClipboardList,
  TGR: TriangleAlert,
}

const deductions = computed(() =>
  (ringkasan.value?.rincian?.komponenPotongan ?? []).map((item, index) => ({
    ...item,
    id: `${item.kode}-${index}`,
    icon: iconByKode[item.kode] || Info,
    tone:
      item.kode === 'DINAMIS'
        ? 'bg-brand-50 text-brand'
        : 'bg-danger-soft text-danger',
    value: `−${rupiah(item.nominal)}`,
  })),
)

const totalPotonganLabel = computed(() =>
  ringkasan.value?.totalPotongan === null ||
  ringkasan.value?.totalPotongan === undefined
    ? '—'
    : `−${rupiah(ringkasan.value.totalPotongan)}`,
)

const tppBersihLabel = computed(() => {
  if (loading.value) return ''
  if (
    ringkasan.value?.tppBersih === null ||
    ringkasan.value?.tppBersih === undefined
  ) {
    return '—'
  }
  return rupiah(amount.value)
})

const rincianNote = computed(() =>
  ringkasan.value?.final
    ? 'Data final tersimpan'
    : 'Estimasi sebelum finalisasi',
)

const notifIcon = (ikon) => {
  if (ikon === 'circle-check') return CircleCheck
  if (ikon === 'refresh-cw') return RefreshCw
  if (ikon === 'clock') return Clock
  return Info
}

const notifications = computed(() =>
  notifItems.value.map((item) => ({
    ...item,
    icon: notifIcon(item.ikon),
    tone:
      item.tone ||
      (item.tipe === 'warning'
        ? 'bg-danger-soft text-danger'
        : 'bg-brand-50 text-brand'),
    date: formatDate(item.tanggal),
  })),
)

const tugasStatusMap = {
  belum_selesai: { label: 'Berjalan', tone: 'bg-brand-50 text-brand' },
  terlambat: { label: 'Terlambat', tone: 'bg-danger-soft text-danger' },
  selesai: { label: 'Selesai', tone: 'bg-[#e7f3ee] text-ok' },
}

const prioritasMap = {
  tinggi: { label: 'Tinggi', tone: 'bg-danger-soft text-danger' },
  sedang: { label: 'Sedang', tone: 'bg-[#fbf3df] text-[#8a5a0b]' },
  rendah: { label: 'Rendah', tone: 'bg-brand-50 text-brand' },
}

function sisaWaktu(value) {
  const diff = new Date(value).getTime() - Date.now()
  if (diff <= 0) return 'Melewati tenggat'
  const hours = Math.ceil(diff / 3600000)
  if (hours < 24) return `${hours} jam lagi`
  return `${Math.ceil(hours / 24)} hari lagi`
}

const tugasList = computed(() =>
  tugasItems.value.map((item) => {
    const status = tugasStatusMap[item.status] || tugasStatusMap.belum_selesai
    const prioritas = prioritasMap[item.prioritas] || prioritasMap.sedang
    return {
      ...item,
      statusLabel: status.label,
      statusTone: status.tone,
      prioritasLabel: prioritas.label,
      prioritasTone: prioritas.tone,
      deadlineLabel: formatDate(item.tenggatWaktu, {
        hour: '2-digit',
        minute: '2-digit',
      }),
      waktuLabel:
        item.status === 'selesai'
          ? `Selesai ${formatDate(item.laporan?.tanggalSelesai)}`
          : sisaWaktu(item.tenggatWaktu),
    }
  }),
)

const quickActions = computed(() => [
  {
    action: 'riwayat',
    icon: RotateCcwClock,
    title: 'Riwayat',
    caption: '12 bulan',
  },
  {
    action: 'bantuan',
    icon: LifeBuoy,
    title: 'Pengaduan',
    caption: 'Alur resmi',
  },
])

const statusLabel = computed(() => {
  if (!ringkasan.value) return 'Memuat'
  if (ringkasan.value.status === 'final') return 'Final'
  if (ringkasan.value.status === 'estimasi') return 'Estimasi'
  return ringkasan.value.status
})

const sinkronLabel = computed(() =>
  ringkasan.value?.meta?.sinkron
    ? `Sinkron ${formatDate(ringkasan.value.meta.sinkron, {
        hour: '2-digit',
        minute: '2-digit',
      })}`
    : 'Sinkron dengan SIMGAJI & SIMPEG',
)

const todayLabel = computed(() =>
  new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date()),
)

async function loadRingkasan() {
  loading.value = true
  loadError.value = ''
  try {
    const data = await getEstimasi()
    ringkasan.value = data
    animateAmount(data?.tppBersih)
  } catch (error) {
    loadError.value = normalizeError(error).message
  } finally {
    loading.value = false
  }
}

async function loadTugasTambahan() {
  if (!auth.isPegawai) return
  tugasLoading.value = true
  tugasError.value = ''
  try {
    const result = await getTugasTambahan({ per_page: 5 })
    tugasItems.value = result.items
    tugasMeta.value = result.meta
  } catch (error) {
    tugasError.value = normalizeError(error).message
  } finally {
    tugasLoading.value = false
  }
}

async function loadKegiatanTambahan() {
  kegiatanLoading.value = true
  kegiatanError.value = ''
  try {
    const result = await getKegiatanTambahan(kegiatanPeriod.value)
    kegiatanItems.value = result.items
    kegiatanMeta.value = result.meta
  } catch (error) {
    kegiatanError.value = normalizeError(error).message
  } finally {
    kegiatanLoading.value = false
  }
}

function openKegiatanTambahan() {
  router.push({
    name: 'kegiatan-tambahan',
    query: { bulan: kegiatanPeriod.value },
  })
}

function openTugasDetail(item) {
  router.push({ name: 'tugas-tambahan-detail', params: { id: item.id } })
}

async function loadNotifikasi() {
  notifLoading.value = true
  notifError.value = ''
  try {
    const result = await getNotifikasi({ per_page: 20 })
    notifItems.value = result.items
    notifMeta.value = result.meta
  } catch (error) {
    notifError.value = normalizeError(error).message
  } finally {
    notifLoading.value = false
  }
}

async function readNotification(item) {
  if (item.dibaca) return
  try {
    await markNotifRead(item.id)
    const source = notifItems.value.find((entry) => entry.id === item.id)
    if (source) source.dibaca = true
    notifMeta.value = {
      ...notifMeta.value,
      belumDibaca: Math.max(0, (notifMeta.value.belumDibaca || 1) - 1),
    }
  } catch {
    notifError.value = 'Gagal menandai notifikasi sebagai dibaca.'
  }
}

async function handleQuickAction(action) {
  if (action === 'riwayat') {
    router.push({ name: 'riwayat' })
    return
  }
  router.push({ name: 'bantuan' })
}

function openRincian() {
  router.push({
    name: 'rincian',
    params: { periode: ringkasan.value?.periode || 'terbaru' },
  })
}

function openRiwayat() {
  closeNotif()
  router.push({ name: 'riwayat' })
}

onMounted(() => {
  loadRingkasan()
  loadNotifikasi()
  loadTugasTambahan()
  loadKegiatanTambahan()
})
</script>

<template>
  <AppShell>
    <a
      href="#main"
      class="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-50 focus:rounded-lg focus:bg-ink focus:px-4 focus:py-2 focus:text-sm focus:text-paper"
      >Lewati ke konten</a
    >

    <header class="shrink-0 px-5 pt-5 pb-3">
      <div class="flex items-center justify-between gap-3">
        <div class="flex items-center gap-3">
          <div
            class="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-brand text-[12px] font-bold text-paper shadow-sm ring-2 ring-white"
          >
            {{ initials }}
          </div>
          <div class="min-w-0">
            <p class="text-[10px] font-medium text-muted">
              {{ todayLabel }}
            </p>
            <p class="truncate text-[14px] leading-tight font-extrabold">
              {{ auth.displayName }}
            </p>
          </div>
        </div>
        <button
          type="button"
          class="icon-btn relative shrink-0"
          aria-label="Buka notifikasi"
          @click="openNotif"
        >
          <Bell class="h-5 w-5" aria-hidden="true" />
          <span
            v-if="notifMeta.belumDibaca > 0"
            class="absolute top-2.5 right-2.5 h-2 w-2 rounded-full bg-danger ring-2 ring-paper"
          />
        </button>
      </div>
    </header>

    <main id="main" class="app-scroll flex-1 overflow-y-auto px-5 pb-8">
      <div
        v-if="loadError"
        class="enter mb-3 flex items-start gap-2 rounded-2xl border border-danger/20 bg-danger-soft/60 p-3 text-[11px] leading-relaxed text-danger"
        role="alert"
      >
        <TriangleAlert class="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{{ loadError }}</span>
      </div>

      <div
        v-if="ringkasan?.alasanDataKurang?.length"
        class="enter mb-3 flex items-start gap-2 rounded-2xl border border-[#f3dfb8] bg-[#fbf3df] p-3 text-[11px] leading-relaxed text-[#8a5a0b]"
        role="status"
      >
        <Info class="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <ul class="space-y-1">
          <li v-for="item in ringkasan.alasanDataKurang" :key="item.field">
            <span class="font-bold">{{ item.field }}</span>
            <span> · {{ item.alasan }}</span>
          </li>
        </ul>
      </div>

      <section class="enter" aria-labelledby="tpp-heading">
        <div class="flex items-end justify-between gap-3">
          <div>
            <p class="eyebrow">Periode berjalan</p>
            <h1
              id="tpp-heading"
              class="mt-1 text-[1.3rem] leading-tight font-extrabold tracking-[-.02em]"
            >
              TPP {{ ringkasan?.label || 'Desember 2026' }}
            </h1>
          </div>
          <a
            href="#"
            class="chip shrink-0 hover:border-brand/30"
            @click.prevent
          >
            Ganti
            <ChevronDown class="h-3.5 w-3.5 text-muted" aria-hidden="true" />
          </a>
        </div>

        <div
          class="relative mt-3 overflow-hidden rounded-[1.75rem] bg-brand-900 p-5 text-paper shadow-soft"
        >
          <svg
            class="pointer-events-none absolute -top-16 -right-14 h-52 w-52 text-brand-100/10"
            viewBox="0 0 100 100"
            fill="none"
            aria-hidden="true"
          >
            <circle cx="50" cy="50" r="48" stroke="currentColor" />
            <circle cx="50" cy="50" r="34" stroke="currentColor" />
            <circle cx="50" cy="50" r="20" stroke="currentColor" />
          </svg>

          <div class="relative flex items-center justify-between gap-3">
            <p
              class="text-[9px] font-semibold tracking-[.16em] text-brand-100/70 uppercase"
            >
              TPP bersih diterima
            </p>
            <span
              class="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 text-[9px] font-semibold text-brand-100 ring-1 ring-white/15"
            >
              <CircleCheck
                class="h-3 w-3 text-brand-200"
                aria-hidden="true"
              />
              {{ statusLabel }}
            </span>
          </div>

          <p
            class="tabular relative mt-3 flex items-center gap-2 text-[2.2rem] leading-none font-extrabold tracking-[-.04em]"
          >
            <LoaderCircle
              v-if="loading"
              class="h-6 w-6 animate-spin text-brand-100"
              aria-hidden="true"
            />
            <span v-else>{{ tppBersihLabel }}</span>
          </p>

          <div
            class="relative mt-2.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[10.5px] text-brand-100/80"
          >
            <span>{{ formatDate(ringkasan?.tanggalSalur) }}</span>
            <template v-if="ringkasan?.perubahanLabel">
              <span class="h-1 w-1 rounded-full bg-brand-100/40" />
              <span class="text-[#f2c6b6]">{{ ringkasan.perubahanLabel }}</span>
            </template>
          </div>

          <div class="relative mt-5 grid grid-cols-2 gap-2.5">
            <div
              class="rounded-2xl bg-white/[.07] p-3 ring-1 ring-white/10"
            >
              <p
                class="text-[9px] font-semibold tracking-wider text-brand-100/70 uppercase"
              >
                Pagu maksimal
              </p>
              <p class="tabular mt-1 text-[13px] font-bold">
                {{ rupiahOrDash(ringkasan?.paguMaksimal) }}
              </p>
            </div>
            <div
              class="rounded-2xl bg-white/[.07] p-3 ring-1 ring-white/10"
            >
              <p
                class="text-[9px] font-semibold tracking-wider text-brand-100/70 uppercase"
              >
                Total potongan
              </p>
              <p class="tabular mt-1 text-[13px] font-bold text-[#f2c6b6]">
                {{ totalPotonganLabel }}
              </p>
            </div>
          </div>

          <a
            href="#"
            class="group relative mt-4 flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-paper text-[13px] font-bold text-ink transition hover:bg-white active:scale-[.99]"
            @click.prevent="openRincian"
          >
            Lihat rincian
            <ArrowRight class="arrow-slide h-4 w-4" aria-hidden="true" />
          </a>
        </div>
      </section>

      <section class="enter mt-5" style="--d: 0.04s" aria-labelledby="kegiatan-heading">
        <div class="mb-2 flex items-end justify-between gap-3">
          <div>
            <p class="eyebrow">Agenda bulan berjalan</p>
            <h2
              id="kegiatan-heading"
              class="mt-0.5 flex items-center gap-1.5 text-[13px] font-extrabold"
            >
              <CalendarDays class="h-4 w-4 text-brand" aria-hidden="true" />
              Kegiatan Tambahan
            </h2>
          </div>
          <button
            type="button"
            class="pressable inline-flex min-h-[32px] shrink-0 items-center gap-1 rounded-xl bg-brand px-2.5 text-[9.5px] font-bold text-paper"
            @click="openKegiatanTambahan"
          >
            Semua
            <ArrowRight class="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>

        <label for="kegiatan-period" class="sr-only">Pilih periode kegiatan tambahan</label>
        <select
          id="kegiatan-period"
          v-model="kegiatanPeriod"
          class="h-10 w-full rounded-xl border border-line bg-white px-3 text-[11px] font-bold text-ink outline-none transition focus:border-brand"
          @change="loadKegiatanTambahan"
        >
          <option v-for="period in kegiatanPeriods" :key="period.value" :value="period.value">
            {{ period.label }}
          </option>
        </select>

        <div
          v-if="kegiatanError"
          class="mt-2 flex items-start gap-2 rounded-2xl border border-danger/20 bg-danger-soft/60 p-3 text-[10.5px] leading-relaxed text-danger"
          role="alert"
        >
          <TriangleAlert class="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{{ kegiatanError }}</span>
        </div>

        <div
          v-else-if="kegiatanLoading"
          class="mt-2 flex items-center justify-center gap-2 rounded-3xl border border-line bg-white p-5 text-[11px] font-semibold text-muted shadow-soft"
        >
          <LoaderCircle class="h-4 w-4 animate-spin text-brand" aria-hidden="true" />
          Memuat kegiatan tambahan…
        </div>

        <div
          v-else-if="kegiatanItems.length"
          class="mt-2 divide-line/80 overflow-hidden rounded-3xl divide-y border border-line bg-white shadow-soft"
        >
          <article v-for="item in kegiatanItems.slice(0, 3)" :key="item.id" class="p-3.5">
            <div class="flex items-start gap-3">
              <span class="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand">
                <CalendarDays class="h-4 w-4" aria-hidden="true" />
              </span>
              <div class="min-w-0 flex-1">
                <h3 class="text-[11.5px] leading-snug font-bold">{{ item.namaKegiatan }}</h3>
                <p class="mt-1 flex items-center gap-1 text-[9.5px] text-muted">
                  <Clock class="h-3 w-3 text-brand" aria-hidden="true" />
                  {{ formatDate(item.tanggal) }} · {{ item.jamMulai }}–{{ item.jamSelesai }} WITA
                </p>
              </div>
            </div>
            <p v-if="item.keterangan" class="mt-2 line-clamp-2 text-[9.5px] leading-relaxed text-muted">
              {{ item.keterangan }}
            </p>
          </article>
        </div>

        <div
          v-else
          class="mt-2 rounded-3xl border border-line bg-white p-4 text-center text-[11px] text-muted shadow-soft"
        >
          Belum ada kegiatan tambahan pada periode ini.
        </div>

        <button
          v-if="kegiatanItems.length > 3"
          type="button"
          class="mt-2 inline-flex min-h-[36px] items-center gap-1 text-[10px] font-bold text-brand"
          @click="openKegiatanTambahan"
        >
          Lihat {{ kegiatanMeta.total }} kegiatan
          <ArrowRight class="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </section>

      <section
        v-if="auth.isPegawai && (tugasLoading || tugasError || tugasList.length)"
        class="enter mt-5"
        style="--d: 0.05s"
        aria-labelledby="tugas-heading"
      >
        <div class="mb-2 flex items-end justify-between gap-3">
          <div>
            <p class="eyebrow">Penugasan untuk Anda</p>
            <h2
              id="tugas-heading"
              class="mt-0.5 flex items-center gap-1.5 text-[13px] font-extrabold"
            >
              <ClipboardList class="h-4 w-4 text-brand" aria-hidden="true" />
              Tugas Tambahan
            </h2>
          </div>
          <div class="flex shrink-0 flex-col items-end gap-1.5">
            <span
              v-if="tugasMeta.belumSelesai > 0"
              class="rounded-full bg-danger-soft px-2.5 py-1 text-[9.5px] font-bold text-danger"
            >
              {{ tugasMeta.belumSelesai }} belum selesai
            </span>
            <RouterLink
              :to="{ name: 'tugas-tambahan' }"
              class="pressable inline-flex min-h-[32px] items-center gap-1 rounded-xl bg-brand px-2.5 text-[9.5px] font-bold text-paper"
            >
              Kelola
              <ArrowRight class="h-3.5 w-3.5" aria-hidden="true" />
            </RouterLink>
          </div>
        </div>

        <div
          v-if="tugasError"
          class="flex items-start gap-2 rounded-2xl border border-danger/20 bg-danger-soft/60 p-3 text-[10.5px] leading-relaxed text-danger"
          role="alert"
        >
          <TriangleAlert class="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{{ tugasError }}</span>
        </div>

        <div
          v-if="tugasLoading"
          class="flex items-center justify-center gap-2 rounded-3xl border border-line bg-white p-5 text-[11px] font-semibold text-muted shadow-soft"
        >
          <LoaderCircle
            class="h-4 w-4 animate-spin text-brand"
            aria-hidden="true"
          />
          Memuat tugas tambahan…
        </div>

        <template v-else-if="tugasList.length">
          <div class="space-y-2.5">
            <article
              v-for="item in tugasList"
              :key="item.id"
              class="rounded-3xl border bg-white p-4 shadow-soft"
              :class="
                item.status === 'terlambat'
                  ? 'border-danger/30'
                  : 'border-line'
              "
            >
              <div class="flex items-start justify-between gap-2">
                <div class="min-w-0">
                  <p
                    class="text-[9px] font-semibold tracking-wider text-muted uppercase"
                  >
                    {{ item.kode }}
                  </p>
                  <h3 class="mt-1 text-[12.5px] leading-snug font-extrabold">
                    {{ item.judul }}
                  </h3>
                </div>
                <span
                  class="shrink-0 rounded-full px-2 py-1 text-[9px] font-bold"
                  :class="item.statusTone"
                >
                  {{ item.statusLabel }}
                </span>
              </div>

              <div class="mt-2.5 flex flex-wrap gap-1.5">
                <span
                  class="rounded-full px-2 py-1 text-[9px] font-semibold"
                  :class="item.prioritasTone"
                >
                  Prioritas {{ item.prioritasLabel }}
                </span>
                <span
                  class="inline-flex items-center gap-1 rounded-full bg-paper px-2 py-1 text-[9px] font-semibold text-muted"
                >
                  <CalendarClock class="h-3 w-3" aria-hidden="true" />
                  {{ item.deadlineLabel }}
                </span>
                <span
                  class="inline-flex items-center gap-1 rounded-full bg-paper px-2 py-1 text-[9px] font-semibold text-muted"
                >
                  <MapPin class="h-3 w-3" aria-hidden="true" />
                  {{ item.bidang }}
                </span>
              </div>

              <p class="mt-2.5 line-clamp-2 text-[10.5px] leading-relaxed text-muted">
                {{ item.ringkasan }}
              </p>

              <div
                class="mt-3 flex items-center justify-between gap-3 border-t border-line/80 pt-3"
              >
                <p
                  class="flex min-w-0 items-center gap-1.5 text-[9.5px] font-semibold text-muted"
                >
                  <ListChecks
                    class="h-3.5 w-3.5 shrink-0 text-brand"
                    aria-hidden="true"
                  />
                  <span class="truncate">
                    {{ item.jumlahPelaksana }} pelaksana · {{ item.waktuLabel }}
                  </span>
                </p>
                <button
                  type="button"
                  class="pressable inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-xl bg-brand px-3 text-[10.5px] font-bold text-paper"
                  @click="openTugasDetail(item)"
                >
                  Detail
                  <ArrowRight class="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </article>
          </div>
        </template>

        <div
          v-else
          class="rounded-3xl border border-line bg-white p-4 text-center text-[11px] text-muted shadow-soft"
        >
          Belum ada tugas tambahan untuk Anda.
        </div>
      </section>

      <section
        class="enter mt-6"
        style="--d: 0.08s"
        aria-labelledby="why-heading"
      >
        <div class="mb-2 flex items-center justify-between gap-3">
          <h2 id="why-heading" class="text-[13px] font-extrabold">
            Kenapa TPP berkurang?
          </h2>
          <a
            href="#"
            class="inline-flex min-h-[44px] items-center text-[11px] font-semibold text-brand underline-offset-2 hover:underline"
            @click.prevent
            >Semua rincian</a
          >
        </div>

        <div
          class="divide-line/80 rounded-[1.5rem] divide-y border border-line bg-white p-1.5 shadow-soft"
        >
          <div
            v-for="item in deductions"
            :key="item.id"
            class="flex items-center gap-3 p-3"
          >
            <span
              class="grid h-9 w-9 shrink-0 place-items-center rounded-xl"
              :class="item.tone"
            >
              <component :is="item.icon" class="h-4 w-4" aria-hidden="true" />
            </span>
            <div class="min-w-0 flex-1">
              <p class="truncate text-[12.5px] leading-tight font-semibold">
                {{ item.label }}
              </p>
              <p v-if="item.detail" class="mt-0.5 text-[10.5px] text-muted">
                {{ item.detail }}
              </p>
            </div>
            <p class="tabular shrink-0 text-[12.5px] font-bold text-danger">
              {{ item.value }}
            </p>
          </div>
          <p
            v-if="!deductions.length"
            class="px-3 py-4 text-center text-[11px] text-muted"
          >
            Belum ada rincian potongan.
          </p>

          <div class="flex items-center justify-between gap-3 px-3 py-3">
            <p class="flex items-center gap-1.5 text-[10px] text-muted">
              <Info class="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              {{ rincianNote }}
            </p>
            <p class="tabular shrink-0 text-[11.5px] font-extrabold">
              {{ totalPotonganLabel }}
            </p>
          </div>
        </div>
      </section>

      <section
        class="enter mt-6"
        style="--d: 0.14s"
        aria-labelledby="actions-heading"
      >
        <h2 id="actions-heading" class="sr-only">Aksi cepat</h2>
        <div class="grid grid-cols-2 gap-2.5">
          <a
            v-for="action in quickActions"
            :key="action.action"
            href="#"
            class="pressable flex min-h-[92px] flex-col items-start justify-between gap-3 rounded-2xl border border-line bg-white p-3 shadow-soft"
            @click.prevent="handleQuickAction(action.action)"
          >
            <span
              class="grid h-8 w-8 place-items-center rounded-lg bg-brand-50 text-brand"
            >
              <component :is="action.icon" class="h-4 w-4" aria-hidden="true" />
            </span>
            <span>
              <span class="block text-[11.5px] leading-tight font-bold">{{
                action.title
              }}</span>
              <span class="mt-0.5 block text-[9.5px] text-muted">{{
                action.caption
              }}</span>
            </span>
          </a>
        </div>
      </section>

      <section
        class="enter mt-4"
        style="--d: 0.2s"
        aria-label="Sumber dan sinkronisasi data"
      >
        <div class="rounded-3xl border border-brand-100 bg-brand-50/70 p-4">
          <div class="flex gap-3">
            <span
              class="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white text-brand ring-1 ring-brand-100"
            >
              <ShieldCheck class="h-4 w-4" aria-hidden="true" />
            </span>
            <div class="min-w-0">
              <p class="text-[12px] font-extrabold">
                Angka ini dari sistem resmi
              </p>
              <p class="mt-1 text-[10.5px] leading-relaxed text-[#565163]">
                Data ditarik dari SIMGAJI dan SIMPEG. Aplikasi tidak mengubah
                nominal atau status kepegawaian.
              </p>
              <p
                class="mt-2 flex items-center gap-1.5 text-[9px] font-semibold tracking-wider text-brand/80 uppercase"
              >
                <RefreshCw class="h-3 w-3" aria-hidden="true" />
                {{ sinkronLabel }}
              </p>
            </div>
          </div>
        </div>
      </section>
    </main>

    <BottomNav />
  </AppShell>

  <dialog
    ref="notifDialog"
    aria-labelledby="notif-title"
    @click.self="closeNotif"
  >
    <div class="dialog-card rounded-3xl bg-paper p-5 shadow-lift">
      <div class="flex items-start justify-between gap-3">
        <div>
          <p class="eyebrow">Kotak masuk</p>
          <h2 id="notif-title" class="mt-1 text-lg font-extrabold">
            Notifikasi
          </h2>
        </div>
        <button
          type="button"
          class="icon-btn -mt-2 -mr-2"
          aria-label="Tutup notifikasi"
          @click="closeNotif"
        >
          <X class="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      <div
        v-if="notifError"
        class="mt-4 flex items-start gap-2 rounded-xl border border-danger/20 bg-danger-soft/60 p-3 text-[10.5px] text-danger"
        role="alert"
      >
        <TriangleAlert class="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{{ notifError }}</span>
      </div>

      <div
        v-if="notifLoading"
        class="mt-6 flex items-center justify-center gap-2 text-[11px] font-semibold text-muted"
      >
        <LoaderCircle class="h-4 w-4 animate-spin text-brand" aria-hidden="true" />
        Memuat notifikasi…
      </div>

      <ul v-else class="mt-4 space-y-2">
        <li
          v-for="notif in notifications"
          :key="notif.id"
          class="flex cursor-pointer gap-3 rounded-2xl border p-3.5 transition hover:bg-brand-50/40"
          :class="notif.dibaca ? 'border-line bg-white' : 'border-brand-100 bg-brand-50/40'"
          @click="readNotification(notif)"
        >
          <span
            class="grid h-8 w-8 shrink-0 place-items-center rounded-lg"
            :class="notif.tone"
          >
            <component :is="notif.icon" class="h-4 w-4" aria-hidden="true" />
          </span>
          <div class="min-w-0">
            <p class="text-[11.5px] leading-tight font-bold">
              {{ notif.judul }}
            </p>
            <p class="mt-1 text-[10px] leading-relaxed text-muted">
              {{ notif.isi }}
            </p>
            <p
              class="mt-1 text-[9px] font-semibold tracking-wider text-muted/70 uppercase"
            >
              {{ notif.date }}
              <span v-if="!notif.dibaca" class="text-brand">· Baru</span>
            </p>
          </div>
        </li>
        <li
          v-if="!notifications.length"
          class="rounded-2xl border border-line bg-white p-4 text-center text-[11px] text-muted"
        >
          Belum ada notifikasi.
        </li>
      </ul>

      <a
        href="#"
        class="pressable mt-4 flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-brand text-[13px] font-bold text-paper"
        @click.prevent="openRiwayat"
      >
        Lihat riwayat
        <ArrowRight class="h-4 w-4" aria-hidden="true" />
      </a>
    </div>
  </dialog>
</template>
