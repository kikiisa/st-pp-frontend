<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import {
  ArrowLeft,
  CheckCircle2,
  FileImage,
  FileText,
  FileType,
  Info,
  LoaderCircle,
  Lock,
  Send,
  TriangleAlert,
  Undo2,
  UploadCloud,
  Users,
  X,
} from '@lucide/vue'
import { useTugasTambahanStore } from '../../stores/tugasTambahan'
import { useAuthStore } from '../../stores/auth'
import { normalizeError } from '../../services/error'
import {
  EVIDENCE_ACCEPT,
  classifyEvidence,
  formatFileSize,
  guessMimeType,
  validateEvidenceFile,
} from '../../data/tugasTambahan'
import TaskListCard from './TaskListCard.vue'
import TaskSummaryCard from './TaskSummaryCard.vue'
import WorkflowStepper from './WorkflowStepper.vue'
import PayloadPreview from './PayloadPreview.vue'

const props = defineProps({
  profile: {
    type: Object,
    default: null,
  },
})

const store = useTugasTambahanStore()
const auth = useAuthStore()

const selectedId = ref(null)
const catatan = ref('')
const files = ref([])
const fileInput = ref(null)
const isDragging = ref(false)
const uploadErrors = ref([])
const submitErrors = ref([])
const infoMessage = ref('')
const cancelDialog = ref(null)
const submitting = ref(false)
const canceling = ref(false)

const selectedTask = computed(() => store.findTask(selectedId.value))

const listItems = computed(() =>
  store.tasks
    .filter((task) => (task.daftarPelaksana?.length ?? 0) > 0)
    .map((task) => {
      const done = task.status === 'selesai'
      return {
        task,
        statusLabel: done ? 'Selesai' : 'Proses',
        statusTone: done
          ? 'bg-[#e7f3ee] text-ok'
          : 'bg-[#fbf3df] text-[#8a5a0b]',
        meta: `${task.jumlahPelaksana} pelaksana · ${
          done ? 'bukti lengkap' : 'menunggu laporan'
        }`,
      }
    }),
)

function isCurrentUser(person) {
  if (!person) return false

  const ids = [props.profile?.id, auth.user?.id].filter(Boolean)
  if (person.id && ids.includes(person.id)) return true

  const nips = [props.profile?.nip, auth.nip]
    .filter(Boolean)
    .map((value) => String(value).replace(/\s+/g, ''))
  if (
    person.nip &&
    nips.includes(String(person.nip).replace(/\s+/g, ''))
  ) {
    return true
  }

  const names = [props.profile?.nama, auth.displayName].filter(Boolean)
  return names.includes(person.nama)
}

function formatDateTime(value) {
  if (!value) return '—'
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value))
}

function evidenceKind(item) {
  return classifyEvidence(item?.namaFile, item?.tipeFile)
}

function evidenceTypeLabel(item) {
  const kind = evidenceKind(item)
  if (kind === 'image') return 'Gambar'
  if (kind === 'pdf') return 'PDF'
  if (kind === 'docx') return 'DOCX'
  return item?.tipeFile || 'Dokumen'
}

function scrollTop() {
  requestAnimationFrame(() => {
    const main = document.getElementById('tugas-main')
    if (main) main.scrollTo({ top: 0, behavior: 'auto' })
  })
}

function revokePreview(item) {
  if (item?.previewUrl) {
    URL.revokeObjectURL(item.previewUrl)
  }
}

function cleanupPreviews() {
  files.value.forEach(revokePreview)
}

function openTask(task) {
  cleanupPreviews()
  selectedId.value = task.id
  catatan.value = ''
  files.value = []
  uploadErrors.value = []
  submitErrors.value = []
  infoMessage.value = ''
  scrollTop()
}

function closeTask() {
  cleanupPreviews()
  selectedId.value = null
  catatan.value = ''
  files.value = []
  uploadErrors.value = []
  submitErrors.value = []
  infoMessage.value = ''
  scrollTop()
}

