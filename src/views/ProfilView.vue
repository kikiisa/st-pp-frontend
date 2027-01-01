<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import {
  BuildingComplex,
  Check,
  ChevronRight,
  CircleQuestionMark,
  ClipboardList,
  Copy,
  Download,
  Fingerprint,
  Info,
  LifeBuoy,
  LoaderCircle,
  LogOut,
  ReceiptText,
  ShieldCheck,
  TriangleAlert,
  X,
} from '@lucide/vue'
import AppShell from '../components/AppShell.vue'
import BottomNav from '../components/BottomNav.vue'
import { APP_VERSION } from '../version'
import { useAuthStore } from '../stores/auth'
import { getAppInfo, getProfil } from '../services/app.service'
import { getBiometricStatus } from '../services/biometric.service'
import { normalizeError } from '../services/error'
import { getInstallHint, installApp, pwaState } from '../services/pwa'

const router = useRouter()
const auth = useAuthStore()

const profil = ref(null)
const appInfo = ref(null)
const loading = ref(true)
const loadError = ref('')
const biometric = ref({ terdaftar: false, kredensial: null })
const bioLoading = ref(true)
const bioError = ref('')
const installMessage = ref('')

const displayName = computed(
  () => profil.value?.nama || auth.displayName || 'Pengguna e-TPP',
)
const initials = computed(() => {
  if (profil.value?.inisial) return profil.value.inisial
  const parts = displayName.value.split(' ').filter(Boolean).slice(0, 2)
  return parts.map((part) => part[0]).join('').toUpperCase() || 'RA'
})
const nip = computed(() => profil.value?.nip || auth.nip || '—')

const copied = ref(false)
let copyTimer

async function copyNip() {
  try {
    await navigator.clipboard.writeText(nip.value)
    copied.value = true
    clearTimeout(copyTimer)
    copyTimer = setTimeout(() => {
      copied.value = false
    }, 1500)
  } catch {
    copied.value = false
  }
}

onBeforeUnmount(() => clearTimeout(copyTimer))

const aboutDialog = ref(null)
const logoutDialog = ref(null)

const openAbout = () => aboutDialog.value?.showModal()
const openLogout = () => logoutDialog.value?.showModal()
const closeDialog = (dialog) => dialog?.close()

async function confirmLogout() {
  logoutDialog.value?.close()
  await auth.logout()
  router.replace({ name: 'masuk' })
}

function formatDate(value) {
  if (!value) return '—'
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(value))
}

const aboutRows = computed(() => [
  { term: 'Versi aplikasi', value: APP_VERSION },
  {
    term: 'Sumber data',
    value: (appInfo.value?.sumberData ?? []).join(' & ') || 'SIMGAJI & SIMPEG',
  },
  { term: 'Hak akses', value: appInfo.value?.hakAkses || 'read-only' },
  {
    term: 'Sinkron terakhir',
    value: formatDate(appInfo.value?.sinkronTerakhir),
  },
])

const biometricLabel = computed(() => {
  if (bioLoading.value) return 'Memeriksa status…'
  if (!biometric.value.terdaftar) return 'Belum terdaftar'
  return 'Biometrik aktif'
})

async function loadProfil() {
  loading.value = true
  loadError.value = ''
  try {
    const [data, info] = await Promise.all([getProfil(), getAppInfo()])
    profil.value = data
    appInfo.value = info
  } catch (error) {
    loadError.value = normalizeError(error).message
  } finally {
    loading.value = false
  }
}

async function loadBiometric() {
  bioLoading.value = true
  bioError.value = ''
  try {
    biometric.value = await getBiometricStatus()
  } catch (error) {
    const normalized = normalizeError(error)
    if ([401, 403, 404].includes(normalized.status)) {
      biometric.value = { terdaftar: false, kredensial: null }
    } else {
      bioError.value = normalized.message
    }
  } finally {
    bioLoading.value = false
  }
}

function openBiometric() {
  router.push({ name: 'biometrik' })
}

function openBantuan() {
  router.push({ name: 'bantuan' })
}

async function handleInstallApp() {
  installMessage.value = ''

  try {
    const installed = await installApp()

    installMessage.value = installed
      ? 'Aplikasi e-TPP berhasil dipasang.'
      : getInstallHint()
  } catch {
    installMessage.value = 'Gagal memasang aplikasi. Silakan coba lagi.'
  }
}

onMounted(() => {
  loadProfil()
  loadBiometric()
})
</script>

