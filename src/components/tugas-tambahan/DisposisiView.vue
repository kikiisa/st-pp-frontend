<script setup>
import { computed, onMounted, ref } from 'vue'
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Info,
  LoaderCircle,
  Lock,
  MessageSquareText,
  Send,
  ShieldCheck,
  TriangleAlert,
  UserRound,
  Users,
} from '@lucide/vue'
import { useTugasTambahanStore } from '../../stores/tugasTambahan'
import { normalizeError } from '../../services/error'
import TaskListCard from './TaskListCard.vue'
import TaskSummaryCard from './TaskSummaryCard.vue'
import WorkflowStepper from './WorkflowStepper.vue'
import PayloadPreview from './PayloadPreview.vue'

const store = useTugasTambahanStore()

const selectedId = ref(null)
const disposisiForm = ref({ penerima: [], catatan: '' })
const formError = ref('')
const infoMessage = ref('')
const submitting = ref(false)

const selectedTask = computed(() => store.findTask(selectedId.value))

const pendingCount = computed(
  () => store.tasks.filter((task) => !task.disposisi?.diterimaKadis).length,
)

const listItems = computed(() =>
  store.tasks.map((task) => {
    const sent = Boolean(task.disposisi?.diterimaKadis)
    return {
      task,
      statusLabel: sent ? 'Terdiposisi' : 'Perlu disposisi',
      statusTone: sent
        ? 'bg-[#e7f3ee] text-ok'
        : 'bg-[#fbf3df] text-[#8a5a0b]',
      meta: sent
        ? `Penerima: ${recipientLabelList(task)}`
        : 'Belum diteruskan ke pejabat',
    }
  }),
)

const recipientOptions = computed(() => {
  const task = selectedTask.value
  return [
    {
      key: 'sekretaris',
      title: 'Sekretaris',
      subtitle: 'Eselon II.a · Sekretaris Daerah / Sekretaris Dinas',
      eselon: '21',
      icon: UserRound,
    },
    {
      key: 'kabid',
      title: task?.bidang ? `Kepala ${task.bidang}` : 'Kepala Bidang',
      subtitle: 'Eselon III.a / III.b · Penanggung jawab bidang terkait',
      eselon: '31',
      icon: Users,
    },
  ]
})

function recipientName(key, task) {
  if (key === 'sekretaris') return 'Sekretaris'
  if (key === 'kabid' && task?.bidang) return `Kepala ${task.bidang}`
  if (key === 'kabid') return 'Kepala Bidang'
  return key
}

function recipientLabelList(task) {
  const recipients = task.disposisi?.penerima ?? []
  if (!recipients.length) return '—'
  return recipients.map((key) => recipientName(key, task)).join(', ')
}

function scrollTop() {
  requestAnimationFrame(() => {
    const main = document.getElementById('tugas-main')
    if (main) main.scrollTo({ top: 0, behavior: 'auto' })
  })
}

function openTask(task) {
  selectedId.value = task.id
  disposisiForm.value = {
    penerima: [...(task.disposisi?.penerima ?? [])],
    catatan: task.disposisi?.catatan || '',
  }
  formError.value = ''
  infoMessage.value = ''
  scrollTop()
}

function closeTask() {
  selectedId.value = null
  formError.value = ''
  infoMessage.value = ''
  scrollTop()
}

function toggleRecipient(key) {
  const index = disposisiForm.value.penerima.indexOf(key)
  if (index >= 0) {
    disposisiForm.value.penerima.splice(index, 1)
  } else {
    disposisiForm.value.penerima.push(key)
  }
  formError.value = ''
}

