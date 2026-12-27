import { defineStore } from 'pinia'
import {
  fetchUserInfo,
  lockSession,
  readSsoCallbackToken,
  redirectToSso,
} from '../services/auth.service'
import {
  BiometricError,
  registerBiometricForUser,
  revokeBiometric,
} from '../services/biometric.service'
import { normalizeError } from '../services/error'
import {
  clearSsoToken,
  clearStoredCredentialId,
  decodeJwt,
  getSsoToken,
  getStoredCredentialId,
  setSsoToken,
  setStoredCredentialId,
} from '../services/session'

let bootstrapPromise = null

function describeError(error, fallback = 'Terjadi kesalahan. Silakan coba lagi.') {
  if (error instanceof BiometricError) {
    return {
      message: error.message || fallback,
      code: error.code || 'BIOMETRIC_ERROR',
      status: error.status || 0,
    }
  }

  if (error?.response) {
    const normalized = normalizeError(error)
    return {
      message: normalized.message || fallback,
      code: normalized.code,
      status: normalized.status,
    }
  }

  return {
    message: error?.message || fallback,
    code: error?.code || 'ERROR',
    status: error?.status || 0,
  }
}

function isSessionUnauthorized(error) {
  const info = describeError(error)
  return info.status === 401 && info.code !== 'BIOMETRIC_FAILED'
}

export const useAuthStore = defineStore('auth', {
  state: () => ({
    token: getSsoToken(),
    user: null,
    loadingUser: false,
    userError: null,
    showWelcome: false,
    loginMethod: 'sso',
    phase: 'idle',
    credentialId: getStoredCredentialId(),
    error: null,
    initialized: false,
  }),

  getters: {
    isAuthenticated: (state) =>
      state.phase === 'authenticated' &&
      Boolean(state.token) &&
      Boolean(state.user),
    hasToken: (state) => Boolean(state.token),
    isBusy: (state) => state.phase === 'loading' || state.loadingUser,
    tokenPayload: (state) => (state.token ? decodeJwt(state.token) : null),
    displayName: (state) =>
      state.user?.nama ||
      state.user?.name ||
      state.user?.nama_lengkap ||
      'Pengguna e-TPP',
    nip: (state) => state.user?.nip || decodeJwt(state.token)?.nip || '',
    isPegawai: (state) => {
      const peran = state.user?.role || state.user?.peran || 'pegawai'
      return String(peran).toLowerCase() !== 'admin'
    },
  },

  actions: {
    bootstrap() {
      if (!bootstrapPromise) {
        bootstrapPromise = this.initialize()
          .catch(() => {
            this.phase = 'error'
            this.error = 'Gagal menyiapkan sesi. Silakan coba lagi.'
          })
          .finally(() => {
            this.initialized = true
          })
      }

      return bootstrapPromise
    },

    async initialize() {
      this.error = null
      const callbackToken = readSsoCallbackToken()

      if (callbackToken) {
        this.token = callbackToken
        setSsoToken(callbackToken)
        this.loginMethod = 'sso'
        this.showWelcome = true
      } else {
        this.token = getSsoToken()
      }

      if (!this.token) {
        this.phase = 'unauthenticated'
        return
      }

      await this.resume()
    },

    async resume() {
      if (!this.token) {
        this.phase = 'unauthenticated'
        return false
      }

      this.error = null
      this.phase = 'loading'

      try {
        await this.fetchUser()
        this.phase = 'authenticated'
        return true
      } catch (error) {
        if (isSessionUnauthorized(error)) {
          this.clearSession()
          this.error =
            'Sesi Anda telah berakhir. Silakan masuk kembali melalui SSO.'
          this.phase = 'unauthenticated'
          return false
        }

        this.error = describeError(error, 'Gagal memuat data pengguna.').message
        this.phase = 'error'
        return false
      }
    },

    async registerBiometric() {
      this.loadingUser = true
      this.userError = null

      try {
        const user = this.user || (await fetchUserInfo())
        this.user = user
        const result = await registerBiometricForUser(user)
        const credentialId = result?.credentialId

        if (!credentialId) {
          throw new BiometricError(
            'Credential biometrik perangkat tidak valid.',
            'REGISTER_FAILED',
          )
        }

        this.credentialId = credentialId
        setStoredCredentialId(credentialId)
        return result
      } finally {
        this.loadingUser = false
      }
    },

    async removeBiometric() {
      await revokeBiometric()
      this.credentialId = null
      clearStoredCredentialId()
    },

    async fetchUser() {
      if (!this.token) {
        return null
      }

      this.loadingUser = true
      this.userError = null

      try {
        const user = await fetchUserInfo()
        this.user = user
        return user
      } catch (error) {
        const info = describeError(error, 'Gagal memuat data pengguna.')
        this.userError = info.message
        throw error
      } finally {
        this.loadingUser = false
      }
    },

    loginWithSso() {
      this.loginMethod = 'sso'
      this.error = null
      redirectToSso()
    },

    dismissWelcome() {
      this.showWelcome = false
    },

    clearSession() {
      this.token = null
      this.user = null
      this.loadingUser = false
      this.userError = null
      this.showWelcome = false
      this.loginMethod = 'sso'
      this.phase = 'unauthenticated'
      this.error = null
      clearSsoToken()
    },

    async logout() {
      this.error = null

      try {
        if (this.token || getSsoToken()) {
          await lockSession()
        }
      } catch {
        // Cookie tetap dihapus meskipun penguncian sesi gagal.
      } finally {
        this.clearSession()
      }
    },
  },
})