<template>
  <AppShell>
    <a
      href="#main"
      class="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-50 focus:rounded-lg focus:bg-ink focus:px-4 focus:py-2 focus:text-sm focus:text-paper"
      >Lewati ke konten</a
    >

    <header
      class="flex shrink-0 items-center justify-between px-5 pt-5 pb-2"
    >
      <div>
        <p class="eyebrow">Akun</p>
        <h1 class="mt-1 text-lg font-extrabold tracking-[-.02em]">Profil</h1>
      </div>
      <button
        type="button"
        class="icon-btn"
        aria-label="Tentang aplikasi e-TPP"
        @click="openAbout"
      >
        <Info class="h-5 w-5" aria-hidden="true" />
      </button>
    </header>

    <main id="main" class="app-scroll flex-1 overflow-y-auto px-5 pt-2 pb-8">
      <div
        v-if="loadError"
        class="enter mb-3 flex items-start gap-2 rounded-2xl border border-danger/20 bg-danger-soft/60 p-3 text-[11px] leading-relaxed text-danger"
        role="alert"
      >
        <TriangleAlert class="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{{ loadError }}</span>
      </div>

      <section class="enter" aria-labelledby="profile-name">
        <div class="rounded-3xl border border-line bg-white p-5 shadow-soft">
          <div class="flex items-start gap-4">
            <div
              class="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-brand text-xl font-extrabold text-paper shadow-sm"
            >
              {{ initials }}
            </div>
            <div class="min-w-0 flex-1">
              <h2
                id="profile-name"
                class="text-[16px] leading-tight font-extrabold"
              >
                {{ displayName }}
              </h2>
              <p class="mt-1 text-[11px] text-muted">
                {{ profil?.jabatan || 'Pegawai' }}
              </p>
              <p class="mt-1 flex items-center gap-1.5 text-[10.5px] text-muted">
                <BuildingComplex
                  class="h-3.5 w-3.5 shrink-0"
                  aria-hidden="true"
                />
                {{ profil?.unitKerja || '—' }} · {{ profil?.instansi || '—' }}
              </p>
              <div class="mt-2.5 flex flex-wrap gap-1.5">
                <span
                  class="inline-flex items-center gap-1 rounded-full bg-brand-50 px-2 py-0.5 text-[9px] font-bold text-brand ring-1 ring-brand-100"
                >
                  <span class="h-1.5 w-1.5 rounded-full bg-ok" />
                  {{ profil?.statusPegawai || 'Aktif' }}
                </span>
                <span
                  class="inline-flex items-center rounded-full bg-paper px-2 py-0.5 text-[9px] font-bold text-muted ring-1 ring-line"
                >
                  Gol. {{ profil?.golongan || '—' }}
                </span>
              </div>
            </div>
          </div>

          <div
            class="mt-4 flex items-center justify-between gap-3 rounded-2xl bg-paper/80 p-3"
          >
            <div class="min-w-0">
              <p
                class="text-[9px] font-semibold tracking-wider text-muted uppercase"
              >
                NIP
              </p>
              <p class="tabular mt-0.5 text-[11.5px] font-semibold">
                {{ nip }}
              </p>
            </div>
            <button
              type="button"
              class="icon-btn shrink-0"
              :aria-label="copied ? 'NIP tersalin' : 'Salin NIP'"
              @click="copyNip"
            >
              <Check v-if="copied" class="h-4 w-4 text-ok" aria-hidden="true" />
              <Copy v-else class="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>

      <section
        class="enter mt-5"
        style="--d: 0.04s"
        aria-labelledby="bio-heading"
      >
        <h2 id="bio-heading" class="mb-2 text-[13px] font-extrabold">
          Pengaturan biometrik
        </h2>

        <div class="rounded-3xl border border-line bg-white p-4 shadow-soft">
          <div class="flex items-center gap-3">
            <span
              class="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand"
            >
              <Fingerprint class="h-5 w-5" aria-hidden="true" />
            </span>
            <div class="min-w-0 flex-1">
              <p class="text-[12.5px] leading-tight font-semibold">
                Fingerprint perangkat
              </p>
              <p class="mt-0.5 text-[10px] text-muted">{{ biometricLabel }}</p>
              <p
                v-if="bioError"
                class="mt-1 flex items-center gap-1 text-[10px] text-danger"
              >
                <TriangleAlert class="h-3 w-3" aria-hidden="true" />
                {{ bioError }}
              </p>
            </div>
            <LoaderCircle
              v-if="bioLoading"
              class="h-4 w-4 shrink-0 animate-spin text-brand"
              aria-hidden="true"
            />
          </div>

          <button
            type="button"
            class="pressable mt-3 flex h-11 w-full items-center justify-center gap-1.5 rounded-xl border border-line bg-white text-[12px] font-bold text-ink transition hover:bg-brand-50"
            @click="openBiometric"
          >
            Atur biometrik
            <ChevronRight class="h-4 w-4 text-muted" aria-hidden="true" />
          </button>
        </div>
      </section>

      <section
        class="enter mt-5"
        style="--d: 0.05s"
        aria-labelledby="tugas-menu-heading"
      >
        <h2 id="tugas-menu-heading" class="mb-2 text-[13px] font-extrabold">
          Tugas tambahan
        </h2>

        <div
          class="overflow-hidden rounded-3xl border border-line bg-white shadow-soft"
        >
          <RouterLink
            :to="{ name: 'tugas-tambahan' }"
            class="pressable flex min-h-[64px] items-center gap-3 p-4"
          >
            <span
              class="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand"
            >
              <ClipboardList class="h-4 w-4" aria-hidden="true" />
            </span>
            <span class="min-w-0 flex-1">
              <span class="block text-[12.5px] leading-tight font-semibold"
                >Alur tugas tambahan</span
              >
              <span class="mt-0.5 block text-[10px] leading-relaxed text-muted"
                >Disposisi, penunjukan tim, dan laporan evidence.</span
              >
            </span>
            <ChevronRight
              class="h-4 w-4 shrink-0 text-muted"
              aria-hidden="true"
            />
          </RouterLink>
        </div>
      </section>

      <section
        class="enter mt-5"
        style="--d: 0.06s"
        aria-labelledby="help-heading"
      >
        <h2 id="help-heading" class="mb-2 text-[13px] font-extrabold">
          Bantuan &amp; informasi
        </h2>

        <div
          class="divide-line/80 overflow-hidden rounded-3xl divide-y border border-line bg-white shadow-soft"
        >
          <a
            href="#"
            class="pressable flex min-h-[64px] items-center gap-3 p-4"
            @click.prevent="openBantuan"
          >
            <span
              class="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand"
            >
              <LifeBuoy class="h-4 w-4" aria-hidden="true" />
            </span>
            <span class="min-w-0 flex-1">
              <span class="block text-[12.5px] leading-tight font-semibold"
                >Alur pengaduan</span
              >
              <span class="mt-0.5 block text-[10px] leading-relaxed text-muted"
                >Langkah dan kontak kepegawaian.</span
              >
            </span>
            <ChevronRight
              class="h-4 w-4 shrink-0 text-muted"
              aria-hidden="true"
            />
          </a>

          <a
            href="#"
            class="pressable flex min-h-[64px] items-center gap-3 p-4"
            @click.prevent="openBantuan"
          >
            <span
              class="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand"
            >
              <CircleQuestionMark class="h-4 w-4" aria-hidden="true" />
            </span>
            <span class="min-w-0 flex-1">
              <span class="block text-[12.5px] leading-tight font-semibold"
                >Pertanyaan umum</span
              >
              <span class="mt-0.5 block text-[10px] leading-relaxed text-muted"
                >Potongan, sinkronisasi, dan unduhan.</span
              >
            </span>
            <ChevronRight
              class="h-4 w-4 shrink-0 text-muted"
              aria-hidden="true"
            />
          </a>

          <button
            v-if="!pwaState.installed && !pwaState.standalone"
            type="button"
            class="pressable flex min-h-[64px] w-full items-center gap-3 p-4 text-left"
            @click="handleInstallApp"
          >
            <span
              class="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand"
            >
              <Download class="h-4 w-4" aria-hidden="true" />
            </span>
            <span class="min-w-0 flex-1">
              <span class="block text-[12.5px] leading-tight font-semibold"
                >Pasang aplikasi</span
              >
              <span class="mt-0.5 block text-[10px] leading-relaxed text-muted"
                >Tambahkan e-TPP ke layar utama perangkat.</span
              >
            </span>
            <ChevronRight
              class="h-4 w-4 shrink-0 text-muted"
              aria-hidden="true"
            />
          </button>
          <p
            v-if="installMessage"
            class="px-4 pb-3 text-[10px] leading-relaxed text-muted"
          >
            {{ installMessage }}
          </p>

          <button
            type="button"
            class="pressable flex min-h-[64px] w-full items-center gap-3 p-4 text-left"
            @click="openAbout"
          >
            <span
              class="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand"
            >
              <ReceiptText class="h-4 w-4" aria-hidden="true" />
            </span>
            <span class="min-w-0 flex-1">
              <span class="block text-[12.5px] leading-tight font-semibold"
                >Tentang e-TPP</span
              >
              <span class="mt-0.5 block text-[10px] leading-relaxed text-muted"
                >Versi, sumber data, dan cakupan aplikasi.</span
              >
            </span>
            <ChevronRight
              class="h-4 w-4 shrink-0 text-muted"
              aria-hidden="true"
            />
          </button>
        </div>
      </section>

      <div
        class="enter mt-4 flex gap-2.5 rounded-2xl bg-brand-50/60 p-3.5 ring-1 ring-brand-100"
        style="--d: 0.12s"
      >
        <ShieldCheck
          class="mt-0.5 h-4 w-4 shrink-0 text-brand"
          aria-hidden="true"
        />
        <p class="text-[10px] leading-relaxed text-[#565163]">
          e-TPP bersifat read-only. Perubahan data kepegawaian hanya dilakukan
          lewat SIMGAJI dan SIMPEG oleh operator berwenang.
        </p>
      </div>

      <div class="enter mt-5" style="--d: 0.18s">
        <button
          type="button"
          class="flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-danger/25 bg-white text-[13px] font-bold text-danger transition hover:bg-danger-soft/50 active:scale-[.99]"
          @click="openLogout"
        >
          <LogOut class="h-4 w-4" aria-hidden="true" />
          Keluar
        </button>
        <p class="mt-3 text-center text-[9px] text-muted">
          e-TPP v{{ APP_VERSION }} · Data SIMGAJI &amp; SIMPEG
        </p>
      </div>
    </main>

    <BottomNav />
  </AppShell>

  <dialog
    ref="aboutDialog"
    aria-labelledby="about-title"
    @click.self="closeDialog(aboutDialog)"
  >
    <div class="dialog-card rounded-3xl bg-paper p-5 shadow-lift">
      <div class="flex items-start justify-between gap-3">
        <div>
          <p class="eyebrow">Tentang</p>
          <h2 id="about-title" class="mt-1 text-lg font-extrabold">e-TPP</h2>
        </div>
        <button
          type="button"
          class="icon-btn -mt-2 -mr-2"
          aria-label="Tutup tentang aplikasi"
          @click="closeDialog(aboutDialog)"
        >
          <X class="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      <p class="mt-2 text-[11.5px] leading-relaxed text-muted">
        Asisten pengecekan rincian TPP untuk ASN. Aplikasi menampilkan pagu,
        potongan, dan TPP bersih tanpa fitur input kehadiran atau pengajuan.
      </p>

      <dl class="mt-4 space-y-2 text-[11px]">
        <div
          v-for="row in aboutRows"
          :key="row.term"
          class="flex items-center justify-between gap-3 rounded-xl bg-white px-3 py-2.5 ring-1 ring-line"
        >
          <dt class="text-muted">{{ row.term }}</dt>
          <dd class="font-semibold">{{ row.value }}</dd>
        </div>
      </dl>

      <button
        type="button"
        class="mt-4 h-11 w-full rounded-xl bg-brand text-[12.5px] font-bold text-paper transition hover:bg-brand-600 active:scale-[.99]"
        @click="closeDialog(aboutDialog)"
      >
        Tutup
      </button>
    </div>
  </dialog>

  <dialog
    ref="logoutDialog"
    aria-labelledby="logout-title"
    @click.self="closeDialog(logoutDialog)"
  >
    <div class="dialog-card rounded-3xl bg-paper p-5 shadow-lift">
      <span
        class="grid h-11 w-11 place-items-center rounded-2xl bg-danger-soft text-danger"
      >
        <LogOut class="h-5 w-5" aria-hidden="true" />
      </span>
      <h2 id="logout-title" class="mt-3 text-lg font-extrabold">
        Keluar dari e-TPP?
      </h2>
      <p class="mt-1 text-[11.5px] leading-relaxed text-muted">
        Anda perlu masuk kembali melalui SSO dan memverifikasi biometrik perangkat untuk melihat rincian TPP.
      </p>
      <div class="mt-5 grid grid-cols-2 gap-2">
        <button
          type="button"
          class="h-11 rounded-xl border border-line bg-white text-[12.5px] font-bold text-ink transition hover:bg-paper"
          @click="closeDialog(logoutDialog)"
        >
          Batal
        </button>
        <button
          type="button"
          class="flex h-11 items-center justify-center rounded-xl bg-danger text-[12.5px] font-bold text-white transition hover:bg-danger/90"
          @click="confirmLogout"
        >
          Keluar
        </button>
      </div>
    </div>
  </dialog>
</template>
