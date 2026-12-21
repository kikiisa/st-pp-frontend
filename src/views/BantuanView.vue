<script setup>
import { onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import {
  ArrowLeft,
  BookOpen,
  ChevronDown,
  Clock,
  LoaderCircle,
  Mail,
  MapPin,
  Phone,
  TriangleAlert,
} from '@lucide/vue'
import AppShell from '../components/AppShell.vue'
import { getFaq, getKontak } from '../services/bantuan.service'
import { normalizeError } from '../services/error'

const kontak = ref(null)
const faq = ref([])
const istilah = ref([])
const loading = ref(true)
const error = ref('')
const openIndex = ref(0)

async function loadBantuan() {
  loading.value = true
  error.value = ''
  try {
    const [contact, knowledge] = await Promise.all([getKontak(), getFaq()])
    kontak.value = contact
    faq.value = knowledge.faq
    istilah.value = knowledge.istilah
  } catch (err) {
    error.value = normalizeError(err).message
  } finally {
    loading.value = false
  }
}

function toggle(index) {
  openIndex.value = openIndex.value === index ? -1 : index
}

onMounted(loadBantuan)
</script>

<template>
  <AppShell>
    <header class="enter flex shrink-0 items-center gap-2.5 px-5 pt-5 pb-2">
      <RouterLink
        :to="{ name: 'profil' }"
        class="icon-btn -ml-2"
        aria-label="Kembali ke profil"
      >
        <ArrowLeft class="h-5 w-5" aria-hidden="true" />
      </RouterLink>
      <div>
        <p class="eyebrow">Bantuan &amp; informasi</p>
        <h1 class="mt-0.5 text-lg font-extrabold tracking-[-.02em]">
          Pusat Bantuan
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
        class="mt-8 flex items-center justify-center gap-2 text-[11px] font-semibold text-muted"
      >
        <LoaderCircle class="h-4 w-4 animate-spin text-brand" aria-hidden="true" />
        Memuat bantuan…
      </div>

      <template v-else>
        <section
          v-if="kontak"
          class="enter rounded-3xl border border-line bg-white p-4 shadow-soft"
          aria-label="Kontak kepegawaian"
        >
          <h2 class="text-[13px] font-extrabold">{{ kontak.bagian }}</h2>
          <p class="mt-0.5 text-[10.5px] text-muted">{{ kontak.unit }}</p>

          <ul class="mt-3 space-y-2 text-[11px]">
            <li class="flex items-center gap-2.5">
              <span
                class="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand"
              >
                <Mail class="h-4 w-4" aria-hidden="true" />
              </span>
              <a
                :href="`mailto:${kontak.email}`"
                class="min-w-0 flex-1 truncate font-semibold text-brand"
              >
                {{ kontak.email }}
              </a>
            </li>
            <li class="flex items-center gap-2.5">
              <span
                class="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand"
              >
                <Phone class="h-4 w-4" aria-hidden="true" />
              </span>
              <a
                :href="`tel:${kontak.telepon}`"
                class="min-w-0 flex-1 truncate font-semibold text-brand"
              >
                {{ kontak.telepon }}
              </a>
            </li>
            <li class="flex items-center gap-2.5">
              <span
                class="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand"
              >
                <Clock class="h-4 w-4" aria-hidden="true" />
              </span>
              <span class="min-w-0 flex-1 text-muted">{{ kontak.jamLayanan }}</span>
            </li>
            <li class="flex items-center gap-2.5">
              <span
                class="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand"
              >
                <MapPin class="h-4 w-4" aria-hidden="true" />
              </span>
              <span class="min-w-0 flex-1 text-muted">{{ kontak.lokasi }}</span>
            </li>
          </ul>
        </section>

        <section class="enter mt-5" aria-label="Pertanyaan umum">
          <h2 class="mb-2 text-[13px] font-extrabold">Pertanyaan umum</h2>
          <div
            class="divide-line/80 overflow-hidden rounded-3xl divide-y border border-line bg-white shadow-soft"
          >
            <div v-for="(item, index) in faq" :key="item.id">
              <button
                type="button"
                class="flex w-full items-center gap-3 p-4 text-left"
                :aria-expanded="openIndex === index"
                @click="toggle(index)"
              >
                <span class="min-w-0 flex-1 text-[12px] leading-tight font-semibold">
                  {{ item.pertanyaan }}
                </span>
                <ChevronDown
                  class="h-4 w-4 shrink-0 text-muted transition-transform"
                  :class="{ 'rotate-180': openIndex === index }"
                  aria-hidden="true"
                />
              </button>
              <p
                v-if="openIndex === index"
                class="px-4 pb-4 text-[10.5px] leading-relaxed text-muted"
              >
                {{ item.jawaban }}
              </p>
            </div>
          </div>
        </section>

        <section class="enter mt-5" aria-label="Kamus istilah TPP">
          <h2 class="mb-2 flex items-center gap-1.5 text-[13px] font-extrabold">
            <BookOpen class="h-4 w-4 text-brand" aria-hidden="true" />
            Istilah TPP
          </h2>
          <dl
            class="divide-line/80 overflow-hidden rounded-3xl divide-y border border-line bg-white shadow-soft"
          >
            <div v-for="item in istilah" :key="item.id" class="p-4">
              <dt class="text-[12px] font-semibold">{{ item.istilah }}</dt>
              <dd class="mt-1 text-[10.5px] leading-relaxed text-muted">
                {{ item.definisi }}
              </dd>
            </div>
          </dl>
        </section>
      </template>
    </main>
  </AppShell>
</template>