<script setup>
import { computed, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import {
  ArrowLeft,
  Check,
  CircleCheck,
  Fingerprint,
  LoaderCircle,
  RefreshCw,
  ShieldCheck,
  Trash2,
  TriangleAlert,
} from '@lucide/vue'
import AppShell from '../components/AppShell.vue'
import {
  BiometricError,
  getBiometricAuditLogs,
  getBiometricStatus,
  registerDeviceBiometric,
  revokeBiometric,
} from '../services/biometric.service'
import { normalizeError } from '../services/error'
import { useAuthStore } from '../stores/auth'

const auth = useAuthStore()
const status = ref({ terdaftar: false, kredensial: null })
const loading = ref(true)
const registering = ref(false)
const revoking = ref(false)
const error = ref('')
const actionMessage = ref('')
const logs = ref([])
const logsLoading = ref(true)
const revokeDialog = ref(null)

const registered = computed(() => Boolean(status.value.terdaftar))
const credential = computed(() => status.value.kredensial)

function formatDateTime(value) {
  if (!value) return '—'
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
  }).format(new Date(value))
}

async function loadStatus() {
  loading.value = true
  error.value = ''
  try {
    status.value = await getBiometricStatus()
  } catch (err) {
    error.value = normalizeError(err).message
  } finally {
    loading.value = false
  }
}

async function loadLogs() {
  logsLoading.value = true
  try {
    logs.value = (await getBiometricAuditLogs()).items
  } catch (err) {
    error.value = normalizeError(err).message
  } finally {
    logsLoading.value = false
  }
}

async function registerDevice() {
  registering.value = true
  error.value = ''
  actionMessage.value = ''
  try {
    await registerDeviceBiometric({
      userId: auth.nip || auth.user?.id || 'pegawai',
      userName: auth.nip || 'pegawai@e-tpp.local',
      displayName: auth.displayName,
      timpa: registered.value,
    })
    await Promise.all([loadStatus(), loadLogs()])
    actionMessage.value = 'Fingerprint/biometrik perangkat berhasil diaktifkan.'
  } catch (err) {
    error.value = err instanceof BiometricError ? err.message : normalizeError(err).message
  } finally {
    registering.value = false
  }
}

function openRevoke() { revokeDialog.value?.showModal() }
function closeRevoke() { revokeDialog.value?.close() }

async function confirmRevoke() {
  revoking.value = true
  try {
    await revokeBiometric()
    closeRevoke()
    await Promise.all([loadStatus(), loadLogs()])
    actionMessage.value = 'Biometrik perangkat berhasil dinonaktifkan.'
  } catch (err) {
    error.value = normalizeError(err).message
  } finally {
    revoking.value = false
  }
}

onMounted(() => {
  loadStatus()
  loadLogs()
})
</script>

