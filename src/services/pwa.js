import { reactive, ref } from 'vue'

const deferredPrompt = ref(null)

export const pwaState = reactive({
  installable: false,
  installed: false,
  standalone: false,
  platform: 'other',
})

function detectPlatform() {
  const ua = window.navigator.userAgent || ''

  if (/iPhone|iPad|iPod/i.test(ua)) return 'ios'
  if (/Android/i.test(ua)) return 'android'
  return 'desktop'
}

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

export function getInstallHint() {
  if (pwaState.platform === 'ios') {
    return 'Di iPhone/iPad: ketuk tombol Bagikan, lalu pilih “Tambahkan ke Layar Utama”.'
  }

  if (pwaState.platform === 'android') {
    return 'Di Android: buka menu browser (⋮), lalu pilih “Instal aplikasi” atau “Tambahkan ke Layar Utama”.'
  }

  return 'Di desktop: klik ikon Instal di address bar atau buka menu browser, lalu pilih “Instal e-TPP”.'
}

export async function installApp() {
  const prompt = deferredPrompt.value

  if (!prompt) return false

  try {
    prompt.prompt()
    const choice = await prompt.userChoice.catch(() => null)

    if (choice?.outcome === 'accepted') {
      pwaState.installed = true
      return true
    }

    return false
  } finally {
    deferredPrompt.value = null
    pwaState.installable = false
  }
}

function setupInstallPrompt() {
  if (typeof window === 'undefined') return

  pwaState.platform = detectPlatform()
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

  const base = import.meta.env.BASE_URL || '/'
  const scope = base.endsWith('/') ? base : `${base}/`
  const swUrl = `${scope}sw.js`

  const register = () => {
    navigator.serviceWorker
      .register(swUrl, { scope })
      .catch((error) => {
        console.warn('Service worker gagal didaftarkan:', error)
      })
  }

  if (document.readyState === 'complete') {
    register()
  } else {
    window.addEventListener('load', register, { once: true })
  }
}

setupInstallPrompt()

export function initPwa() {
  registerServiceWorker()
}
