<script setup>
import { computed, onMounted, ref } from 'vue'
import {
  CircleCheck,
  Download,
  Info,
  LoaderCircle,
  X,
} from '@lucide/vue'
import { installApp, pwaState } from '../services/pwa'

const emit = defineEmits(['close'])
const dialogRef = ref(null)
const installing = ref(false)
const message = ref('')
const error = ref('')

const canInstall = computed(() => pwaState.installable)

onMounted(() => {
  dialogRef.value?.showModal()
})

function close() {
  dialogRef.value?.close()
  emit('close')
}

async function handleInstall() {
  error.value = ''
  message.value = ''

  if (!canInstall.value) {
    close()
    return
  }

  installing.value = true

  try {
    const installed = await installApp()

    if (installed) {
      message.value = 'Aplikasi e-TPP berhasil dipasang.'
      close()
    } else {
      error.value =
        'Pemasangan dibatalkan. Anda dapat memasangnya nanti melalui Profil.'
    }
  } catch {
    error.value = 'Gagal memasang aplikasi. Silakan coba lagi.'
  } finally {
    installing.value = false
  }
}
</script>

<template>
  <dialog
    ref="dialogRef"
    aria-labelledby="install-title"
    @click.self="close"
    @cancel.prevent="close"
  >
    <div class="dialog-card rounded-3xl bg-paper p-5 shadow-lift">
      <div class="flex items-start justify-between gap-3">
        <div class="flex items-center gap-3">
          <span
            class="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-brand-50 text-brand ring-1 ring-brand-100"
          >
            <Download class="h-6 w-6" aria-hidden="true" />
          </span>
          <div>
            <p class="eyebrow">Saran aplikasi</p>
            <h2 id="install-title" class="mt-0.5 text-lg font-extrabold">
              Pasang e-TPP
            </h2>
          </div>
        </div>
        <button
          type="button"
          class="icon-btn -mt-2 -mr-2"
          aria-label="Tutup saran pemasangan aplikasi"
          @click="close"
        >
          <X class="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      <p class="mt-2 text-[11.5px] leading-relaxed text-muted">
        Pasang e-TPP ke layar utama perangkat agar lebih cepat dibuka dan terasa
        seperti aplikasi biasa.
      </p>

      <ul class="mt-3 space-y-2 rounded-2xl border border-line bg-white p-3 text-[10.5px] text-[#565163]">
        <li class="flex items-start gap-2">
          <CircleCheck class="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand" aria-hidden="true" />
          <span>Akses langsung dari ikon layar utama.</span>
        </li>
        <li class="flex items-start gap-2">
          <CircleCheck class="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand" aria-hidden="true" />
          <span>Tampilan layar penuh tanpa membuka browser.</span>
        </li>
      </ul>

      <div
        v-if="!canInstall"
        class="mt-3 flex gap-2 rounded-xl bg-brand-50/60 p-3 text-[10.5px] leading-relaxed text-[#565163]"
      >
        <Info class="mt-0.5 h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
        <span>
          Opsi pasang otomatis belum tersedia di browser ini. Gunakan menu
          browser seperti “Instal aplikasi” atau “Tambahkan ke Layar Utama”.
        </span>
      </div>

      <p
        v-if="error"
        class="mt-3 rounded-xl bg-danger-soft/60 p-3 text-[10.5px] leading-relaxed text-danger"
        role="alert"
      >
        {{ error }}
      </p>

      <div class="mt-4 grid grid-cols-2 gap-2">
        <button
          type="button"
          class="h-11 rounded-xl border border-line bg-white text-[12.5px] font-bold text-ink transition hover:bg-paper"
          @click="close"
        >
          Nanti
        </button>
        <button
          type="button"
          class="flex h-11 items-center justify-center gap-2 rounded-xl bg-brand text-[12.5px] font-bold text-paper transition hover:bg-brand-600 active:scale-[.99] disabled:opacity-70"
          :disabled="installing"
          @click="handleInstall"
        >
          <LoaderCircle
            v-if="installing"
            class="h-4 w-4 animate-spin"
            aria-hidden="true"
          />
          <Download v-else class="h-4 w-4" aria-hidden="true" />
          {{ canInstall ? (installing ? 'Memproses…' : 'Pasang Aplikasi') : 'Tutup' }}
        </button>
      </div>
    </div>
  </dialog>
</template>
