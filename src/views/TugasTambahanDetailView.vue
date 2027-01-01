<script setup>
import { computed, onMounted, ref } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import {
  ArrowLeft,
  CalendarClock,
  Check,
  CircleCheck,
  ClipboardList,
  Clock,
  FileText,
  Flag,
  Info,
  LoaderCircle,
  Lock,
  MapPin,
  Paperclip,
  Percent,
  Send,
  ShieldCheck,
  TriangleAlert,
  UserRound,
  Users,
} from '@lucide/vue'
import AppShell from '../components/AppShell.vue'
import {
  getPenerimaDisposisi,
  getTugasTambahanDetail,
  kirimDisposisi,
} from '../services/tugasTambahan.service'
import { normalizeError } from '../services/error'
import { getLoginInfo, getProfil } from '../services/app.service'
import { extractEselonValue, getEselonOption } from '../data/eselon'
import { useAuthStore } from '../stores/auth'

const route = useRoute()
const auth = useAuthStore()
const detail = ref(null)
const loading = ref(true)
const error = ref('')
const profileEselon = ref(null)
const penerima = ref([])
const penerimaLoading = ref(false)
const penerimaError = ref('')
const penerimaLoaded = ref(false)
const selectedRecipientIds = ref([])
const catatanDisposisi = ref('')
const submittingDisposisi = ref(false)
const disposisiError = ref('')
const disposisiSuccess = ref('')

const statusMap = {
  belum_selesai: { label: 'Berjalan', tone: 'bg-brand-50 text-brand' },
  terlambat: { label: 'Terlambat', tone: 'bg-danger-soft text-danger' },
  selesai: { label: 'Selesai', tone: 'bg-[#e7f3ee] text-ok' },
}

const prioritasMap = {
  tinggi: { label: 'Tinggi', tone: 'bg-danger-soft text-danger' },
  sedang: { label: 'Sedang', tone: 'bg-[#fbf3df] text-[#8a5a0b]' },
  rendah: { label: 'Rendah', tone: 'bg-brand-50 text-brand' },
}

const statusInfo = computed(
  () => statusMap[detail.value?.status] || statusMap.belum_selesai,
)
const isKadis = computed(() => getEselonOption(profileEselon.value)?.role === 'kadis')
// Checklist tidak boleh hilang hanya karena eselon di profil tidak
// terbaca: endpoint penerima-disposisi sendiri yang mengesahkan peran
// Kadis di server, jadi keberhasilan memuatnya juga membuka checklist.
const showChecklist = computed(() => isKadis.value || penerimaLoaded.value)
const recipientOptions = computed(() =>
  penerima.value
    .filter((person) => person?.id !== null && person?.id !== undefined)
    .map((person) => ({ ...person, id: String(person.id) })),
)
const prioritasInfo = computed(
  () => prioritasMap[detail.value?.prioritas] || prioritasMap.sedang,
)

const pemotonganList = computed(() => detail.value?.pemotongan ?? [])

const pemotonganNote = computed(() => {
  const status = detail.value?.statusPemotongan
  if (status === 'tidak_berlaku') {
    return {
      title: 'Tidak ada pemotongan TPP',
      text: 'Tugas selesai tepat waktu sehingga TPP dibayarkan penuh.',
      tone: 'border-ok/20 bg-[#eef7f2] text-ok',
      icon: CircleCheck,
    }
  }
  if (status === 'berlaku') {
    return {
      title: 'Pemotongan TPP diberlakukan',
      text: 'Tugas tidak selesai hingga tenggat. Pemotongan berjenjang berlaku sesuai urutan jabatan.',
      tone: 'border-danger/20 bg-danger-soft/60 text-danger',
      icon: TriangleAlert,
    }
  }
  return {
    title: 'Berlaku jika tugas tidak selesai',
    text: 'Selama tugas selesai sebelum tenggat, TPP tidak dipotong.',
    tone: 'border-brand-100 bg-brand-50/70 text-brand',
    icon: Info,
  }
})

