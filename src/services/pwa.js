import { reactive, ref } from 'vue'

const deferredPrompt = ref(null)

export const pwaState = reactive({
  installable: false,
  installed: false,
  standalone: false,
})

function detectStandalone() {
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    window.navigator.standalone === true
  )
}

function syncStandalone() {
  pwaState.standalone = detectStandalone()
  if (pwaState.standalone) {
    pwaState.installed = true
    pwaState.installable = false
    deferredPrompt.value = null
  }
}

export async function installApp() {
  const prompt = deferredPrompt.value
  if (!prompt) return false

  prompt.prompt()
  const choice = await prompt.userChoice.catch(() => null)
  deferredPrompt.value = null
  pwaState.installable = false

  if (choice?.outcome === 'accepted') {
    pwaState.installed = true
    return true
  }
  return false
}

function setupInstallPrompt() {
  syncStandalone()

  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault()
    deferredPrompt.value = event
    pwaState.installable = true
  })

  window.addEventListener('appinstalled', () => {
    deferredPrompt.value = null
    pwaState.installable = false
    pwaState.installed = true
  })

  window
    .matchMedia?.('(display-mode: standalone)')
    .addEventListener?.('change', syncStandalone)
}

function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return

  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((error) => {
      console.warn('Service worker gagal didaftarkan:', error)
    })
  })
}

export function initPwa() {
  setupInstallPrompt()
  registerServiceWorker()
}
