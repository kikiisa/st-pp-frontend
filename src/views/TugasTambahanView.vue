<script setup>
import { computed, onMounted, ref } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import {
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronRight,
  Info,
  LoaderCircle,
  ShieldCheck,
  TriangleAlert,
  X,
} from '@lucide/vue'
import AppShell from '../components/AppShell.vue'
import DisposisiView from '../components/tugas-tambahan/DisposisiView.vue'
import PenugasanView from '../components/tugas-tambahan/PenugasanView.vue'
import PelaporanView from '../components/tugas-tambahan/PelaporanView.vue'
import { useAuthStore } from '../stores/auth'
import { getLoginInfo, getProfil } from '../services/app.service'
import {
  ESELON_LIST,
  ROLE_META,
  extractEselonValue,
  getEselonOption,
} from '../data/eselon'

const auth = useAuthStore()
const route = useRoute()

const profile = ref(null)
const profileEselon = ref(null)
const previewEselonId = ref(null)
const loading = ref(true)
const loadNotice = ref('')
const eselonDialog = ref(null)

function normalizeProfile(payload) {
  if (!payload) return null
  return payload.user ?? payload.pegawai ?? payload
}

const queryEselon = computed(() => getEselonOption(route.query.eselon))

const activeEselon = computed(() => {
  if (previewEselonId.value !== null) {
    return getEselonOption(previewEselonId.value)
  }
  if (queryEselon.value) return queryEselon.value
  return getEselonOption(profileEselon.value)
})

const meta = computed(() => ROLE_META[activeEselon.value?.role] || null)
const profileOption = computed(() => getEselonOption(profileEselon.value))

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

  if (getEselonOption(eselonValue)) {
    profileEselon.value = eselonValue
    loadNotice.value = ''
  } else {
    loadNotice.value = errors.join(' ')
  }

  loading.value = false
}

function openEselonDialog() {
  eselonDialog.value?.showModal()
}

function closeEselonDialog() {
  eselonDialog.value?.close()
}

function pickEselon(id) {
  previewEselonId.value = id
  closeEselonDialog()
}

function resetToProfile() {
  previewEselonId.value = null
  closeEselonDialog()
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
      <button
        v-if="activeEselon"
        type="button"
        class="pressable inline-flex shrink-0 items-center gap-1 rounded-full border border-brand-100 bg-brand-50 px-2.5 py-1.5 text-[9.5px] font-bold text-brand"
        :title="activeEselon.label"
        aria-label="Ubah pratinjau eselon"
        @click="openEselonDialog"
      >
        Eselon {{ activeEselon.id }}
        <ChevronDown class="h-3 w-3" aria-hidden="true" />
      </button>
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
          aria-labelledby="pick-eselon-title"
        >
          <span
            class="grid h-11 w-11 place-items-center rounded-2xl bg-brand-50 text-brand"
          >
            <ShieldCheck class="h-5 w-5" aria-hidden="true" />
          </span>
          <h2 id="pick-eselon-title" class="mt-3 text-[15px] font-extrabold">
            Pilih eselon untuk melanjutkan
          </h2>
          <p class="mt-1 text-[10.5px] leading-relaxed text-muted">
            ID eselon pengguna dibaca dari respons
            <code class="font-semibold text-brand">/login/info</code> atau
            <code class="font-semibold text-brand">/profil</code>. Karena belum
            tersedia pada respons tersebut, pilih eselon untuk melihat tampilan
            fitur yang sesuai.
          </p>

          <div class="mt-3 space-y-2">
            <button
              v-for="option in ESELON_LIST"
              :key="option.id"
              type="button"
              class="pressable flex w-full items-center gap-3 rounded-2xl border border-line bg-white p-3 text-left transition hover:border-brand/40 hover:bg-brand-50/40"
              @click="pickEselon(option.id)"
            >
              <span
                class="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-50 text-[10px] font-extrabold text-brand"
              >
                {{ option.id }}
              </span>
              <span class="min-w-0 flex-1">
                <span class="block text-[11px] leading-tight font-bold">
                  {{ option.label }}
                </span>
                <span class="mt-0.5 block text-[9px] text-muted">
                  {{ ROLE_META[option.role].title }}
                </span>
              </span>
              <ChevronRight
                class="h-4 w-4 shrink-0 text-muted"
                aria-hidden="true"
              />
            </button>
          </div>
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
            v-else
            :key="activeEselon.id"
            :profile="profile"
          />
        </template>
      </template>
    </main>
  </AppShell>

  <dialog
    ref="eselonDialog"
    aria-labelledby="eselon-dialog-title"
    @click.self="closeEselonDialog"
  >
    <div class="dialog-card rounded-3xl bg-paper p-5 shadow-lift">
      <div class="flex items-start justify-between gap-3">
        <div>
          <p class="eyebrow">Pratinjau peran</p>
          <h2 id="eselon-dialog-title" class="mt-1 text-lg font-extrabold">
            Pilih Eselon
          </h2>
        </div>
        <button
          type="button"
          class="icon-btn -mt-2 -mr-2"
          aria-label="Tutup pilihan eselon"
          @click="closeEselonDialog"
        >
          <X class="h-5 w-5" aria-hidden="true" />
        </button>
      </div>
      <p class="mt-1 text-[10px] leading-relaxed text-muted">
        Tampilan fitur dipisahkan berdasarkan ID eselon pengguna dari
        <code>/login/info</code> atau <code>/profil</code>.
      </p>

      <div class="app-scroll mt-4 max-h-[55dvh] space-y-2 overflow-y-auto">
        <button
          v-for="option in ESELON_LIST"
          :key="option.id"
          type="button"
          class="flex w-full items-start gap-3 rounded-2xl border p-3 text-left transition"
          :class="
            option.id === activeEselon?.id
              ? 'border-brand bg-brand-50'
              : 'border-line bg-white hover:bg-paper/70'
          "
          @click="pickEselon(option.id)"
        >
          <span
            class="grid h-8 w-8 shrink-0 place-items-center rounded-xl text-[10px] font-extrabold"
            :class="
              option.id === activeEselon?.id
                ? 'bg-brand text-paper'
                : 'bg-brand-50 text-brand'
            "
          >
            {{ option.id }}
          </span>
          <span class="min-w-0 flex-1">
            <span class="block text-[10.5px] leading-tight font-bold">
              {{ option.label }}
            </span>
            <span class="mt-0.5 block text-[9px] text-muted">
              {{ ROLE_META[option.role].title }}
            </span>
          </span>
          <Check
            v-if="option.id === activeEselon?.id"
            class="mt-1 h-4 w-4 shrink-0 text-brand"
            aria-hidden="true"
          />
        </button>
      </div>

      <button
        v-if="profileOption"
        type="button"
        class="mt-3 h-11 w-full rounded-xl border border-line bg-white text-[11px] font-bold text-ink transition hover:bg-paper"
        @click="resetToProfile"
      >
        Gunakan eselon dari profil ({{ profileOption.id }})
      </button>
    </div>
  </dialog>
</template>
