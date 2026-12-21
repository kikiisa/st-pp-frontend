<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import {
  ArrowLeft,
  Download,
  Info,
  LoaderCircle,
  ReceiptText,
  ShieldCheck,
  TriangleAlert,
} from '@lucide/vue'
import AppShell from '../components/AppShell.vue'
import BottomNav from '../components/BottomNav.vue'
import { downloadSlipPdf, getPeriode, getRingkasan } from '../services/tpp.service'
import { normalizeError } from '../services/error'

const route = useRoute()
const router = useRouter()

const detail = ref(null)
const loading = ref(true)
const error = ref('')
const downloading = ref(false)
const downloadError = ref('')

const rupiah = (value) =>
  'Rp ' + new Intl.NumberFormat('id-ID').format(value ?? 0)

const periodeParam = computed(() => route.params.periode)

const totalKomponen = computed(
  () =>
    detail.value?.kategori?.reduce(
      (total, item) => total + item.jumlahKomponen,
      0,
    ) ?? 0,
)

const komposisi = computed(() => [
  {
    label: 'Diterima',
    value: detail.value?.komposisi?.diterimaPersen ?? 0,
    tone: 'bg-ok',
  },
  {
    label: 'Disiplin & kinerja',
    value: detail.value?.komposisi?.disiplinKinerjaPersen ?? 0,
    tone: 'bg-danger',
  },
  {
    label: 'Wajib & pihak ketiga',
    value: detail.value?.komposisi?.wajibPersen ?? 0,
    tone: 'bg-brand',
  },
])

async function resolvePeriode() {
  const param = periodeParam.value
  if (param && param !== 'terbaru') return param
  const latest = await getRingkasan()
  return latest.periode
}

async function loadDetail() {
  loading.value = true
  error.value = ''
  try {
    const periode = await resolvePeriode()
    detail.value = await getPeriode(periode)
  } catch (err) {
    error.value = normalizeError(err).message
  } finally {
    loading.value = false
  }
}

async function downloadSlip() {
  if (!detail.value?.periode) return
  downloading.value = true
  downloadError.value = ''
  try {
    await downloadSlipPdf(detail.value.periode)
  } catch (err) {
    downloadError.value = normalizeError(err).message
  } finally {
    downloading.value = false
  }
}

function openSemuaRiwayat() {
  router.push({ name: 'riwayat' })
}

