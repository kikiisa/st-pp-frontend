import { createApp } from 'vue'
import { createPinia } from 'pinia'
import './style.css'
import App from './App.vue'
import { useAuthStore } from './stores/auth'
import { initPwa } from './services/pwa'

async function start() {
  const app = createApp(App)
  const pinia = createPinia()

  app.use(pinia)

  const auth = useAuthStore()
  const ready = auth.bootstrap()
  initPwa()

  const { default: router } = await import('./router')

  app.use(router)
  await router.isReady()
  await ready
  app.mount('#app')
}

start()