function pickFiles() {
  fileInput.value?.click()
}

function addFiles(fileList) {
  const incoming = Array.from(fileList || [])
  const rejected = []
  let added = 0

  for (const file of incoming) {
    const validation = validateEvidenceFile(file)
    if (!validation.ok) {
      rejected.push(`${file.name}: ${validation.reason}`)
      continue
    }

    const duplicate = files.value.some(
      (item) => item.namaFile === file.name && item.ukuran === file.size,
    )
    if (duplicate) {
      rejected.push(`${file.name}: File sudah ditambahkan.`)
      continue
    }

    const kategori = classifyEvidence(file.name, file.type)
    files.value.push({
      id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      namaFile: file.name,
      tipeFile: file.type || guessMimeType(file.name),
      ukuran: file.size,
      kategori,
      file,
      previewUrl:
        kategori === 'image' ? URL.createObjectURL(file) : null,
    })
    added += 1
  }

  uploadErrors.value = rejected
  if (added) submitErrors.value = []
}

function onFileChange(event) {
  addFiles(event.target.files)
  event.target.value = ''
}

function onDragOver(event) {
  event.preventDefault()
  isDragging.value = true
}

function onDragLeave(event) {
  event.preventDefault()
  isDragging.value = false
}

function onDrop(event) {
  event.preventDefault()
  isDragging.value = false
  addFiles(event.dataTransfer?.files)
}

function removeFile(id) {
  const item = files.value.find((entry) => entry.id === id)
  revokePreview(item)
  files.value = files.value.filter((entry) => entry.id !== id)
}

async function submitLaporan() {
  const errors = []
  if (!catatan.value.trim()) {
    errors.push('Catatan / ringkasan hasil pekerjaan wajib diisi.')
  }
  if (!files.value.length) {
    errors.push(
      'Unggah minimal 1 bukti evidence sebelum menandai tugas selesai.',
    )
  }
  submitErrors.value = errors
  if (errors.length) return

  submitting.value = true
  try {
    await store.kirimLaporan(selectedTask.value.id, {
      catatan: catatan.value,
      evidence: files.value.map((item) => item.file).filter(Boolean),
    })
    cleanupPreviews()
    files.value = []
    catatan.value = ''
    uploadErrors.value = []
    submitErrors.value = []
    infoMessage.value =
      'Laporan berhasil dikirim. Status tugas sekarang selesai dan bukti tersimpan.'
  } catch (error) {
    submitErrors.value = [normalizeError(error).message]
  } finally {
    submitting.value = false
  }
}

function openCancelDialog() {
  cancelDialog.value?.showModal()
}

function closeCancelDialog() {
  cancelDialog.value?.close()
}

async function confirmCancel() {
  const previous = selectedTask.value?.laporan ?? null
  closeCancelDialog()
  canceling.value = true
  try {
    await store.batalkanLaporan(selectedTask.value.id)
    cleanupPreviews()
    files.value = []
    catatan.value = previous?.catatan || ''
    uploadErrors.value = []
    submitErrors.value = []
    infoMessage.value = previous?.evidence?.length
      ? 'Laporan dibatalkan untuk revisi. Ringkasan sudah diisikan kembali; unggah ulang bukti evidence.'
      : 'Laporan dibatalkan. Silakan perbaiki lalu kirim ulang.'
  } catch (error) {
    submitErrors.value = [normalizeError(error).message]
  } finally {
    canceling.value = false
  }
}

async function loadTasks() {
  try {
    await store.fetchTasks()
  } catch {
    // Pesan kesalahan ditampilkan dari state store.
  }
}

onMounted(loadTasks)
onBeforeUnmount(cleanupPreviews)
</script>

