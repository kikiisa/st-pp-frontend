<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import {
  ArrowLeft,
  CheckCircle2,
  LoaderCircle,
  Lock,
  MessageSquareText,
  Plus,
  Search,
  Send,
  TriangleAlert,
  UserPlus,
  Users,
  X,
} from '@lucide/vue'
import { useTugasTambahanStore } from '../../stores/tugasTambahan'
import { getEselonLabel } from '../../data/eselon'
import { normalizeError } from '../../services/error'
import TaskListCard from './TaskListCard.vue'
import TaskSummaryCard from './TaskSummaryCard.vue'
import WorkflowStepper from './WorkflowStepper.vue'
import PayloadPreview from './PayloadPreview.vue'

const store = useTugasTambahanStore()

const selectedId = ref(null)
const searchQuery = ref('')
const selectedIds = ref([])
const selectedEmployees = ref([])
const employeeResults = ref([])
const employeeLoading = ref(false)
const employeeError = ref('')
const errorMessage = ref('')
const infoMessage = ref('')
const submitting = ref(false)
let searchTimer = null

function hasKabidRecipient(task) {
  const disposisi = task?.disposisi ?? {}
  const penerima = Array.isArray(disposisi.penerima) ? disposisi.penerima : []
  if (penerima.includes('kabid')) return true
  if (
    penerima.some(
      (item) =>
        item &&
        typeof item === 'object' &&
        (item.jenisPenerima === 'kabid' || item.penerima === 'kabid'),
    )
  ) {
    return true
  }
  if (
    Array.isArray(disposisi.penerimaPegawaiIds) &&
    disposisi.penerimaPegawaiIds.length
  ) {
    return true
  }
  return penerima.some(
    (item) => typeof item === 'string' && item.startsWith('pgw_'),
  )
}

const selectedTask = computed(() => store.findTask(selectedId.value))
const accessible = computed(() => {
  const task = selectedTask.value
  return Boolean(task?.disposisi?.diterimaKadis && hasKabidRecipient(task))
})

const listItems = computed(() =>
  store.tasks
    .filter((task) => task.disposisi?.diterimaKadis)
    .map((task) => {
      const ready = hasKabidRecipient(task)
      const hasTeam = task.jumlahPelaksana > 0
      let statusLabel = 'Siap ditugaskan'
      let statusTone = 'bg-brand-50 text-brand'
      let meta = 'Belum ada pelaksana'

      if (!ready) {
        statusLabel = 'Terkunci'
        statusTone = 'bg-paper text-muted'
        meta = 'Belum didisposisikan ke bidang'
      } else if (hasTeam) {
        statusLabel = 'Tim ditetapkan'
        statusTone = 'bg-[#e7f3ee] text-ok'
        meta = `${task.jumlahPelaksana} pelaksana ditunjuk`
      }

      return { task, statusLabel, statusTone, meta }
    }),
)

const filteredEmployees = computed(() =>
  employeeResults.value.filter(
    (person) => !selectedIds.value.includes(person.id),
  ),
)

function initials(name = '') {
  return (
    name
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0])
      .join('')
      .toUpperCase() || 'P'
  )
}

function scrollTop() {
  requestAnimationFrame(() => {
    const main = document.getElementById('tugas-main')
    if (main) main.scrollTo({ top: 0, behavior: 'auto' })
  })
}

function openTask(task) {
  selectedId.value = task.id
  selectedEmployees.value = [...(task.daftarPelaksana ?? [])]
  selectedIds.value = selectedEmployees.value.map((person) => person.id)
  searchQuery.value = ''
  employeeResults.value = []
  employeeError.value = ''
  errorMessage.value = ''
  infoMessage.value = ''
  loadEmployees()
  scrollTop()
}

function closeTask() {
  selectedId.value = null
  selectedEmployees.value = []
  selectedIds.value = []
  employeeResults.value = []
  employeeError.value = ''
  errorMessage.value = ''
  infoMessage.value = ''
  scrollTop()
}

