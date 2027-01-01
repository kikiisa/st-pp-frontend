import { defineStore } from 'pinia'
import {
  batalkanLaporan as batalkanLaporanApi,
  cariPegawaiPelaksana,
  getTugasTambahan,
  getTugasTambahanDetail,
  getPenerimaDisposisi,
  kirimDisposisi as kirimDisposisiApi,
  kirimLaporan as kirimLaporanApi,
  tetapkanPelaksana as tetapkanPelaksanaApi,
} from '../services/tugasTambahan.service'
import { normalizeError } from '../services/error'

function idPelaksana(person) {
  return typeof person === 'string' ? person : person?.id
}

export const useTugasTambahanStore = defineStore('tugasTambahan', {
  state: () => ({
    tasks: [],
    loading: false,
    loaded: false,
    error: '',
  }),

  getters: {
    findTask: (state) => (id) => state.tasks.find((task) => task.id === id) || null,
  },

  actions: {
    upsert(task) {
      if (!task?.id) return null
      const index = this.tasks.findIndex((item) => item.id === task.id)
      if (index >= 0) {
        this.tasks.splice(index, 1, task)
      } else {
        this.tasks.push(task)
      }
      return task
    },

    async fetchTasks(params = {}) {
      this.loading = true
      this.error = ''
      try {
        const result = await getTugasTambahan(params)
        this.tasks = result.items
        this.loaded = true
        return result
      } catch (error) {
        this.error = normalizeError(error).message
        throw error
      } finally {
        this.loading = false
      }
    },

    async fetchTaskDetail(id) {
      const task = await getTugasTambahanDetail(id)
      this.upsert(task)
      return task
    },

    async fetchPenerimaDisposisi(tugasId) {
      return getPenerimaDisposisi(tugasId)
    },

    async kirimDisposisi(id, { penerima, penerimaPegawaiIds, catatan }) {
      const task = await kirimDisposisiApi(id, {
        penerima,
        penerimaPegawaiIds,
        catatan,
      })
      this.upsert(task)
      return task
    },

    async cariPegawai(params = {}) {
      return cariPegawaiPelaksana(params)
    },

    async tetapkanPelaksana(id, employees = []) {
      const pelaksanaIds = employees.map(idPelaksana).filter(Boolean)
      const task = await tetapkanPelaksanaApi(id, pelaksanaIds)
      this.upsert(task)
      return task
    },

    async kirimLaporan(id, { catatan, evidence }) {
      const task = await kirimLaporanApi(id, { catatan, evidence })
      this.upsert(task)
      return task
    },

    async batalkanLaporan(id) {
      const previous = this.findTask(id)?.laporan ?? null
      const task = await batalkanLaporanApi(id)
      this.upsert(task)
      return previous || task
    },
  },
})