<template>
  <template v-if="!selectedTask">
    <div class="enter mb-3 flex items-end justify-between gap-3">
      <div>
        <p class="eyebrow">Penugasan Anda</p>
        <h2 class="mt-0.5 text-[14px] font-extrabold">
          Penyelesaian Tugas Tambahan
        </h2>
      </div>
    </div>

    <div class="space-y-2.5">
      <div
        v-if="store.error"
        class="flex items-start gap-2 rounded-2xl border border-danger/20 bg-danger-soft/60 p-3 text-[10.5px] leading-relaxed text-danger"
        role="alert"
      >
        <TriangleAlert class="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{{ store.error }}</span>
      </div>
      <div
        v-else-if="store.loading && !store.tasks.length"
        class="flex items-center justify-center gap-2 rounded-3xl border border-line bg-white p-5 text-[11px] font-semibold text-muted shadow-soft"
      >
        <LoaderCircle class="h-4 w-4 animate-spin text-brand" aria-hidden="true" />
        Memuat tugas tambahan…
      </div>
      <TaskListCard
        v-for="item in listItems"
        :key="item.task.id"
        :task="item.task"
        :status-label="item.statusLabel"
        :status-tone="item.statusTone"
        :meta="item.meta"
        action-label="Kerjakan"
        @open="openTask"
      />
      <p
        v-if="!store.loading && !store.error && !listItems.length"
        class="rounded-3xl border border-line bg-white p-4 text-center text-[11px] text-muted shadow-soft"
      >
        Belum ada tugas tambahan yang ditugaskan kepada Anda.
      </p>
    </div>
  </template>

  <template v-else>
    <button
      type="button"
      class="pressable mb-3 inline-flex min-h-[40px] items-center gap-1.5 text-[11px] font-bold text-brand"
      @click="closeTask"
    >
      <ArrowLeft class="h-4 w-4" aria-hidden="true" />
      Kembali ke daftar
    </button>

    <TaskSummaryCard :task="selectedTask" />

    <section
      class="mt-4 rounded-3xl border border-line bg-white p-4 shadow-soft"
      aria-label="Alur penyelesaian tugas"
    >
      <h2 class="mb-3 text-[12.5px] font-extrabold">Alur Penyelesaian</h2>
      <WorkflowStepper :current="3" />
    </section>

    <div
      v-if="infoMessage"
      class="enter mt-3 flex items-start gap-2 rounded-2xl border border-brand-100 bg-brand-50/70 p-3 text-[10.5px] leading-relaxed text-brand"
      role="status"
    >
      <Info class="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <span>{{ infoMessage }}</span>
    </div>

    <section
      v-if="(selectedTask.daftarPelaksana?.length ?? 0) > 0"
      class="enter mt-4"
      aria-label="Daftar pelaksana tugas"
    >
      <h2 class="mb-2 flex items-center gap-1.5 text-[13px] font-extrabold">
        <Users class="h-4 w-4 text-brand" aria-hidden="true" />
        Daftar Pelaksana
      </h2>
      <div
        class="overflow-hidden rounded-3xl border border-line bg-white shadow-soft"
      >
        <table class="w-full text-left">
          <thead>
            <tr class="border-b border-line bg-paper/80">
              <th
                class="px-3 py-2 text-[9px] font-bold tracking-wider text-muted uppercase"
              >
                Pelaksana
              </th>
              <th
                class="px-3 py-2 text-[9px] font-bold tracking-wider text-muted uppercase"
              >
                Status
              </th>
            </tr>
          </thead>
          <tbody class="divide-line/80 divide-y">
            <tr
              v-for="person in selectedTask.daftarPelaksana"
              :key="person.id"
            >
              <td class="px-3 py-2.5">
                <p class="text-[10.5px] leading-tight font-bold">
                  {{ person.nama }}
                  <span
                    v-if="isCurrentUser(person)"
                    class="ml-1 rounded-full bg-brand px-1.5 py-0.5 text-[8px] font-bold text-paper"
                  >
                    Anda
                  </span>
                </p>
                <p class="mt-0.5 text-[9px] leading-relaxed text-muted">
                  {{ person.jabatan || 'Pelaksana' }} · NIP
                  {{ person.nip || '—' }}
                </p>
              </td>
              <td class="px-3 py-2.5 align-top">
                <span
                  class="inline-flex rounded-full px-2 py-1 text-[8.5px] font-bold"
                  :class="
                    person.status === 'selesai'
                      ? 'bg-[#e7f3ee] text-ok'
                      : 'bg-[#fbf3df] text-[#8a5a0b]'
                  "
                >
                  {{ person.status === 'selesai' ? 'Selesai' : 'Proses' }}
                </span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <section
      v-if="selectedTask.status === 'selesai' && selectedTask.laporan"
      class="enter mt-4 rounded-3xl border border-line bg-white p-4 shadow-soft"
      aria-label="Laporan penyelesaian tugas"
    >
      <div class="flex items-start justify-between gap-2">
        <div class="flex items-center gap-2">
          <span
            class="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#e7f3ee] text-ok"
          >
            <CheckCircle2 class="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h2 class="text-[12.5px] font-extrabold">Laporan Selesai</h2>
            <p class="mt-0.5 text-[9px] text-muted">
              Diserahkan
              {{ formatDateTime(selectedTask.laporan.waktuSelesai) }}
            </p>
          </div>
        </div>
        <span
          class="shrink-0 rounded-full bg-[#e7f3ee] px-2.5 py-1 text-[9px] font-bold text-ok"
        >
          Selesai
        </span>
      </div>

      <div class="mt-3 rounded-2xl bg-paper/70 p-3">
        <p class="text-[9px] font-bold tracking-wider text-muted uppercase">
          Catatan / Ringkasan Hasil
        </p>
        <p class="mt-1.5 text-[10.5px] leading-relaxed text-ink/80">
          {{ selectedTask.laporan.catatan }}
        </p>
      </div>

      <div class="mt-3">
        <p class="text-[9px] font-bold tracking-wider text-muted uppercase">
          Bukti Evidence ({{ selectedTask.laporan.evidence?.length ?? 0 }})
        </p>
        <ul class="mt-1.5 space-y-2">
          <li
            v-for="(item, index) in selectedTask.laporan.evidence"
            :key="`${item.namaFile}-${index}`"
            class="flex items-center gap-2.5 rounded-2xl border border-line bg-white p-2.5"
          >
            <span
              class="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-paper text-brand"
            >
              <FileImage
                v-if="evidenceKind(item) === 'image'"
                class="h-4 w-4"
                aria-hidden="true"
              />
              <FileType
                v-else-if="evidenceKind(item) === 'docx'"
                class="h-4 w-4"
                aria-hidden="true"
              />
              <FileText v-else class="h-4 w-4" aria-hidden="true" />
            </span>
            <div class="min-w-0 flex-1">
              <p class="truncate text-[10.5px] font-semibold">
                {{ item.namaFile }}
              </p>
              <p class="text-[9px] text-muted">
                {{ evidenceTypeLabel(item) }} · {{ formatFileSize(item.ukuran) }}
              </p>
            </div>
          </li>
        </ul>
      </div>

      <button
        type="button"
        class="pressable mt-3 flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-danger/25 bg-white text-[11.5px] font-bold text-danger transition hover:bg-danger-soft/50"
        @click="openCancelDialog"
      >
        <Undo2 class="h-4 w-4" aria-hidden="true" />
        Batalkan / Revisi Laporan
      </button>
    </section>

    <section
      v-else-if="(selectedTask.daftarPelaksana?.length ?? 0) > 0"
      class="enter mt-4 rounded-3xl border border-line bg-white p-4 shadow-soft"
      aria-label="Form penyelesaian laporan"
    >
      <div class="flex items-start gap-2">
        <span
          class="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand"
        >
          <Send class="h-4 w-4" aria-hidden="true" />
        </span>
        <div>
          <h2 class="text-[12.5px] font-extrabold">Form Penyelesaian</h2>
          <p class="mt-0.5 text-[9.5px] leading-relaxed text-muted">
            Tugas hanya dapat ditandai selesai setelah bukti evidence valid
            diunggah.
          </p>
        </div>
      </div>

      <label class="mt-3 block">
        <span class="text-[10.5px] font-bold">
          Catatan / Ringkasan Hasil Pekerjaan
        </span>
        <textarea
          v-model="catatan"
          rows="4"
          maxlength="1000"
          placeholder="Tuliskan ringkasan hasil pekerjaan tugas tambahan…"
          class="mt-1.5 w-full resize-none rounded-2xl border border-line bg-paper/60 px-3 py-2.5 text-[11px] leading-relaxed outline-none focus:border-brand"
          @input="submitErrors = []"
        ></textarea>
      </label>

      <div class="mt-3">
        <p class="text-[10.5px] font-bold">
          Upload Bukti Evidence
          <span class="text-danger">*</span>
        </p>

        <div
          class="mt-1.5 rounded-2xl border-2 border-dashed p-4 text-center transition"
          :class="
            isDragging
              ? 'border-brand bg-brand-50'
              : 'border-line bg-paper/60 hover:border-brand/40'
          "
          role="button"
          tabindex="0"
          aria-label="Unggah bukti evidence"
          @click="pickFiles"
          @keydown.enter.prevent="pickFiles"
          @keydown.space.prevent="pickFiles"
          @dragover="onDragOver"
          @dragenter="onDragOver"
          @dragleave="onDragLeave"
          @drop="onDrop"
        >
          <span
            class="mx-auto grid h-10 w-10 place-items-center rounded-2xl bg-white text-brand ring-1 ring-line"
          >
            <UploadCloud class="h-5 w-5" aria-hidden="true" />
          </span>
          <p class="mt-2 text-[11px] font-bold">
            Tarik &amp; lepas file di sini
          </p>
          <p class="mt-0.5 text-[9.5px] text-muted">
            atau ketuk untuk memilih file (bisa lebih dari satu)
          </p>
          <p
            class="mt-2 inline-flex rounded-full bg-brand-50 px-2.5 py-1 text-[8.5px] font-semibold text-brand"
          >
            PDF, DOCX, JPG, JPEG, PNG, WEBP · maks 5 MB/file
          </p>
        </div>
        <input
          ref="fileInput"
          type="file"
          class="sr-only"
          multiple
          :accept="EVIDENCE_ACCEPT"
          @change="onFileChange"
        />

        <div
          v-if="uploadErrors.length"
          class="mt-2 rounded-2xl border border-danger/20 bg-danger-soft/60 p-3 text-[9.5px] leading-relaxed text-danger"
          role="alert"
        >
          <p class="flex items-center gap-1.5 font-bold">
            <TriangleAlert class="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Sebagian file ditolak
          </p>
          <ul class="mt-1 list-disc space-y-0.5 pl-4">
            <li v-for="(message, index) in uploadErrors" :key="index">
              {{ message }}
            </li>
          </ul>
        </div>

        <ul v-if="files.length" class="mt-3 space-y-2">
          <li
            v-for="item in files"
            :key="item.id"
            class="flex items-center gap-2.5 rounded-2xl border border-line bg-white p-2.5"
          >
            <span
              class="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-xl bg-paper text-brand"
            >
              <img
                v-if="item.previewUrl"
                :src="item.previewUrl"
                :alt="item.namaFile"
                class="h-full w-full object-cover"
              />
              <FileImage
                v-else-if="item.kategori === 'image'"
                class="h-4 w-4"
                aria-hidden="true"
              />
              <FileType
                v-else-if="item.kategori === 'docx'"
                class="h-4 w-4"
                aria-hidden="true"
              />
              <FileText v-else class="h-4 w-4" aria-hidden="true" />
            </span>
            <div class="min-w-0 flex-1">
              <p class="truncate text-[10.5px] font-semibold">
                {{ item.namaFile }}
              </p>
              <p class="text-[9px] text-muted">
                {{ evidenceTypeLabel(item) }} ·
                {{ formatFileSize(item.ukuran) }}
              </p>
            </div>
            <button
              type="button"
              class="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-danger transition hover:bg-danger-soft"
              :aria-label="`Hapus ${item.namaFile}`"
              @click="removeFile(item.id)"
            >
              <X class="h-4 w-4" aria-hidden="true" />
            </button>
          </li>
        </ul>
      </div>

      <div
        v-if="submitErrors.length"
        class="mt-3 rounded-2xl border border-danger/20 bg-danger-soft/60 p-3 text-[10px] leading-relaxed text-danger"
        role="alert"
      >
        <ul class="list-disc space-y-0.5 pl-4">
          <li v-for="(message, index) in submitErrors" :key="index">
            {{ message }}
          </li>
        </ul>
      </div>

      <button
        type="button"
        class="pressable mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand text-[12.5px] font-bold text-paper transition disabled:cursor-not-allowed disabled:opacity-40"
        :disabled="submitting"
        @click="submitLaporan"
      >
        <LoaderCircle
          v-if="submitting"
          class="h-4 w-4 animate-spin"
          aria-hidden="true"
        />
        <Send v-else class="h-4 w-4" aria-hidden="true" />
        Kirim Laporan &amp; Tandai Selesai
      </button>
      <p class="mt-2 text-center text-[9px] leading-relaxed text-muted">
        Setelah dikirim, status tugas berubah menjadi selesai dan laporan
        tampil dalam mode read-only.
      </p>
    </section>

    <section
      v-else
      class="enter mt-4 rounded-3xl border border-line bg-white p-4 shadow-soft"
      aria-label="Panel terkunci"
    >
      <div class="flex items-start gap-2.5">
        <span
          class="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-paper text-muted"
        >
          <Lock class="h-4 w-4" aria-hidden="true" />
        </span>
        <div>
          <h2 class="text-[12.5px] font-extrabold">Belum Ada Pelaksana</h2>
          <p class="mt-1 text-[10.5px] leading-relaxed text-muted">
            Tugas ini belum ditugaskan kepada tim pelaksana oleh Kepala Bidang.
          </p>
        </div>
      </div>
    </section>

    <PayloadPreview :payload="selectedTask" />
  </template>

  <dialog
    ref="cancelDialog"
    aria-labelledby="cancel-report-title"
    @click.self="closeCancelDialog"
  >
    <div class="dialog-card rounded-3xl bg-paper p-5 shadow-lift">
      <span
        class="grid h-11 w-11 place-items-center rounded-2xl bg-danger-soft text-danger"
      >
        <Undo2 class="h-5 w-5" aria-hidden="true" />
      </span>
      <h2 id="cancel-report-title" class="mt-3 text-lg font-extrabold">
        Batalkan laporan?
      </h2>
      <p class="mt-1 text-[11.5px] leading-relaxed text-muted">
        Status tugas akan kembali menjadi proses agar laporan dapat direvisi.
        Bukti evidence sebelumnya perlu diunggah ulang.
      </p>
      <div class="mt-5 grid grid-cols-2 gap-2">
        <button
          type="button"
          class="h-11 rounded-xl border border-line bg-white text-[12.5px] font-bold text-ink transition hover:bg-paper"
          @click="closeCancelDialog"
        >
          Batal
        </button>
        <button
          type="button"
          class="flex h-11 items-center justify-center rounded-xl bg-danger text-[12.5px] font-bold text-white transition hover:bg-danger/90 disabled:cursor-not-allowed disabled:opacity-50"
          :disabled="canceling"
          @click="confirmCancel"
        >
          {{ canceling ? 'Membatalkan…' : 'Ya, revisi' }}
        </button>
      </div>
    </div>
  </dialog>
</template>