<template>
  <AppShell>
    <header class="enter flex shrink-0 items-center gap-2.5 px-5 pt-5 pb-2">
      <RouterLink :to="{ name: 'profil' }" class="icon-btn -ml-2" aria-label="Kembali ke profil">
        <ArrowLeft class="h-5 w-5" aria-hidden="true" />
      </RouterLink>
      <div>
        <p class="eyebrow">Keamanan akun</p>
        <h1 class="mt-0.5 text-lg font-extrabold tracking-[-.02em]">Biometrik Perangkat</h1>
      </div>
    </header>

    <main class="app-scroll flex-1 overflow-y-auto px-5 pt-2 pb-8">
      <div v-if="error" class="enter mb-3 flex items-start gap-2 rounded-2xl border border-danger/20 bg-danger-soft/60 p-3 text-[11px] leading-relaxed text-danger" role="alert">
        <TriangleAlert class="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{{ error }}</span>
      </div>
      <div v-if="actionMessage" class="enter mb-3 flex items-start gap-2 rounded-2xl border border-ok/25 bg-white p-3 text-[11px] leading-relaxed text-ok" role="status">
        <CircleCheck class="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{{ actionMessage }}</span>
      </div>

      <section class="enter rounded-3xl border border-line bg-white p-4 shadow-soft" aria-label="Status biometrik perangkat">
        <div class="flex items-center gap-3">
          <span class="grid h-11 w-11 shrink-0 place-items-center rounded-2xl" :class="registered ? 'bg-brand-50 text-brand' : 'bg-paper text-muted'">
            <Fingerprint class="h-5 w-5" aria-hidden="true" />
          </span>
          <div class="min-w-0 flex-1">
            <p class="text-[13px] font-extrabold">{{ registered ? 'Fingerprint aktif' : 'Fingerprint belum aktif' }}</p>
            <p class="mt-0.5 text-[10.5px] text-muted">Biometrik yang tersedia pada perangkat ini.</p>
          </div>
        </div>

        <div v-if="loading" class="mt-4 flex items-center gap-2 text-[11px] text-muted">
          <LoaderCircle class="h-4 w-4 animate-spin text-brand" aria-hidden="true" /> Memeriksa perangkat…
        </div>
        <dl v-else-if="credential" class="mt-4 space-y-2 rounded-2xl bg-paper/80 p-3 text-[10.5px]">
          <div class="flex justify-between gap-3"><dt class="text-muted">Platform</dt><dd class="font-semibold">{{ credential.perangkat?.platform || 'Perangkat ini' }}</dd></div>
          <div class="flex justify-between gap-3"><dt class="text-muted">Terdaftar</dt><dd class="font-semibold">{{ formatDateTime(credential.terdaftarPada) }}</dd></div>
        </dl>

        <p class="mt-4 rounded-xl bg-brand-50/60 p-3 text-[10.5px] leading-relaxed text-[#565163]">
          Sidik jari, Face ID, atau PIN perangkat diproses oleh perangkat Anda. e-TPP hanya menyimpan credential ID WebAuthn, bukan data biometrik mentah.
        </p>
        <button type="button" class="mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand text-[12.5px] font-bold text-paper disabled:opacity-70" :disabled="loading || registering" @click="registerDevice">
          <LoaderCircle v-if="registering" class="h-4 w-4 animate-spin" aria-hidden="true" />
          <Fingerprint v-else class="h-4 w-4" aria-hidden="true" />
          {{ registering ? 'Meminta verifikasi perangkat…' : (registered ? 'Daftarkan Ulang Perangkat' : 'Aktifkan Fingerprint') }}
        </button>
        <button v-if="registered" type="button" class="mt-2 flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-danger/25 bg-white text-[12px] font-bold text-danger" :disabled="revoking" @click="openRevoke">
          <Trash2 class="h-4 w-4" aria-hidden="true" /> Nonaktifkan biometrik
        </button>
      </section>

      <section class="enter mt-5" aria-label="Riwayat biometrik perangkat">
        <div class="mb-2 flex items-center justify-between"><h2 class="text-[13px] font-extrabold">Riwayat aktivitas</h2><button type="button" class="inline-flex min-h-[36px] items-center gap-1 text-[10.5px] font-semibold text-brand" @click="loadLogs"><RefreshCw class="h-3.5 w-3.5" aria-hidden="true" />Muat ulang</button></div>
        <div v-if="logsLoading" class="flex justify-center rounded-2xl border border-line bg-white p-4 text-[10.5px] text-muted">Memuat riwayat…</div>
        <ul v-else class="divide-line/80 overflow-hidden rounded-3xl divide-y border border-line bg-white shadow-soft">
          <li v-for="log in logs" :key="log.id" class="flex items-start gap-3 p-3.5"><Check class="mt-0.5 h-4 w-4 shrink-0 text-ok" aria-hidden="true" /><div><p class="text-[11.5px] font-semibold">{{ log.aksi === 'cabut' ? 'Penonaktifan' : 'Pendaftaran perangkat' }}</p><p class="mt-0.5 text-[9.5px] text-muted">{{ formatDateTime(log.dibuatPada) }}</p></div></li>
          <li v-if="!logs.length" class="p-5 text-center text-[10.5px] text-muted">Belum ada aktivitas biometrik.</li>
        </ul>
      </section>
    </main>

    <dialog ref="revokeDialog" aria-labelledby="revoke-title" @click.self="closeRevoke">
      <div class="dialog-card rounded-3xl bg-paper p-5 shadow-lift">
        <Trash2 class="h-5 w-5 text-danger" aria-hidden="true" />
        <h2 id="revoke-title" class="mt-3 text-lg font-extrabold">Nonaktifkan biometrik perangkat?</h2>
        <p class="mt-1 text-[11.5px] leading-relaxed text-muted">Credential perangkat akan dicabut dari akun ini.</p>
        <div class="mt-5 grid grid-cols-2 gap-2"><button type="button" class="h-11 rounded-xl border border-line bg-white text-[12.5px] font-bold" @click="closeRevoke">Batal</button><button type="button" class="h-11 rounded-xl bg-danger text-[12.5px] font-bold text-white disabled:opacity-70" :disabled="revoking" @click="confirmRevoke">{{ revoking ? 'Memproses…' : 'Nonaktifkan' }}</button></div>
      </div>
    </dialog>
  </AppShell>
</template>
