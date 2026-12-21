<script setup>
import { computed, onMounted, ref } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import {
  ArrowLeft,
  ArrowRight,
  ArrowDownRight,
  ArrowUpRight,
  LoaderCircle,
  TriangleAlert,
  Wallet,
} from '@lucide/vue'
import AppShell from '../components/AppShell.vue'
import BottomNav from '../components/BottomNav.vue'
import { getRiwayat } from '../services/tpp.service'
import { normalizeError } from '../services/error'

const router = useRouter()

const data = ref(null)
const loading = ref(true)
const error = ref('')
const filter = ref('all')

const filters = [
  { value: 'all', label: 'Semua' },
  { value: 'deduction', label: 'Ada potongan' },
  { value: 'none', label: 'Tanpa potongan' },
]

const rupiah = (value) =>
  'Rp ' + new Intl.NumberFormat('id-ID').format(value ?? 0)

const periods = computed(() => data.value?.periode ?? [])
const ringkasan = computed(
  () => data.value?.ringkasan ?? { totalDiterima: 0, rataRataBulanan: 0 },
)
const tertinggi = computed(() => data.value?.tertinggi ?? null)
const terendah = computed(() => data.value?.terendah ?? null)

async function loadRiwayat() {
  loading.value = true
  error.value = ''
  try {
    data.value = await getRiwayat({
      tahun: 2026,
      filter: filter.value,
      per_page: 12,
    })
  } catch (err) {
    error.value = normalizeError(err).message
  } finally {
    loading.value = false
  }
}

function setFilter(value) {
  if (filter.value === value) return
  filter.value = value
  loadRiwayat()
}

function openDetail(periode) {
  router.push({ name: 'rincian', params: { periode } })
}

onMounted(loadRiwayat)
</script>

