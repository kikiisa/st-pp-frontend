<script setup>
import { computed, onMounted, ref } from 'vue'
import { CircleCheck, Info, LoaderCircle, X } from '@lucide/vue'

const props = defineProps({
  user: {
    type: Object,
    default: null,
  },
  fallback: {
    type: Object,
    default: null,
  },
  loading: {
    type: Boolean,
    default: false,
  },
  error: {
    type: String,
    default: null,
  },
  method: {
    type: String,
    default: 'sso',
  },
})

const emit = defineEmits(['close'])

const methodLabel = computed(() => 'SSO Kabupaten Gorontalo')

const dialogRef = ref(null)

onMounted(() => {
  dialogRef.value?.showModal()
})

const labels = {
  id: 'ID',
  nip: 'NIP',
  nama: 'Nama',
  name: 'Nama',
  nama_lengkap: 'Nama Lengkap',
  email: 'Email',
  jabatan: 'Jabatan',
  pangkat: 'Pangkat',
  golongan: 'Golongan',
  pangkat_golongan: 'Pangkat/Golongan',
  unit_kerja: 'Unit Kerja',
  opd: 'OPD',
  instansi: 'Instansi',
  role: 'Peran',
  akses: 'Hak Akses',
  status: 'Status',
  telepon: 'Telepon',
  no_hp: 'No. HP',
  alamat: 'Alamat',
  foto: 'Foto',
}

function humanize(key) {
  return key
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase())
}

function formatValue(value, key) {
  if (value === null || value === undefined || value === '') {
    return '—'
  }

  if ((key === 'iat' || key === 'exp') && typeof value === 'number') {
    return new Date(value * 1000).toLocaleString('id-ID')
  }

  if (Array.isArray(value)) {
    if (value.length === 0) {
      return 'Tidak ada'
    }
    return value
      .map((item) =>
        typeof item === 'object' ? JSON.stringify(item) : String(item),
      )
      .join(', ')
  }

  if (typeof value === 'object') {
    return JSON.stringify(value)
  }

  if (typeof value === 'boolean') {
    return value ? 'Ya' : 'Tidak'
  }

  return String(value)
}

const source = computed(() => {
  if (props.user && Object.keys(props.user).length) {
    return props.user
  }
  return props.fallback || null
})

const entries = computed(() => {
  if (!source.value) {
    return []
  }

  return Object.entries(source.value).map(([key, value]) => ({
    key,
    label: labels[key] || humanize(key),
    value: formatValue(value, key),
  }))
})

function close() {
  dialogRef.value?.close()
  emit('close')
}
</script>

<template>
  <dialog
    ref="dialogRef"
    aria-labelledby="welcome-title"
    @click.self="close"
    @cancel.prevent="close"
  >
    <div class="dialog-card rounded-3xl bg-paper p-5 shadow-lift">
      <div class="flex items-start justify-between gap-3">
        <div class="flex items-center gap-3">
          <span
            class="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-brand-50 text-brand ring-1 ring-brand-100"
          >
            <CircleCheck class="h-6 w-6" aria-hidden="true" />
          </span>
          <div>
            <p class="eyebrow">Berhasil masuk</p>
            <h2 id="welcome-title" class="mt-0.5 text-lg font-extrabold">
              Selamat datang
            </h2>
          </div>
        </div>
        <button
          type="button"
          class="icon-btn -mt-2 -mr-2"
          aria-label="Tutup popup selamat datang"
          @click="close"
        >
          <X class="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      <p class="mt-2 text-[11.5px] leading-relaxed text-muted">
        Anda berhasil terautentikasi melalui
        <span class="font-semibold text-ink">{{ methodLabel }}</span
        >. Berikut data pengguna Anda.
      </p>

      <div
        v-if="error"
        class="mt-3 flex gap-2 rounded-xl bg-danger-soft/60 p-3 text-[10.5px] leading-relaxed text-danger"
      >
        <Info class="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{{ error }}</span>
      </div>

      <div
        v-if="entries.length"
        class="app-scroll mt-4 max-h-[46vh] overflow-y-auto rounded-2xl border border-line bg-white"
      >
        <dl class="divide-line/80 divide-y">
          <div
            v-for="row in entries"
            :key="row.key"
            class="flex items-start justify-between gap-3 px-3.5 py-2.5"
          >
            <dt class="shrink-0 text-[10.5px] font-semibold text-muted">
              {{ row.label }}
            </dt>
            <dd
              class="min-w-0 text-right text-[11px] font-semibold break-words text-ink"
            >
              {{ row.value }}
            </dd>
          </div>
        </dl>
      </div>

      <div
        v-else-if="loading"
        class="mt-4 flex items-center justify-center gap-2 rounded-2xl border border-line bg-white px-3.5 py-6 text-[11.5px] text-muted"
      >
        <LoaderCircle class="h-4 w-4 animate-spin" aria-hidden="true" />
        Memuat data pengguna…
      </div>

      <p
        v-else
        class="mt-4 rounded-2xl border border-line bg-white px-3.5 py-6 text-center text-[11.5px] text-muted"
      >
        Data pengguna tidak tersedia.
      </p>

      <button
        type="button"
        class="mt-4 h-11 w-full rounded-xl bg-brand text-[12.5px] font-bold text-paper transition hover:bg-brand-600 active:scale-[.99]"
        @click="close"
      >
        Mulai
      </button>
    </div>
  </dialog>
</template>
