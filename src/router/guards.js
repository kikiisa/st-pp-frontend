import { useAuthStore } from '../stores/auth'

/**
 * Guard template.
 * Ganti isi pengecekan dengan validasi token/sesi sungguhan bila backend siap.
 */
export function authGuard(to) {
  const auth = useAuthStore()

  if (to.meta.requiresAuth && !auth.isAuthenticated) {
    return {
      name: 'masuk',
      query: { redirect: to.fullPath },
    }
  }

  if (to.meta.guestOnly && auth.isAuthenticated) {
    return { name: 'beranda' }
  }

  return true
}