<template>
  <AppShell>
    <header
      class="enter flex shrink-0 items-center gap-2.5 px-5 pt-5 pb-2"
    >
      <RouterLink
        :to="{ name: 'beranda' }"
        class="icon-btn -ml-2"
        aria-label="Kembali ke beranda"
      >
        <ArrowLeft class="h-5 w-5" aria-hidden="true" />
      </RouterLink>
      <div>
        <p class="eyebrow">12 bulan terakhir</p>
        <h1 class="mt-0.5 text-lg font-extrabold tracking-[-.02em]">
          Riwayat TPP
        </h1>
      </div>
    </header>

    <main class="app-scroll flex-1 overflow-y-auto px-5 pt-2 pb-8">
      <div
        v-if="error"
        class="enter mb-3 flex items-start gap-2 rounded-2xl border border-danger/20 bg-danger-soft/60 p-3 text-[11px] leading-relaxed text-danger"
        role="alert"
      >
        <TriangleAlert class="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{{ error }}</span>
      </div>

      <section class="enter" aria-label="Ringkasan penerimaan tahun ini">
        <div class="rounded-3xl border border-line bg-white p-4 shadow-soft">
          <div class="flex items-center gap-2.5">
            <span
              class="grid h-9 w-9 place-items-center rounded-xl bg-brand-50 text-brand"
            >
              <Wallet class="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <p
                class="text-[9px] font-semibold tracking-wider text-muted uppercase"
              >
                Total diterima 2026
              </p>
              <p class="tabular text-[1.15rem] font-extrabold">
                {{ rupiah(ringkasan.totalDiterima) }}
              </p>
            </div>
          </div>
          <div class="mt-3 grid grid-cols-2 gap-2">
            <div class="rounded-2xl bg-paper/80 p-3">
              <p class="text-[9px] font-semibold text-muted uppercase">
                Rata-rata/bulan
              </p>
              <p class="tabular mt-1 text-[12px] font-bold">
                {{ rupiah(ringkasan.rataRataBulanan) }}
              </p>
            </div>
            <div class="rounded-2xl bg-paper/80 p-3">
              <p class="text-[9px] font-semibold text-muted uppercase">
                Periode tercatat
              </p>
              <p class="tabular mt-1 text-[12px] font-bold">
                {{ periods.length }} bulan
              </p>
            </div>
          </div>
        </div>
      </section>

      <section
        v-if="tertinggi || terendah"
        class="enter mt-3 grid grid-cols-2 gap-2"
        aria-label="Penerimaan tertinggi dan terendah"
      >
        <div
          v-if="tertinggi"
          class="rounded-2xl border border-line bg-white p-3 shadow-soft"
        >
          <p
            class="flex items-center gap-1 text-[9px] font-semibold text-muted uppercase"
          >
            <ArrowUpRight class="h-3 w-3 text-ok" aria-hidden="true" />
            Tertinggi
          </p>
          <p class="mt-1 text-[10.5px] font-semibold">
            {{ tertinggi.label }}
          </p>
          <p class="tabular mt-0.5 text-[11.5px] font-extrabold text-ok">
            {{ rupiah(tertinggi.tppBersih) }}
          </p>
        </div>
        <div
          v-if="terendah"
          class="rounded-2xl border border-line bg-white p-3 shadow-soft"
        >
          <p
            class="flex items-center gap-1 text-[9px] font-semibold text-muted uppercase"
          >
            <ArrowDownRight class="h-3 w-3 text-danger" aria-hidden="true" />
            Terendah
          </p>
          <p class="mt-1 text-[10.5px] font-semibold">{{ terendah.label }}</p>
          <p class="tabular mt-0.5 text-[11.5px] font-extrabold text-danger">
            {{ rupiah(terendah.tppBersih) }}
          </p>
        </div>
      </section>

      <div class="enter mt-4 flex gap-1.5" role="tablist" aria-label="Filter">
        <button
          v-for="item in filters"
          :key="item.value"
          type="button"
          class="rounded-full px-3 py-1.5 text-[10.5px] font-bold transition"
          :class="
            filter === item.value
              ? 'bg-brand text-paper'
              : 'border border-line bg-white text-muted hover:bg-brand-50'
          "
          @click="setFilter(item.value)"
        >
          {{ item.label }}
        </button>
      </div>

      <div
        v-if="loading"
        class="mt-8 flex items-center justify-center gap-2 text-[11px] font-semibold text-muted"
      >
        <LoaderCircle class="h-4 w-4 animate-spin text-brand" aria-hidden="true" />
        Memuat riwayat…
      </div>

      <section v-else class="enter mt-3" aria-label="Daftar periode">
        <ul
          class="divide-line/80 overflow-hidden rounded-3xl divide-y border border-line bg-white shadow-soft"
        >
          <li v-for="item in periods" :key="item.periode">
            <button
              type="button"
              class="pressable flex w-full items-center gap-3 p-3.5 text-left"
              @click="openDetail(item.periode)"
            >
              <span
                class="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-[9px] font-extrabold text-brand"
              >
                {{ item.singkatan }}
              </span>
              <span class="min-w-0 flex-1">
                <span class="block text-[12.5px] leading-tight font-semibold">
                  {{ item.label }}
                </span>
                <span class="mt-0.5 block text-[10px] text-muted">
                  Potongan {{ rupiah(item.totalPotongan) }} ·
                  {{ item.status }}
                </span>
              </span>
              <span class="shrink-0 text-right">
                <span class="tabular block text-[12.5px] font-extrabold">
                  {{ rupiah(item.tppBersih) }}
                </span>
                <span
                  class="mt-0.5 inline-flex items-center gap-0.5 text-[9px] font-semibold"
                  :class="item.adaPotongan ? 'text-danger' : 'text-ok'"
                >
                  {{ item.adaPotongan ? 'Ada potongan' : 'Tanpa potongan' }}
                </span>
              </span>
              <ArrowRight class="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
            </button>
          </li>
          <li
            v-if="!periods.length"
            class="p-6 text-center text-[11px] text-muted"
          >
            Tidak ada periode untuk filter ini.
          </li>
        </ul>
      </section>
    </main>

    <BottomNav />
  </AppShell>
</template>