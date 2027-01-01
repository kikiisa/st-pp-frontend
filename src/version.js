// Sumber kebenaran versi aplikasi adalah "version" di package.json.
// Vite menyuntikkannya saat build lewat define __APP_VERSION__
// (lihat vite.config.js), jadi footer tidak perlu diubah manual
// setiap kali versi naik.
export const APP_VERSION =
  typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '0.0.0'

export const APP_VERSION_LABEL = `v${APP_VERSION}`