onMounted(loadDetail)
watch(periodeParam, loadDetail)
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
        <p class="eyebrow">Rincian TPP</p>
        <h1 class="mt-0.5 truncate text-lg font-extrabold tracking-[-.02em]">
          {{ detail?.label || 'Memuat…' }}
        </h1>
      </div>
      <button
        type="button"
        class="icon-btn shrink-0"
        :aria-label="downloading ? 'Mengunduh slip' : 'Unduh slip PDF'"
        :disabled="downloading"
        @click="downloadSlip"
      >
        <LoaderCircle
          v-if="downloading"
          class="h-5 w-5 animate-spin"
          aria-hidden="true"
        />
        <Download v-else class="h-5 w-5" aria-hidden="true" />
      </button>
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

      <div
        v-if="downloadError"
        class="enter mb-3 flex items-start gap-2 rounded-2xl border border-danger/20 bg-danger-soft/60 p-3 text-[11px] leading-relaxed text-danger"
        role="alert"
      >
        <TriangleAlert class="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{{ downloadError }}</span>
      </div>

      <div
        v-if="loading"
        class="mt-10 flex items-center justify-center gap-2 text-[11px] font-semibold text-muted"
      >
        <LoaderCircle class="h-4 w-4 animate-spin text-brand" aria-hidden="true" />
        Memuat rincian…
      </div>

      <template v-else-if="detail">
        <section
          class="enter relative overflow-hidden rounded-[1.75rem] bg-brand-900 p-5 text-paper shadow-soft"
          aria-label="Ringkasan TPP bersih"
        >
          <p
            class="text-[9px] font-semibold tracking-[.16em] text-brand-100/70 uppercase"
          >
            TPP bersih diterima
          </p>
          <p
            class="tabular mt-2 text-[2rem] leading-none font-extrabold tracking-[-.04em]"
          >
            {{ rupiah(detail.tppBersih) }}
          </p>
          <p class="mt-2 text-[10.5px] text-brand-100/80">
            Status {{ detail.status }} · disalurkan
            {{ detail.tanggalSalur }}
          </p>

          <div class="mt-4 grid grid-cols-2 gap-2.5">
            <div class="rounded-2xl bg-white/[.07] p-3 ring-1 ring-white/10">
              <p
                class="text-[9px] font-semibold tracking-wider text-brand-100/70 uppercase"
              >
                Pagu maksimal
              </p>
              <p class="tabular mt-1 text-[13px] font-bold">
                {{ rupiah(detail.paguMaksimal) }}
              </p>
            </div>
            <div class="rounded-2xl bg-white/[.07] p-3 ring-1 ring-white/10">
              <p
                class="text-[9px] font-semibold tracking-wider text-brand-100/70 uppercase"
              >
                Total potongan
              </p>
              <p class="tabular mt-1 text-[13px] font-bold text-[#f2c6b6]">
                −{{ rupiah(detail.totalPotongan) }}
              </p>
            </div>
          </div>
        </section>

        <section
          class="enter mt-4 rounded-3xl border border-line bg-white p-4 shadow-soft"
          aria-label="Komposisi penggunaan pagu"
        >
          <div class="flex items-center justify-between gap-3">
            <p class="text-[12px] font-extrabold">Komposisi pagu</p>
            <p class="text-[10px] text-muted">
              {{ totalKomponen }} komponen potongan
            </p>
          </div>
          <div class="mt-3 flex h-2.5 overflow-hidden rounded-full bg-line">
            <span
              v-for="item in komposisi"
              :key="item.label"
              :class="item.tone"
              :style="{ width: `${Math.max(0, item.value)}%` }"
            />
          </div>
          <ul class="mt-3 space-y-1.5">
            <li
              v-for="item in komposisi"
              :key="item.label"
              class="flex items-center justify-between gap-3 text-[10.5px]"
            >
              <span class="flex items-center gap-1.5 text-muted">
                <span class="h-2 w-2 rounded-full" :class="item.tone" />
                {{ item.label }}
              </span>
              <span class="tabular font-semibold">
                {{ item.value.toLocaleString('id-ID') }}%
              </span>
            </li>
          </ul>
        </section>

        <section
          v-for="kategori in detail.kategori"
          :key="kategori.kode"
          class="enter mt-4"
          :aria-label="kategori.label"
        >
          <div class="mb-2 flex items-center justify-between gap-3">
            <h2 class="text-[13px] font-extrabold">{{ kategori.label }}</h2>
            <p class="tabular text-[11px] font-bold text-danger">
              −{{ rupiah(kategori.subtotal) }}
            </p>
          </div>

          <div
            class="divide-line/80 overflow-hidden rounded-3xl divide-y border border-line bg-white shadow-soft"
          >
            <div
              v-for="komponen in kategori.komponen"
              :key="komponen.kode"
              class="p-3.5"
            >
              <div class="flex items-start justify-between gap-3">
                <div class="min-w-0">
                  <p class="text-[12px] leading-tight font-semibold">
                    {{ komponen.label }}
                  </p>
                  <p class="mt-0.5 text-[10px] text-muted">
                    {{ komponen.ringkasan }}
                  </p>
                </div>
                <p class="tabular shrink-0 text-[11.5px] font-bold">
                  −{{ rupiah(komponen.nominal) }}
                </p>
              </div>
              <p class="mt-1.5 text-[10px] leading-relaxed text-muted">
                {{ komponen.rincian }}
              </p>
              <p
                class="mt-1.5 flex items-center gap-1 text-[9px] font-semibold tracking-wide text-brand/70 uppercase"
              >
                <Info class="h-3 w-3" aria-hidden="true" />
                {{ komponen.dasarRegulasi }}
              </p>
            </div>
          </div>
        </section>

        <div
          class="enter mt-4 flex items-start gap-2.5 rounded-2xl bg-brand-50/60 p-3.5 ring-1 ring-brand-100"
        >
          <ShieldCheck
            class="mt-0.5 h-4 w-4 shrink-0 text-brand"
            aria-hidden="true"
          />
          <p class="text-[10px] leading-relaxed text-[#565163]">
            Angka berasal dari SIMGAJI dan SIMPEG. Aplikasi bersifat read-only
            dan tidak mengubah nominal atau status kepegawaian.
          </p>
        </div>

        <div class="enter mt-4 grid gap-2">
          <button
            type="button"
            class="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand text-[13px] font-bold text-paper transition hover:bg-brand-600 active:scale-[.99]"
            :disabled="downloading"
            @click="downloadSlip"
          >
            <LoaderCircle
              v-if="downloading"
              class="h-4 w-4 animate-spin"
              aria-hidden="true"
            />
            <ReceiptText v-else class="h-4 w-4" aria-hidden="true" />
            {{ downloading ? 'Menyiapkan slip…' : 'Unduh slip PDF' }}
          </button>
          <button
            type="button"
            class="h-11 w-full rounded-xl border border-line bg-white text-[12px] font-bold text-ink transition hover:bg-brand-50"
            @click="openSemuaRiwayat"
          >
            Lihat semua riwayat
          </button>
        </div>
      </template>
    </main>

    <BottomNav />
  </AppShell>
</template>

