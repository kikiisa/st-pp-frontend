import { defineStore } from 'pinia'
import { MOCK_TUGAS_TAMBAHAN } from '../data/tugasTambahan'

function clone(value) {
  return JSON.parse(JSON.stringify(value))
}

export const useTugasTambahanStore = defineStore('tugasTambahan', {
  state: () => ({
    tasks: clone(MOCK_TUGAS_TAMBAHAN),
  }),

  getters: {
    findTask: (state) => (id) => state.tasks.find((task) => task.id === id) || null,
  },

  actions: {
    reset() {
      this.tasks = clone(MOCK_TUGAS_TAMBAHAN)
    },

    kirimDisposisi(id, { penerima, catatan }) {
      const task = this.tasks.find((item) => item.id === id)
      if (!task) return
      task.disposisi = {
        diterimaKadis: true,
        penerima: [...penerima],
        catatan: String(catatan || '').trim(),
      }
    },

    tetapkanPelaksana(id, employees) {
      const task = this.tasks.find((item) => item.id === id)
      if (!task) return
      const previousStatus = new Map(
        task.daftarPelaksana.map((person) => [person.id, person.status]),
      )
      task.daftarPelaksana = employees.map((person) => ({
        id: person.id,
        nama: person.nama,
        nip: person.nip,
        jabatan: person.jabatan,
        eselonId: person.eselonId,
        status: previousStatus.get(person.id) || 'proses',
      }))
      task.jumlahPelaksana = task.daftarPelaksana.length
    },

    kirimLaporan(id, { catatan, evidence }) {
      const task = this.tasks.find((item) => item.id === id)
      if (!task) return
      task.status = 'selesai'
      task.laporan = {
        catatan: String(catatan || '').trim(),
        waktuSelesai: new Date().toISOString(),
        evidence: evidence.map((item) => ({
          namaFile: item.namaFile,
          tipeFile: item.tipeFile,
          ukuran: item.ukuran,
        })),
      }
      task.daftarPelaksana = task.daftarPelaksana.map((person) => ({
        ...person,
        status: 'selesai',
      }))
    },

    batalkanLaporan(id) {
      const task = this.tasks.find((item) => item.id === id)
      if (!task) return null
      const previous = task.laporan ? clone(task.laporan) : null
      task.status = 'belum_selesai'
      task.laporan = null
      task.daftarPelaksana = task.daftarPelaksana.map((person) => ({
        ...person,
        status: 'proses',
      }))
      return previous
    },
  },
})
