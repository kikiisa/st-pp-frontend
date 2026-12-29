import { createRouter, createWebHistory } from 'vue-router'
import SsoView from '../views/SsoView.vue'
import BerandaView from '../views/BerandaView.vue'
import ProfilView from '../views/ProfilView.vue'
import RiwayatView from '../views/RiwayatView.vue'
import RincianView from '../views/RincianView.vue'
import BiometricView from '../views/BiometricView.vue'
import BantuanView from '../views/BantuanView.vue'
import TugasTambahanDetailView from '../views/TugasTambahanDetailView.vue'
import TugasTambahanView from '../views/TugasTambahanView.vue'
import KegiatanTambahanView from '../views/KegiatanTambahanView.vue'
import { authGuard } from './guards'

const routes = [
  {
    path: '/',
    redirect: { name: 'beranda' },
  },
  {
    path: '/masuk',
    name: 'masuk',
    component: SsoView,
    meta: { guestOnly: true, title: 'Masuk · e-TPP' },
  },
  {
    path: '/beranda',
    name: 'beranda',
    component: BerandaView,
    meta: { requiresAuth: true, title: 'Beranda · e-TPP' },
  },
  {
    path: '/profil',
    name: 'profil',
    component: ProfilView,
    meta: { requiresAuth: true, title: 'Profil · e-TPP' },
  },
  {
    path: '/riwayat',
    name: 'riwayat',
    component: RiwayatView,
    meta: { requiresAuth: true, title: 'Riwayat TPP · e-TPP' },
  },
  {
    path: '/rincian/:periode?',
    name: 'rincian',
    component: RincianView,
    meta: { requiresAuth: true, title: 'Rincian TPP · e-TPP' },
  },
  {
    path: '/biometrik',
    name: 'biometrik',
    component: BiometricView,
    meta: { requiresAuth: true, title: 'Biometrik Perangkat · e-TPP' },
  },
  {
    path: '/bantuan',
    name: 'bantuan',
    component: BantuanView,
    meta: { requiresAuth: true, title: 'Pusat Bantuan · e-TPP' },
  },
  {
    path: '/tugas-tambahan',
    name: 'tugas-tambahan',
    component: TugasTambahanView,
    meta: { requiresAuth: true, title: 'Tugas Tambahan · e-TPP' },
  },
  {
    path: '/tugas-tambahan/:id',
    name: 'tugas-tambahan-detail',
    component: TugasTambahanDetailView,
    meta: { requiresAuth: true, title: 'Detail Tugas Tambahan · e-TPP' },
  },
  {
    path: '/kegiatan-tambahan',
    name: 'kegiatan-tambahan',
    component: KegiatanTambahanView,
    meta: { requiresAuth: true, title: 'Kegiatan Tambahan · e-TPP' },
  },
  {
    path: '/:pathMatch(.*)*',
    redirect: { name: 'beranda' },
  },
]

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
  scrollBehavior: () => ({ top: 0 }),
})

router.beforeEach(authGuard)

router.afterEach((to) => {
  if (to.meta.title) {
    document.title = to.meta.title
  }
})

export default router