function formatDate(value, options = {}) {
  if (!value) return '—'
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    ...options,
  }).format(new Date(value))
}

function formatDateTime(value) {
  return formatDate(value, { hour: '2-digit', minute: '2-digit' })
}

async function loadDetail() {
  loading.value = true
  error.value = ''
  try {
    detail.value = await getTugasTambahanDetail(route.params.id)
  } catch (err) {
    error.value = normalizeError(err).message
  } finally {
    loading.value = false
  }
}

async function loadKadisProfile() {
  let value = null
  try {
    const profile = await getProfil()
    value = extractEselonValue(profile?.user ?? profile?.pegawai ?? profile)
  } catch {
    // Try the login information endpoint below.
  }

  if (!getEselonOption(value)) {
    try {
      const loginInfo = await getLoginInfo()
      value = extractEselonValue(loginInfo?.user ?? loginInfo?.pegawai ?? loginInfo)
    } catch {
      // Use the authenticated user as the final available source.
    }
  }

  if (!getEselonOption(value)) value = extractEselonValue(auth.user)
  profileEselon.value = value
}

async function loadPenerima() {
  // Ambil penerima berdasarkan id tugas dari respons tugas tambahan.
  // Jangan gerbangi dengan isKadis: bila eselon profil tidak terbaca,
  // checklist tetap harus muncul untuk akun Kadis yang sah. Untuk akun
  // non-Kadis server menolak (403) dan panel tetap tersembunyi.
  if (!detail.value?.id || detail.value.disposisi?.diterimaKadis) return
  penerimaLoading.value = true
  penerimaError.value = ''
  try {
    const result = await getPenerimaDisposisi(detail.value.id)
    penerima.value = result.items
    penerimaLoaded.value = true
  } catch (err) {
    penerimaLoaded.value = false
    if (isKadis.value) penerimaError.value = normalizeError(err).message
  } finally {
    penerimaLoading.value = false
  }
}

async function submitDisposisi() {
  const selected = recipientOptions.value.filter((person) =>
    selectedRecipientIds.value.includes(person.id),
  )
  if (!selected.length) {
    disposisiError.value = 'Pilih minimal satu Sekretaris atau Kepala Bidang.'
    return
  }

  submittingDisposisi.value = true
  disposisiError.value = ''
  disposisiSuccess.value = ''
  try {
    const jenis = [...new Set(selected.map((person) => person.jenisPenerima || person.penerima).filter(Boolean))]
    detail.value = await kirimDisposisi(detail.value.id, {
      penerima: jenis.length ? jenis : undefined,
      penerimaPegawaiIds: selected.map((person) => person.id),
      catatan: catatanDisposisi.value,
    })
    disposisiSuccess.value = 'Disposisi berhasil diteruskan ke pejabat yang dipilih.'
  } catch (err) {
    disposisiError.value = normalizeError(err).message
  } finally {
    submittingDisposisi.value = false
  }
}

