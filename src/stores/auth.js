import { defineStore } from 'pinia'
import {
  clearToken,
  getToken,
  setToken as persistToken,
} from '../services/token'
import {
  devLogin,
  fetchLoginInfo,
  isMockApi,
  redirectToSso,
} from '../services/auth.service'

function decodeJwt(token) {
  try {
    const base64 = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
    const json = decodeURIComponent(
      atob(base64)
        .split('')
        .map((char) => '%' + ('00' + char.charCodeAt(0).toString(16)).slice(-2))
        .join(''),
    )
    return JSON.parse(json)
  } catch {
    return null
  }
}

export const useAuthStore = defineStore('auth', {
  state: () => ({
    token: getToken(),
    user: null,
    loadingUser: false,
    userError: null,
    showWelcome: false,
    loginMethod: 'sso',
  }),

  getters: {
    isAuthenticated: (state) => Boolean(state.token),
    tokenPayload: (state) => (state.token ? decodeJwt(state.token) : null),
    displayName: (state) =>
      state.user?.nama ||
      state.user?.name ||
      state.user?.nama_lengkap ||
      'Rani Anggraini',
    nip: (state) => state.user?.nip || decodeJwt(state.token)?.nip || '',
  },

  actions: {
    bootstrap() {
      const hashToken = this.readTokenFromHash()

      if (hashToken) {
        this.setToken(hashToken)
        this.loginMethod = 'sso'
        this.showWelcome = true
      }

      if (this.token) {
        this.fetchUser()
      }
    },

    readTokenFromHash() {
      const match = window.location.hash.match(/token=([^&]+)/)

      if (!match) {
        return null
      }

      const cleanUrl = window.location.pathname + window.location.search
      window.history.replaceState(null, '', cleanUrl)

      return decodeURIComponent(match[1])
    },

    setToken(token) {
      this.token = token
      persistToken(token)
    },

    async loginWithSso() {
      this.loginMethod = 'sso'

      if (isMockApi()) {
        const payload = await devLogin()
        this.setToken(payload.accessToken)
        this.user = payload.pegawai
        this.userError = null
        this.showWelcome = true
        return payload
      }

      redirectToSso()
      return null
    },

    async loginWithDev() {
      this.loginMethod = 'sso'
      const payload = await devLogin()
      this.setToken(payload.accessToken)
      this.user = payload.pegawai
      this.userError = null
      this.showWelcome = true
      return payload
    },

    async fetchUser() {
      if (!this.token) {
        return null
      }

      this.loadingUser = true
      this.userError = null

      try {
        const data = await fetchLoginInfo()
        const payload = data?.data ?? data
        this.user = payload?.user ?? payload
        return this.user
      } catch (error) {
        this.userError = error?.message || 'Gagal memuat data pengguna'
        return null
      } finally {
        this.loadingUser = false
      }
    },

    dismissWelcome() {
      this.showWelcome = false
    },

    logout() {
      this.token = null
      this.user = null
      this.userError = null
      this.showWelcome = false
      this.loginMethod = 'sso'
      clearToken()
    },
  },
})
