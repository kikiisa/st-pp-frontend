import { createApp } from 'vue'
import { createPinia } from 'pinia'
import './style.css'
import App from './App.vue'
import router from './router'
import { useAuthStore } from './stores/auth'
import { initPwa } from './services/pwa'

const app = createApp(App)
const pinia = createPinia()

app.use(pinia)

useAuthStore().bootstrap()
initPwa()

app.use(router)
router.isReady().then(() => app.mount('#app'))