async function submitDisposisi() {
  if (!disposisiForm.value.penerima.length) {
    formError.value = 'Pilih minimal 1 penerima disposisi sebelum meneruskan tugas.'
    return
  }
  submitting.value = true
  formError.value = ''
  try {
    await store.kirimDisposisi(selectedTask.value.id, {
      penerima: disposisiForm.value.penerima,
      catatan: disposisiForm.value.catatan,
    })
    infoMessage.value =
      'Disposisi berhasil diteruskan. Akses panel Kepala Bidang yang dipilih sudah dibuka.'
  } catch (error) {
    formError.value = normalizeError(error).message
  } finally {
    submitting.value = false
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
</script>

<template>
  <template v-if="!selectedTask">
    <div class="enter mb-3 flex items-end justify-between gap-3">
      <div>
        <p class="eyebrow">Daftar tugas</p>
        <h2 class="mt-0.5 text-[14px] font-extrabold">
          Tugas Tambahan Masuk
        </h2>
      </div>
      <span
        v-if="pendingCount > 0"
        class="shrink-0 rounded-full bg-[#fbf3df] px-2.5 py-1 text-[9.5px] font-bold text-[#8a5a0b]"
      >
        {{ pendingCount }} perlu disposisi
      </span>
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
        @open="openTask"
      />
      <p
        v-if="!store.loading && !store.error && !listItems.length"
        class="rounded-3xl border border-line bg-white p-4 text-center text-[11px] text-muted shadow-soft"
      >
        Belum ada tugas tambahan untuk peran Anda.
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
      <WorkflowStepper :current="selectedTask.disposisi?.diterimaKadis ? 2 : 1" />
    </section>

    <div
      v-if="infoMessage"
      class="enter mt-3 flex items-start gap-2 rounded-2xl border border-ok/25 bg-[#eef7f2] p-3 text-[10.5px] leading-relaxed text-ok"
      role="status"
    >
      <CheckCircle2 class="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <span>{{ infoMessage }}</span>
    </div>

    <section
      v-if="selectedTask.disposisi?.diterimaKadis"
      class="enter mt-4 rounded-3xl border border-line bg-white p-4 shadow-soft"
      aria-label="Status disposisi"
    >
      <div class="flex items-center gap-2">
        <span
          class="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#e7f3ee] text-ok"
        >
          <Lock class="h-4 w-4" aria-hidden="true" />
        </span>
        <div>
          <h2 class="text-[12.5px] font-extrabold">Disposisi Terkunci</h2>
          <p class="mt-0.5 text-[9.5px] text-muted">
            Langkah disposisi sudah diteruskan.
          </p>
        </div>
      </div>

      <div class="mt-3">
        <p
          class="text-[9px] font-bold tracking-wider text-muted uppercase"
        >
          Penerima disposisi
        </p>
        <div class="mt-1.5 flex flex-wrap gap-1.5">
          <span
            v-for="key in selectedTask.disposisi.penerima"
            :key="key"
            class="rounded-full bg-brand-50 px-2.5 py-1 text-[9.5px] font-bold text-brand"
          >
            {{ recipientName(key, selectedTask) }}
          </span>
        </div>
      </div>

      <div class="mt-3 rounded-2xl bg-paper/70 p-3">
        <p
          class="flex items-center gap-1.5 text-[9px] font-bold tracking-wider text-muted uppercase"
        >
          <MessageSquareText class="h-3.5 w-3.5" aria-hidden="true" />
          Catatan instruksi
        </p>
        <p
          v-if="selectedTask.disposisi.catatan"
          class="mt-1.5 text-[10.5px] leading-relaxed text-ink/80"
        >
          “{{ selectedTask.disposisi.catatan }}”
        </p>
        <p v-else class="mt-1.5 text-[10px] text-muted">
          Tidak ada catatan tambahan dari Kepala Dinas.
        </p>
      </div>

      <p
        class="mt-3 flex items-start gap-2 rounded-2xl border border-brand-100 bg-brand-50/70 p-3 text-[9.5px] leading-relaxed text-brand"
      >
        <ShieldCheck class="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>
          Panel Kepala Bidang yang dipilih telah aktif. Penerima dapat
          melanjutkan penunjukan tim pelaksana.
        </span>
      </p>
    </section>

    <section
      v-else
      class="enter mt-4 rounded-3xl border border-line bg-white p-4 shadow-soft"
      aria-label="Checklist disposisi"
    >
      <div class="flex items-start gap-2">
        <span
          class="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand"
        >
          <ShieldCheck class="h-4 w-4" aria-hidden="true" />
        </span>
        <div>
          <h2 class="text-[12.5px] font-extrabold">Checklist Disposisi</h2>
          <p class="mt-0.5 text-[9.5px] leading-relaxed text-muted">
            Pilih minimal satu pejabat penerima sebelum meneruskan tugas.
          </p>
        </div>
      </div>

      <div class="mt-3 space-y-2">
        <button
          v-for="option in recipientOptions"
          :key="option.key"
          type="button"
          class="flex w-full items-center gap-2.5 rounded-2xl border p-3 text-left transition"
          :class="
            disposisiForm.penerima.includes(option.key)
              ? 'border-brand bg-brand-50/60'
              : 'border-line bg-white hover:bg-paper/60'
          "
          :aria-pressed="disposisiForm.penerima.includes(option.key)"
          @click="toggleRecipient(option.key)"
        >
          <span
            class="grid h-9 w-9 shrink-0 place-items-center rounded-xl"
            :class="
              disposisiForm.penerima.includes(option.key)
                ? 'bg-brand text-paper'
                : 'bg-brand-50 text-brand'
            "
          >
            <component :is="option.icon" class="h-4 w-4" aria-hidden="true" />
          </span>
          <span class="min-w-0 flex-1">
            <span class="block text-[11px] leading-tight font-bold">
              {{ option.title }}
            </span>
            <span class="mt-0.5 block text-[9px] leading-relaxed text-muted">
              {{ option.subtitle }}
            </span>
          </span>
          <span
            class="grid h-5 w-5 shrink-0 place-items-center rounded-md border"
            :class="
              disposisiForm.penerima.includes(option.key)
                ? 'border-brand bg-brand text-paper'
                : 'border-line bg-white'
            "
          >
            <Check
              v-if="disposisiForm.penerima.includes(option.key)"
              class="h-3 w-3"
              aria-hidden="true"
            />
          </span>
        </button>
      </div>
      <p class="mt-1.5 text-[9px] text-muted">
        Kode eselon penerima: 21 (Sekda) dan 31 (Kabag / Sekdis).
      </p>

      <label class="mt-3 block">
        <span class="text-[10.5px] font-bold">
          Catatan Instruksi
          <span class="font-medium text-muted">(opsional)</span>
        </span>
        <textarea
          v-model="disposisiForm.catatan"
          rows="3"
          maxlength="500"
          placeholder="Contoh: Mohon koordinasikan dengan pengelola kepegawaian bidang."
          class="mt-1.5 w-full resize-none rounded-2xl border border-line bg-paper/60 px-3 py-2.5 text-[11px] leading-relaxed outline-none focus:border-brand"
        ></textarea>
      </label>

      <p
        v-if="formError"
        class="mt-2 rounded-xl border border-danger/20 bg-danger-soft/60 px-3 py-2 text-[10px] leading-relaxed font-semibold text-danger"
        role="alert"
      >
        {{ formError }}
      </p>

      <button
        type="button"
        class="pressable mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand text-[12.5px] font-bold text-paper transition disabled:cursor-not-allowed disabled:opacity-40"
        :disabled="!disposisiForm.penerima.length || submitting"
        @click="submitDisposisi"
      >
        <LoaderCircle
          v-if="submitting"
          class="h-4 w-4 animate-spin"
          aria-hidden="true"
        />
        <Send v-else class="h-4 w-4" aria-hidden="true" />
        Terima &amp; Teruskan Disposisi
      </button>

      <p
        class="mt-2 flex items-start gap-1.5 text-[9px] leading-relaxed text-muted"
      >
        <Info class="mt-0.5 h-3 w-3 shrink-0 text-brand" aria-hidden="true" />
        Tombol nonaktif hingga minimal satu penerima dicentang. Disposisi akan
        mengunci langkah ini.
      </p>
    </section>

    <PayloadPreview :payload="selectedTask" />
  </template>
</template>
