<script setup>
import { computed, ref } from 'vue'
import {
  ArrowRight,
  Database,
  Eye,
  LoaderCircle,
  LockKeyhole,
  ShieldCheck,
  TriangleAlert,
} from '@lucide/vue'
import { useRoute, useRouter } from 'vue-router'
import AppShell from '../components/AppShell.vue'
import logoKabGor from '../assets/logokabgor.png'
import { useAuthStore } from '../stores/auth'

const auth = useAuthStore()
const route = useRoute()
const router = useRouter()
const loading = ref(false)
const loginError = ref('')

const mode = computed(() => {
  if (auth.phase === 'awaiting-biometric') {
    return auth.biometricAction === 'register' ? 'register' : 'verify'
  }

  if (auth.hasToken && auth.phase === 'error') {
    return 'resume'
  }

  return 'login'
})

const busy = computed(() => loading.value || auth.isBusy)

const title = computed(() => {
  if (auth.phase === 'checking') return 'Memeriksa sesi'
  if (mode.value === 'verify') return 'Verifikasi biometrik'
  if (mode.value === 'register') return 'Aktifkan biometrik perangkat'
  return 'Pilih metode masuk'
})

const description = computed(() => {
  if (auth.phase === 'checking') {
    return 'Memeriksa token SSO dan status perangkat Anda.'
  }
  if (mode.value === 'verify') {
    return 'Gunakan sidik jari, Face ID, atau PIN perangkat untuk membuka sesi.'
  }
  if (mode.value === 'register') {
    return 'Daftarkan sidik jari atau Face ID perangkat ini setelah masuk.'
  }
  return 'Gunakan akun resmi Kabupaten Gorontalo.'
})

const buttonEyebrow = computed(() => {
  if (mode.value === 'verify') return 'Verifikasi dengan'
  if (mode.value === 'register') return 'Aktifkan'
  if (mode.value === 'resume') return 'Lanjutkan'
  return 'Masuk dengan'
})

const buttonLabel = computed(() => {
  if (busy.value) {
    if (auth.phase === 'checking') return 'Memeriksa perangkat'
    if (mode.value === 'register') return 'Mendaftarkan perangkat'
    return 'Memverifikasi biometrik'
  }
  if (mode.value === 'verify') return 'Biometrik Perangkat'
  if (mode.value === 'register') return 'Fingerprint / Face ID'
  if (mode.value === 'resume') return 'Cek Ulang Sesi'
  return 'SSO Kabupaten Gorontalo'
})

const displayError = computed(() => loginError.value || auth.error)

async function handleLogin() {
  loginError.value = ''
  loading.value = true

  try {
    if (mode.value === 'verify' || mode.value === 'register') {
      await auth.continueBiometric()
    } else if (mode.value === 'resume') {
      await auth.resume()
    } else {
      auth.loginWithSso()
      return
    }

    if (auth.isAuthenticated) {
      const redirect =
        typeof route.query.redirect === 'string' &&
        route.query.redirect.startsWith('/')
          ? route.query.redirect
          : null

      router.replace(redirect || { name: 'beranda' })
    }
  } catch (error) {
    loginError.value =
      error?.response?.data?.error?.message ||
      error?.message ||
      'Gagal memproses sesi masuk. Silakan coba lagi.'
  } finally {
    loading.value = false
  }
}

const highlights = [
  { icon: ShieldCheck, label: 'SSO resmi' },
  { icon: Database, label: 'Data SIMGAJI' },
  { icon: Eye, label: 'Hanya baca' },
]
</script>

<template>
  <AppShell>
    <a
      href="#main"
      class="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-50 focus:rounded-lg focus:bg-ink focus:px-4 focus:py-2 focus:text-sm focus:text-paper"
      >Lewati ke konten</a
    >

    <main id="main" class="app-scroll flex flex-1 flex-col px-6 pt-7 pb-10">
      <header class="enter flex items-center justify-between gap-3">
        <div class="flex items-center gap-2.5">
          <div
            class="relative grid h-10 w-10 place-items-center rounded-[13px] bg-white p-1 shadow-sm ring-1 ring-line"
          >
            <img
              :src="logoKabGor"
              alt="Lambang Kabupaten Gorontalo"
              class="h-full w-full object-contain"
            />
          </div>
          <div>
            <p class="text-[15px] leading-none font-extrabold tracking-tight">
              ST-TPP
            </p>
            <p
              class="mt-1 text-[9px] font-semibold tracking-[.14em] text-muted uppercase"
            >
              Kab. Gorontalo
            </p>
          </div>
        </div>
      
      </header>

      <div
        class="enter flex flex-1 flex-col justify-center"
        style="--d: 0.06s"
      >
        <section aria-labelledby="sso-title">
          <div
            class="rounded-3xl border border-line bg-white p-5 shadow-soft"
          >
            <div class="flex items-center gap-3">
              <span
                class="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand ring-1 ring-brand-100"
              >
                <LockKeyhole class="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <h1
                  id="sso-title"
                  class="text-[15px] leading-tight font-extrabold"
                >
                  {{ title }}
                </h1>
                <p class="mt-0.5 text-[10.5px] text-muted">
                  {{ description }}
                </p>
              </div>
            </div>

            <button
              type="button"
              class="group mt-4 flex w-full items-center justify-between gap-3 rounded-2xl bg-brand p-2 pl-4 text-left text-paper shadow-sm transition hover:bg-brand-600 active:scale-[.99] disabled:opacity-70"
              :disabled="busy"
              @click="handleLogin"
            >
              <span class="flex min-w-0 items-center gap-3">
                <span
                  class="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white/10 ring-1 ring-white/15"
                >
                  <ShieldCheck
                    class="h-5 w-5 text-brand-100"
                    aria-hidden="true"
                  />
                </span>
                <span class="min-w-0">
                  <span
                    class="block text-[9px] font-bold tracking-[.14em] text-brand-100/80 uppercase"
                    >{{ buttonEyebrow }}</span
                  >
                  <span
                    class="block truncate text-[13.5px] leading-tight font-extrabold"
                    >{{ buttonLabel }}</span
                  >
                </span>
              </span>
              <span
                class="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-paper text-brand"
              >
                <LoaderCircle
                  v-if="busy"
                  class="h-4 w-4 animate-spin"
                  aria-hidden="true"
                />
                <ArrowRight
                  v-else
                  class="arrow-slide h-4 w-4"
                  aria-hidden="true"
                />
              </span>
            </button>

            <p
              v-if="displayError"
              class="mt-2 flex items-start gap-1.5 rounded-xl bg-danger-soft/60 p-2.5 text-[10px] leading-relaxed text-danger"
              role="alert"
            >
              <TriangleAlert class="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              {{ displayError }}
            </p>

            <p class="mt-3 flex items-start gap-1.5 text-[10px] leading-relaxed text-muted">
              <ShieldCheck class="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand" aria-hidden="true" />
              Token SSO disimpan di cookie aman dan sesi diverifikasi dengan biometrik perangkat.
            </p>
          </div>
        </section>

        
      </div>

      <footer class="enter pt-8 text-center" style="--d: 0.24s">
        <p class="text-[10px] font-semibold text-muted">
          Sumber data: EKINERJA &amp; SAKIP
        </p>
        <p class="mt-1 text-[10px] text-muted/80">
          ST-PP v1.1.0
        </p>
        <p class="mt-2">
          <a
            href="#"
            class="inline-flex min-h-11 items-center text-[11px] font-semibold text-brand hover:underline"
            @click.prevent
            >Butuh bantuan? Hubungi kepegawaian</a
          >
        </p>
      </footer>
    </main>
  </AppShell>
</template>
