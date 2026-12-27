import { useAuthStore } from '../stores/auth'

export async function authGuard(to) {
  const auth = useAuthStore()

  await auth.bootstrap()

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