onMounted(async () => {
  await Promise.all([loadDetail(), loadKadisProfile()])
  await loadPenerima()
})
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
      <div class="min-w-0">
        <p class="eyebrow">Tugas tambahan pegawai</p>
        <h1 class="mt-0.5 truncate text-lg font-extrabold tracking-[-.02em]">
          Detail Tugas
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

      <div
        v-if="loading"
        class="mt-10 flex items-center justify-center gap-2 text-[11px] font-semibold text-muted"
      >
        <LoaderCircle class="h-4 w-4 animate-spin text-brand" aria-hidden="true" />
        Memuat detail tugas…
      </div>

      <template v-else-if="detail">
        <section
          class="enter rounded-3xl border border-line bg-white p-4 shadow-soft"
          aria-label="Ringkasan tugas"
        >
          <div class="flex items-start justify-between gap-2">
            <div class="min-w-0">
              <p class="text-[9px] font-semibold tracking-wider text-muted uppercase">
                {{ detail.kode }}
              </p>
              <h2 class="mt-1 text-[15px] leading-snug font-extrabold">
                {{ detail.judul }}
              </h2>
            </div>
            <span
              class="shrink-0 rounded-full px-2.5 py-1 text-[9.5px] font-bold"
              :class="statusInfo.tone"
            >
              {{ statusInfo.label }}
            </span>
          </div>

          <p class="mt-2.5 text-[10.5px] leading-relaxed text-muted">
            {{ detail.deskripsi }}
          </p>

          <div class="mt-3 flex flex-wrap gap-1.5">
            <span
              class="inline-flex items-center gap-1 rounded-full px-2 py-1 text-[9px] font-semibold"
              :class="prioritasInfo.tone"
            >
              <Flag class="h-3 w-3" aria-hidden="true" />
              Prioritas {{ prioritasInfo.label }}
            </span>
            <span
              class="inline-flex items-center gap-1 rounded-full bg-paper px-2 py-1 text-[9px] font-semibold text-muted"
            >
              <MapPin class="h-3 w-3" aria-hidden="true" />
              {{ detail.bidang }}
            </span>
          </div>

          <dl class="mt-4 grid grid-cols-2 gap-2">
            <div class="rounded-2xl bg-paper/80 p-3">
              <dt
                class="flex items-center gap-1 text-[9px] font-semibold text-muted uppercase"
              >
                <CalendarClock class="h-3 w-3" aria-hidden="true" />
                Tanggal mulai
              </dt>
              <dd class="mt-1 text-[11px] font-bold">
                {{ formatDate(detail.tanggalMulai) }}
              </dd>
            </div>
            <div class="rounded-2xl bg-paper/80 p-3">
              <dt
                class="flex items-center gap-1 text-[9px] font-semibold text-muted uppercase"
              >
                <Clock class="h-3 w-3" aria-hidden="true" />
                Tenggat waktu
              </dt>
              <dd class="mt-1 text-[11px] font-bold">
                {{ formatDateTime(detail.tenggatWaktu) }}
              </dd>
            </div>
          </dl>

          <div class="mt-3 rounded-2xl bg-paper/80 p-3">
            <p class="text-[9px] font-semibold text-muted uppercase">
              OPD tujuan
            </p>
            <p class="mt-1 text-[11.5px] font-bold">{{ detail.opd }}</p>
          </div>

          <div
            v-if="detail.catatanDisposisi"
            class="mt-3 rounded-2xl border border-brand-100 bg-brand-50/70 p-3"
          >
            <p class="flex items-center gap-1 text-[9px] font-semibold text-brand uppercase">
              <ClipboardList class="h-3 w-3" aria-hidden="true" />
              Catatan disposisi
            </p>
            <p class="mt-1 text-[10.5px] leading-relaxed text-[#565163]">
              {{ detail.catatanDisposisi }}
            </p>
          </div>
        </section>

        <section
          v-if="showChecklist"
          class="enter mt-4 rounded-3xl border border-line bg-white p-4 shadow-soft"
          aria-label="Checklist disposisi Kepala Dinas"
        >
          <template v-if="detail.disposisi?.diterimaKadis">
            <div class="flex items-center gap-2">
              <span class="grid h-9 w-9 place-items-center rounded-xl bg-[#e7f3ee] text-ok">
                <Lock class="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <h2 class="text-[12.5px] font-extrabold">Disposisi Terkunci</h2>
                <p class="mt-0.5 text-[9.5px] text-muted">
                  Tugas ini sudah diteruskan ke pejabat yang dipilih.
                </p>
              </div>
            </div>
          </template>

          <template v-else>
            <div class="flex items-start gap-2">
              <span class="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand">
                <ShieldCheck class="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <h2 class="text-[12.5px] font-extrabold">Checklist Disposisi</h2>
                <p class="mt-0.5 text-[9.5px] leading-relaxed text-muted">
                  Centang Sekretaris atau Kepala Bidang yang akan melaksanakan tugas tambahan.
                </p>
              </div>
            </div>

            <div
              v-if="penerimaLoading"
              class="mt-3 flex items-center justify-center gap-2 rounded-2xl border border-line bg-paper/50 p-4 text-[10px] font-semibold text-muted"
            >
              <LoaderCircle class="h-3.5 w-3.5 animate-spin text-brand" aria-hidden="true" />
              Memuat daftar penerima disposisi…
            </div>
            <p
              v-else-if="penerimaError"
              class="mt-3 rounded-2xl border border-danger/20 bg-danger-soft/60 p-3 text-[10px] leading-relaxed font-semibold text-danger"
              role="alert"
            >
              {{ penerimaError }}
            </p>
            <div v-else-if="recipientOptions.length" class="mt-3 space-y-2">
              <button
                v-for="person in recipientOptions"
                :key="person.id"
                type="button"
                class="flex w-full items-center gap-2.5 rounded-2xl border p-3 text-left transition"
                :class="selectedRecipientIds.includes(person.id) ? 'border-brand bg-brand-50/60' : 'border-line bg-white hover:bg-paper/60'"
                :aria-pressed="selectedRecipientIds.includes(person.id)"
                @click="selectedRecipientIds = selectedRecipientIds.includes(person.id) ? selectedRecipientIds.filter((id) => id !== person.id) : [...selectedRecipientIds, person.id]"
              >
                <span class="min-w-0 flex-1">
                  <span class="block text-[11px] leading-tight font-bold">{{ person.nama }}</span>
                  <span class="mt-0.5 block text-[9px] leading-relaxed text-muted">{{ person.jabatan }} · NIP {{ person.nip }}</span>
                  <span class="mt-1 inline-flex rounded-full bg-paper px-2 py-0.5 text-[8.5px] font-semibold text-muted">
                    {{ person.jenisPenerima === 'sekretaris' ? 'Sekretaris' : 'Kepala Bidang' }} · {{ person.eselonShort || person.eselonLabel }}
                  </span>
                </span>
                <span class="grid h-5 w-5 shrink-0 place-items-center rounded-md border" :class="selectedRecipientIds.includes(person.id) ? 'border-brand bg-brand text-paper' : 'border-line bg-white'">
                  <Check v-if="selectedRecipientIds.includes(person.id)" class="h-3 w-3" aria-hidden="true" />
                </span>
              </button>
            </div>
            <p v-else class="mt-3 rounded-2xl border border-line bg-paper/50 p-3 text-[10px] leading-relaxed text-muted">
              Tidak ada pejabat penerima disposisi untuk OPD tugas ini.
            </p>

            <label class="mt-3 block">
              <span class="text-[10.5px] font-bold">Catatan Instruksi <span class="font-medium text-muted">(opsional)</span></span>
              <textarea v-model="catatanDisposisi" rows="3" maxlength="500" placeholder="Tuliskan instruksi untuk pejabat yang dipilih…" class="mt-1.5 w-full resize-none rounded-2xl border border-line bg-paper/60 px-3 py-2.5 text-[11px] leading-relaxed outline-none focus:border-brand"></textarea>
            </label>
            <p v-if="disposisiError" class="mt-2 rounded-xl border border-danger/20 bg-danger-soft/60 px-3 py-2 text-[10px] leading-relaxed font-semibold text-danger" role="alert">
              {{ disposisiError }}
            </p>
            <p v-if="disposisiSuccess" class="mt-2 rounded-xl border border-ok/25 bg-[#eef7f2] px-3 py-2 text-[10px] leading-relaxed font-semibold text-ok" role="status">
              {{ disposisiSuccess }}
            </p>
            <button
              type="button"
              class="pressable mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand text-[12.5px] font-bold text-paper transition disabled:cursor-not-allowed disabled:opacity-40"
              :disabled="!selectedRecipientIds.length || submittingDisposisi || penerimaLoading"
              @click="submitDisposisi"
            >
              <LoaderCircle v-if="submittingDisposisi" class="h-4 w-4 animate-spin" aria-hidden="true" />
              <Send v-else class="h-4 w-4" aria-hidden="true" />
              Terima &amp; Teruskan Disposisi
            </button>
          </template>
        </section>

        <section class="enter mt-5" aria-label="Daftar pelaksana tugas">
          <h2 class="mb-2 flex items-center gap-1.5 text-[13px] font-extrabold">
            <Users class="h-4 w-4 text-brand" aria-hidden="true" />
            Untuk Siapa Saja
          </h2>
          <ul
            class="divide-line/80 overflow-hidden rounded-3xl divide-y border border-line bg-white shadow-soft"
          >
            <li
              v-for="orang in detail.pelaksana"
              :key="orang.id"
              class="flex items-start gap-3 p-3.5"
              :class="orang.saya ? 'bg-brand-50/40' : ''"
            >
              <span
                class="grid h-9 w-9 shrink-0 place-items-center rounded-xl"
                :class="
                  orang.saya
                    ? 'bg-brand text-paper'
                    : 'bg-brand-50 text-brand'
                "
              >
                <UserRound class="h-4 w-4" aria-hidden="true" />
              </span>
              <div class="min-w-0 flex-1">
                <p class="flex flex-wrap items-center gap-1.5 text-[12px] leading-tight font-semibold">
                  <span>{{ orang.nama }}</span>
                  <span
                    v-if="orang.saya"
                    class="rounded-full bg-brand px-2 py-0.5 text-[8.5px] font-bold text-paper"
                  >
                    Anda
                  </span>
                </p>
                <p class="mt-0.5 text-[10px] text-muted">{{ orang.jabatan }}</p>
                <p class="mt-0.5 text-[9.5px] text-muted/80">
                  NIP {{ orang.nip }}
                </p>
              </div>
              <span
                class="shrink-0 rounded-full bg-paper px-2 py-1 text-[9px] font-bold text-muted"
              >
                Pelaksana · {{ orang.persentase }}%
              </span>
            </li>
          </ul>
        </section>

        <section class="enter mt-5" aria-label="Pemotongan TPP berjenjang">
          <h2 class="mb-2 flex items-center gap-1.5 text-[13px] font-extrabold">
            <Percent class="h-4 w-4 text-brand" aria-hidden="true" />
            Pemotongan TPP Berjenjang
          </h2>

          <div
            class="mb-2.5 flex items-start gap-2.5 rounded-2xl border p-3"
            :class="pemotonganNote.tone"
          >
            <component
              :is="pemotonganNote.icon"
              class="mt-0.5 h-4 w-4 shrink-0"
              aria-hidden="true"
            />
            <div>
              <p class="text-[11px] font-bold">{{ pemotonganNote.title }}</p>
              <p class="mt-0.5 text-[10px] leading-relaxed opacity-90">
                {{ pemotonganNote.text }}
              </p>
            </div>
          </div>

          <ol
            class="divide-line/80 overflow-hidden rounded-3xl divide-y border border-line bg-white shadow-soft"
          >
            <li
              v-for="item in pemotonganList"
              :key="item.urutan"
              class="flex items-start gap-3 p-3.5"
            >
              <span
                class="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-brand-50 text-[10px] font-extrabold text-brand"
              >
                {{ item.urutan }}
              </span>
              <div class="min-w-0 flex-1">
                <p class="text-[11.5px] leading-tight font-bold">
                  {{ item.jabatan }}
                </p>
                <div v-if="item.daftar" class="mt-1 space-y-1">
                  <p
                    v-for="orang in item.daftar"
                    :key="orang.id"
                    class="text-[10px] text-muted"
                  >
                    {{ orang.nama }}
                    <span v-if="orang.saya" class="font-bold text-brand">
                      · Anda
                    </span>
                  </p>
                </div>
                <p v-else class="mt-1 text-[10px] text-muted">
                  {{ item.nama || '—' }}
                </p>
                <p v-if="item.nip" class="mt-0.5 text-[9.5px] text-muted/80">
                  NIP {{ item.nip }}
                </p>
              </div>
              <span
                class="shrink-0 rounded-full bg-danger-soft px-2.5 py-1 text-[10px] font-extrabold text-danger"
              >
                −{{ item.persentase }}%
              </span>
            </li>
          </ol>
        </section>

        <section
          v-if="detail.laporan"
          class="enter mt-5"
          aria-label="Laporan penyelesaian tugas"
        >
          <h2 class="mb-2 flex items-center gap-1.5 text-[13px] font-extrabold">
            <FileText class="h-4 w-4 text-brand" aria-hidden="true" />
            Laporan Penyelesaian
          </h2>
          <div
            class="rounded-3xl border border-line bg-white p-4 shadow-soft"
          >
            <div class="flex items-center justify-between gap-2">
              <p class="text-[9px] font-semibold tracking-wider text-muted uppercase">
                Diserahkan {{ formatDateTime(detail.laporan.tanggalSelesai) }}
              </p>
              <span
                v-if="detail.laporan.statusVerifikasi === 'disetujui'"
                class="rounded-full bg-[#e7f3ee] px-2.5 py-1 text-[9px] font-bold text-ok"
              >
                Disetujui
              </span>
            </div>
            <p class="mt-2 text-[10.5px] leading-relaxed text-muted">
              {{ detail.laporan.ringkasanHasil }}
            </p>
            <div
              v-if="detail.laporan.bukti"
              class="mt-3 flex items-center gap-2.5 rounded-2xl bg-paper/80 p-3"
            >
              <span
                class="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-white text-brand"
              >
                <Paperclip class="h-4 w-4" aria-hidden="true" />
              </span>
              <div class="min-w-0 flex-1">
                <p class="truncate text-[10.5px] font-semibold">
                  {{ detail.laporan.bukti.nama }}
                </p>
                <p class="text-[9.5px] text-muted">
                  {{ detail.laporan.bukti.ukuran }}
                </p>
              </div>
            </div>
          </div>
        </section>

        <section
          v-if="detail.lampiran"
          class="enter mt-5"
          aria-label="Lampiran pendukung"
        >
          <h2 class="mb-2 flex items-center gap-1.5 text-[13px] font-extrabold">
            <Paperclip class="h-4 w-4 text-brand" aria-hidden="true" />
            Lampiran Pendukung
          </h2>
          <div
            class="flex items-center gap-3 rounded-3xl border border-line bg-white p-4 shadow-soft"
          >
            <span
              class="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand"
            >
              <FileText class="h-4 w-4" aria-hidden="true" />
            </span>
            <div class="min-w-0 flex-1">
              <p class="truncate text-[11px] font-semibold">
                {{ detail.lampiran.nama }}
              </p>
              <p class="text-[9.5px] text-muted">{{ detail.lampiran.ukuran }}</p>
            </div>
            <a
              :href="detail.lampiran.url || '#'"
              class="pressable inline-flex min-h-[36px] shrink-0 items-center rounded-xl border border-line px-3 text-[10px] font-bold text-brand"
              @click.prevent
            >
              Lihat
            </a>
          </div>
        </section>

        <p
          class="mt-5 flex items-start gap-2 rounded-2xl border border-line bg-white/70 p-3 text-[9.5px] leading-relaxed text-muted"
        >
          <Info class="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand" aria-hidden="true" />
          Pemotongan TPP hanya berlaku jika tugas tidak selesai hingga tenggat
          waktu yang ditentukan.
        </p>
      </template>
    </main>
  </AppShell>
</template>