function addEmployee(person) {
  if (!selectedIds.value.includes(person.id)) {
    selectedIds.value.push(person.id)
    selectedEmployees.value.push(person)
  }
  errorMessage.value = ''
  infoMessage.value = ''
}

function removeEmployee(id) {
  selectedIds.value = selectedIds.value.filter((item) => item !== id)
  selectedEmployees.value = selectedEmployees.value.filter(
    (person) => person.id !== id,
  )
  errorMessage.value = ''
  infoMessage.value = ''
}

async function loadEmployees() {
  employeeLoading.value = true
  employeeError.value = ''
  try {
    const result = await store.cariPegawai({
      q: searchQuery.value.trim() || undefined,
      eselon: '99',
      page: 1,
      per_page: 20,
    })
    employeeResults.value = result.items
  } catch (error) {
    employeeResults.value = []
    employeeError.value = normalizeError(error).message
  } finally {
    employeeLoading.value = false
  }
}

async function submitPenugasan() {
  if (!selectedEmployees.value.length) {
    errorMessage.value =
      'Pilih minimal 1 pegawai sebagai pelaksana sebelum menyimpan penugasan.'
    return
  }
  submitting.value = true
  errorMessage.value = ''
  try {
    const task = await store.tetapkanPelaksana(
      selectedTask.value.id,
      selectedEmployees.value,
    )
    selectedEmployees.value = [...(task.daftarPelaksana ?? [])]
    selectedIds.value = selectedEmployees.value.map((person) => person.id)
    infoMessage.value = `Tim pelaksana berhasil disimpan (${selectedEmployees.value.length} orang).`
  } catch (error) {
    errorMessage.value = normalizeError(error).message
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

watch(searchQuery, () => {
  if (!selectedTask.value) return
  if (searchTimer) clearTimeout(searchTimer)
  searchTimer = setTimeout(loadEmployees, 250)
})

onMounted(loadTasks)
</script>

<template>
  <template v-if="!selectedTask">
    <div class="enter mb-3 flex items-end justify-between gap-3">
      <div>
        <p class="eyebrow">Daftar tugas bidang</p>
        <h2 class="mt-0.5 text-[14px] font-extrabold">
          Penugasan Tim Pelaksana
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
        action-label="Atur tim"
        @open="openTask"
      />
      <p
        v-if="!store.loading && !store.error && !listItems.length"
        class="rounded-3xl border border-line bg-white p-4 text-center text-[11px] text-muted shadow-soft"
      >
        Belum ada tugas yang didisposisikan oleh Kepala Dinas.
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
      <WorkflowStepper :current="2" />
    </section>

    <section
      v-if="!accessible"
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
          <h2 class="text-[12.5px] font-extrabold">Panel Penugasan Terkunci</h2>
          <p class="mt-1 text-[10.5px] leading-relaxed text-muted">
            Kepala Dinas belum mendisposisikan tugas ini ke bidang terkait.
            Panel penugasan tim baru aktif setelah disposisi diterima.
          </p>
        </div>
      </div>
      <div
        v-if="selectedTask.disposisi?.catatan"
        class="mt-3 rounded-2xl bg-paper/70 p-3"
      >
        <p
          class="flex items-center gap-1.5 text-[9px] font-bold tracking-wider text-muted uppercase"
        >
          <MessageSquareText class="h-3.5 w-3.5" aria-hidden="true" />
          Catatan Kepala Dinas
        </p>
        <p class="mt-1.5 text-[10.5px] leading-relaxed text-ink/80">
          “{{ selectedTask.disposisi.catatan }}”
        </p>
      </div>
    </section>

    <template v-else>
      <div
        v-if="infoMessage"
        class="enter mt-3 flex items-start gap-2 rounded-2xl border border-ok/25 bg-[#eef7f2] p-3 text-[10.5px] leading-relaxed text-ok"
        role="status"
      >
        <CheckCircle2 class="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{{ infoMessage }}</span>
      </div>

      <section
        class="enter mt-4 rounded-3xl border border-line bg-white p-4 shadow-soft"
        aria-label="Catatan instruksi Kepala Dinas"
      >
        <p
          class="flex items-center gap-1.5 text-[9px] font-bold tracking-wider text-muted uppercase"
        >
          <MessageSquareText class="h-3.5 w-3.5 text-brand" aria-hidden="true" />
          Instruksi Kepala Dinas
        </p>
        <p
          v-if="selectedTask.disposisi?.catatan"
          class="mt-2 text-[10.5px] leading-relaxed text-ink/80"
        >
          “{{ selectedTask.disposisi.catatan }}”
        </p>
        <p v-else class="mt-2 text-[10px] text-muted">
          Tidak ada catatan instruksi tambahan.
        </p>
      </section>

      <section
        class="enter mt-4 rounded-3xl border border-line bg-white p-4 shadow-soft"
        aria-label="Penunjukan tim pelaksana"
      >
        <div class="flex items-start justify-between gap-2">
          <div class="flex items-start gap-2">
            <span
              class="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand"
            >
              <UserPlus class="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h2 class="text-[12.5px] font-extrabold">Penunjukan Tim</h2>
              <p class="mt-0.5 text-[9.5px] leading-relaxed text-muted">
                Cari pegawai lalu ketuk untuk menambahkan ke tim.
              </p>
            </div>
          </div>
          <span
            class="shrink-0 rounded-full bg-brand-50 px-2.5 py-1 text-[9.5px] font-bold text-brand"
          >
            {{ selectedEmployees.length }} dipilih
          </span>
        </div>

        <div class="mt-3">
          <p
            class="text-[9px] font-bold tracking-wider text-muted uppercase"
          >
            Pelaksana terpilih
          </p>
          <div
            v-if="selectedEmployees.length"
            class="mt-1.5 flex flex-wrap gap-1.5"
          >
            <span
              v-for="person in selectedEmployees"
              :key="person.id"
              class="inline-flex items-center gap-1 rounded-full border border-brand-100 bg-brand-50 py-1 pr-1 pl-2.5 text-[9.5px] font-bold text-brand"
            >
              {{ person.nama }}
              <button
                type="button"
                class="grid h-5 w-5 place-items-center rounded-full bg-white text-brand transition hover:bg-danger-soft hover:text-danger"
                :aria-label="`Hapus ${person.nama}`"
                @click="removeEmployee(person.id)"
              >
                <X class="h-3 w-3" aria-hidden="true" />
              </button>
            </span>
          </div>
          <p
            v-else
            class="mt-1.5 rounded-2xl border border-dashed border-line bg-paper/50 px-3 py-2.5 text-[9.5px] text-muted"
          >
            Belum ada pegawai dipilih.
          </p>
        </div>

        <div class="mt-3">
          <label class="relative block">
            <Search
              class="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted"
              aria-hidden="true"
            />
            <input
              v-model="searchQuery"
              type="search"
              autocomplete="off"
              placeholder="Cari nama, NIP, jabatan, atau kode eselon…"
              class="h-11 w-full rounded-2xl border border-line bg-paper/60 pr-9 pl-9 text-[11px] outline-none focus:border-brand"
              aria-label="Cari pegawai"
            />
            <button
              v-if="searchQuery"
              type="button"
              class="absolute top-1/2 right-2.5 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-lg text-muted"
              aria-label="Hapus pencarian"
              @click="searchQuery = ''"
            >
              <X class="h-4 w-4" aria-hidden="true" />
            </button>
          </label>

          <div
            class="mt-2 flex items-center justify-between text-[9px] text-muted"
          >
            <span>
              {{ filteredEmployees.length }} pegawai dapat dipilih
            </span>
            <span>Calon pelaksana · Eselon 99</span>
          </div>

          <p
            v-if="employeeError"
            class="mt-2 rounded-xl border border-danger/20 bg-danger-soft/60 px-3 py-2 text-[10px] leading-relaxed font-semibold text-danger"
            role="alert"
          >
            {{ employeeError }}
          </p>

          <div
            class="app-scroll mt-1.5 max-h-64 overflow-y-auto rounded-2xl border border-line bg-white"
          >
            <div
              v-if="employeeLoading"
              class="flex items-center justify-center gap-2 p-4 text-[10px] font-semibold text-muted"
            >
              <LoaderCircle
                class="h-3.5 w-3.5 animate-spin text-brand"
                aria-hidden="true"
              />
              Mencari pegawai…
            </div>
            <ul
              v-else-if="filteredEmployees.length"
              class="divide-line/80 divide-y"
            >
              <li v-for="person in filteredEmployees" :key="person.id">
                <button
                  type="button"
                  class="flex w-full items-center gap-2.5 p-2.5 text-left transition hover:bg-brand-50/50"
                  @click="addEmployee(person)"
                >
                  <span
                    class="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-50 text-[10px] font-extrabold text-brand"
                  >
                    {{ initials(person.nama) }}
                  </span>
                  <span class="min-w-0 flex-1">
                    <span
                      class="block truncate text-[10.5px] leading-tight font-bold"
                    >
                      {{ person.nama }}
                    </span>
                    <span
                      class="mt-0.5 block truncate text-[9px] leading-relaxed text-muted"
                    >
                      {{ person.jabatan }} · NIP {{ person.nip }}
                    </span>
                    <span
                      class="mt-1 inline-flex rounded-full bg-paper px-2 py-0.5 text-[8.5px] font-semibold text-muted"
                    >
                      {{ person.eselonId }} · {{ getEselonLabel(person.eselonId) }}
                    </span>
                  </span>
                  <span
                    class="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-brand text-paper"
                  >
                    <Plus class="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                </button>
              </li>
            </ul>
            <p
              v-else
              class="p-4 text-center text-[10px] leading-relaxed text-muted"
            >
              {{
                searchQuery.trim()
                  ? 'Tidak ada pegawai yang cocok dengan pencarian.'
                  : 'Semua pegawai sudah dipilih.'
              }}
            </p>
          </div>
        </div>

        <div class="mt-3 flex items-center justify-between rounded-2xl bg-paper/70 p-3">
          <div>
            <p class="text-[9px] font-semibold tracking-wider text-muted uppercase">
              Jumlah pelaksana tersimpan
            </p>
            <p class="mt-0.5 text-[12px] font-extrabold">
              {{ selectedTask.jumlahPelaksana }} orang
            </p>
          </div>
          <span
            class="grid h-9 w-9 place-items-center rounded-xl bg-white text-brand ring-1 ring-line"
          >
            <Users class="h-4 w-4" aria-hidden="true" />
          </span>
        </div>

        <p
          v-if="errorMessage"
          class="mt-2 rounded-xl border border-danger/20 bg-danger-soft/60 px-3 py-2 text-[10px] leading-relaxed font-semibold text-danger"
          role="alert"
        >
          {{ errorMessage }}
        </p>

        <button
          type="button"
          class="pressable mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand text-[12.5px] font-bold text-paper transition disabled:cursor-not-allowed disabled:opacity-40"
          :disabled="!selectedEmployees.length || submitting"
          @click="submitPenugasan"
        >
          <LoaderCircle
            v-if="submitting"
            class="h-4 w-4 animate-spin"
            aria-hidden="true"
          />
          <Send v-else class="h-4 w-4" aria-hidden="true" />
          {{
            selectedTask.jumlahPelaksana > 0
              ? 'Perbarui Tim Pelaksana'
              : 'Tetapkan Tim Pelaksana'
          }}
        </button>
      </section>
    </template>

    <PayloadPreview :payload="selectedTask" />
  </template>
</template>
