import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'
import pkg from './package.json' with { type: 'json' }

// https://vite.dev/config/
export default defineConfig({
  plugins: [vue(), tailwindcss()],
  define: {
    // Versi aplikasi dari package.json, ditampilkan di footer
    // lewat src/version.js. Naikkan versi dengan `npm version
    // patch|minor|major`, jangan edit string versi di komponen.
    __APP_VERSION__: JSON.stringify(pkg.version),
  },
})
