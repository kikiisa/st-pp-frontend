<script setup>
import { computed, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import {
  ArrowLeft,
  Info,
  LoaderCircle,
  ShieldCheck,
  TriangleAlert,
} from '@lucide/vue'
import AppShell from '../components/AppShell.vue'
import DisposisiView from '../components/tugas-tambahan/DisposisiView.vue'
import PenugasanView from '../components/tugas-tambahan/PenugasanView.vue'
import PelaporanView from '../components/tugas-tambahan/PelaporanView.vue'
import { useAuthStore } from '../stores/auth'
import { getLoginInfo, getProfil } from '../services/app.service'
import {
  getPenerimaDisposisi,
  getTugasTambahan,
} from '../services/tugasTambahan.service'
import {
  ROLE_META,
  extractEselonValue,
  getEselonOption,
} from '../data/eselon'

const auth = useAuthStore()

const profile = ref(null)
const profileEselon = ref(null)
const loading = ref(true)
const loadNotice = ref('')

function normalizeProfile(payload) {
  if (!payload) return null
  return payload.user ?? payload.pegawai ?? payload
}

const activeEselon = computed(() => getEselonOption(profileEselon.value))
const meta = computed(() => ROLE_META[activeEselon.value?.role] || null)

async function loadUserEselon() {
  loading.value = true
  loadNotice.value = ''
  const errors = []
  let eselonValue = null

  try {
    const profilData = normalizeProfile(await getProfil())
    profile.value = profilData
    eselonValue = extractEselonValue(profilData)
  } catch {
    errors.push('Respons /profil belum dapat dibaca.')
  }

  if (!getEselonOption(eselonValue)) {
    try {
      const loginInfo = await getLoginInfo()
      const loginUser = normalizeProfile(loginInfo)
      if (loginUser) {
        profile.value = { ...(profile.value || {}), ...loginUser }
      }
      const loginEselon = extractEselonValue(loginInfo)
      if (getEselonOption(loginEselon)) {
        eselonValue = loginEselon
      }
    } catch {
      errors.push('Respons /login/info belum dapat dibaca.')
    }
  }

  if (!getEselonOption(eselonValue)) {
    const authEselon = extractEselonValue(auth.user)
    if (getEselonOption(authEselon)) {
      eselonValue = authEselon
    }
  }

  // Cadangan terakhir: eselon profil tidak terbaca, tetapi akun Kadis
  // tetap harus melihat checklist disposisi. Server yang mengesahkan
  // peran, jadi coba ambil penerima disposisi dari tugas yang belum
  // didisposisikan (tugasId dari respons daftar tugas tambahan).
  if (!getEselonOption(eselonValue)) {
    try {
      const { items } = await getTugasTambahan({ page: 1, per_page: 20 })
      const pending = items.find(
        (task) => task?.id && !task.disposisi?.diterimaKadis,
      )
      if (pending) {
        await getPenerimaDisposisi(pending.id)
        eselonValue = 22
      }
    } catch {
      // Bukan Kadis / tidak ada tugas pending: tetap tampilkan
      // pemberitahuan akses seperti sebelumnya.
    }
  }

  if (getEselonOption(eselonValue)) {
    profileEselon.value = eselonValue
    loadNotice.value = ''
  } else {
    loadNotice.value = errors.join(' ')
  }

  loading.value = false
}

onMounted(loadUserEselon)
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
        <p class="eyebrow">{{ meta?.eyebrow || 'Fitur tugas tambahan' }}</p>
        <h1 class="mt-0.5 truncate text-lg font-extrabold tracking-[-.02em]">
          {{ meta?.title || 'Tugas Tambahan' }}
        </h1>
      </div>
      <span
        v-if="activeEselon"
        class="inline-flex shrink-0 items-center gap-1 rounded-full border border-brand-100 bg-brand-50 px-2.5 py-1.5 text-[9.5px] font-bold text-brand"
        :title="activeEselon.label"
      >
        Eselon {{ activeEselon.short || activeEselon.id }}
      </span>
    </header>

    <main
      id="tugas-main"
      class="app-scroll flex-1 overflow-y-auto px-5 pt-2 pb-8"
    >
      <div
        v-if="loadNotice"
        class="enter mb-3 flex items-start gap-2 rounded-2xl border border-danger/20 bg-danger-soft/60 p-3 text-[10.5px] leading-relaxed text-danger"
        role="alert"
      >
        <TriangleAlert class="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{{ loadNotice }}</span>
      </div>

      <div
        v-if="loading"
        class="mt-10 flex items-center justify-center gap-2 text-[11px] font-semibold text-muted"
      >
        <LoaderCircle class="h-4 w-4 animate-spin text-brand" aria-hidden="true" />
        Memuat data eselon pengguna…
      </div>

      <template v-else>
        <section
          v-if="!activeEselon"
          class="enter rounded-3xl border border-line bg-white p-5 shadow-soft"
          aria-labelledby="eselon-unavailable-title"
        >
          <span
            class="grid h-11 w-11 place-items-center rounded-2xl bg-brand-50 text-brand"
          >
            <ShieldCheck class="h-5 w-5" aria-hidden="true" />
          </span>
          <h2 id="eselon-unavailable-title" class="mt-3 text-[15px] font-extrabold">
            Akses fitur belum tersedia
          </h2>
          <p class="mt-1 text-[10.5px] leading-relaxed text-muted">
            ID eselon pengguna belum terbaca dari respons
            <code class="font-semibold text-brand">/login/info</code> atau
            <code class="font-semibold text-brand">/profil</code>. Fitur tugas
            tambahan hanya dapat dibuka sesuai eselon akun yang terdaftar.
          </p>
        </section>

        <template v-else>
          <div
            class="enter mb-4 flex items-start gap-2.5 rounded-2xl border border-brand-100 bg-brand-50/70 p-3"
            style="--d: 0.04s"
          >
            <Info class="mt-0.5 h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
            <div class="min-w-0">
              <p class="text-[10.5px] font-bold text-brand">
                {{ activeEselon.label }}
              </p>
              <p class="mt-0.5 text-[9.5px] leading-relaxed text-[#565163]">
                {{ meta?.subtitle }}
              </p>
            </div>
          </div>

          <DisposisiView
            v-if="activeEselon.role === 'kadis'"
            :key="activeEselon.id"
          />
          <PenugasanView
            v-else-if="activeEselon.role === 'kabid'"
            :key="activeEselon.id"
          />
          <PelaporanView
            v-else-if="activeEselon.role === 'pelaksana'"
            :key="activeEselon.id"
            :profile="profile"
          />
        </template>
      </template>
    </main>
  </AppShell>
</template>
