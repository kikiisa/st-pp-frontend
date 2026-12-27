import { defineStore } from 'pinia'
import {
  fetchUserInfo,
  lockSession,
  readSsoCallbackToken,
  redirectToSso,
} from '../services/auth.service'
import {
  BiometricError,
  checkBiometricDevice,
  registerBiometricForUser,
  revokeBiometric,
  verifyBiometricForCredential,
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

function isCredentialInvalid(error) {
  const info = describeError(error)
  return (
    info.status === 403 ||
    info.status === 404 ||
    [
      'BIOMETRIC_NOT_FOUND',
      'BIOMETRIC_DEVICE_MISMATCH',
      'BIOMETRIC_VERIFY_REQUIRED',
      'CREDENTIAL_NOT_FOUND',
    ].includes(info.code)
  )
}

export const useAuthStore = defineStore('auth', {
  state: () => ({
    token: getSsoToken(),
    user: null,
    loadingUser: false,
    userError: null,
    showWelcome: false,
    showInstallSuggestion: false,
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
    isLocked: (state) => state.phase === 'locked',
    canLoginWithBiometric: (state) =>
      state.phase === 'locked' &&
      Boolean(state.credentialId) &&
      Boolean(state.token),
    isBusy: (state) =>
      ['loading', 'verifying'].includes(state.phase) || state.loadingUser,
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
        this.showInstallSuggestion = true
        await this.resume()
        return
      }

      this.token = getSsoToken()

      if (!this.token) {
        this.phase = 'unauthenticated'
        return
      }

      await this.prepareExistingSession()
    },

    async prepareExistingSession() {
      const credentialId = this.credentialId || getStoredCredentialId()

      if (credentialId) {
        this.credentialId = credentialId

        try {
          const check = await checkBiometricDevice(credentialId)
          const valid =
            check?.terdaftar === true &&
            check?.perangkatSesuai === true &&
            check?.perluDaftar !== true

          if (valid) {
            await lockSession()
            this.phase = 'locked'
            this.error = null
            return
          }

          this.credentialId = null
          clearStoredCredentialId()
        } catch (error) {
          if (isSessionUnauthorized(error)) {
            this.clearSession()
            this.error =
              'Sesi Anda telah berakhir. Silakan masuk kembali melalui SSO.'
            return
          }

          if (isCredentialInvalid(error)) {
            this.credentialId = null
            clearStoredCredentialId()
          }
        }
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
          return false
        }

        this.error = describeError(error, 'Gagal memuat data pengguna.').message
        this.phase = 'error'
        return false
      }
    },

    async loginWithBiometric() {
      const credentialId = this.credentialId || getStoredCredentialId()

      if (!credentialId || !this.token) {
        this.error =
          'Biometrik perangkat belum terdaftar atau sesi SSO tidak tersedia.'
        return false
      }

      this.error = null
      this.phase = 'verifying'

      try {
        await verifyBiometricForCredential(credentialId)
        await this.fetchUser()
        this.phase = 'authenticated'
        return true
      } catch (error) {
        if (isSessionUnauthorized(error)) {
          this.clearSession()
          this.error =
            'Sesi Anda telah berakhir. Silakan masuk kembali melalui SSO.'
          return false
        }

        if (error?.code === 'CREDENTIAL_NOT_FOUND') {
          this.credentialId = null
          clearStoredCredentialId()
          this.phase = 'unauthenticated'
          this.error =
            'Biometrik perangkat tidak valid. Silakan masuk melalui SSO.'
          return false
        }

        this.error = describeError(
          error,
          'Verifikasi biometrik gagal. Silakan coba lagi.',
        ).message
        this.phase = 'locked'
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

    dismissInstallSuggestion() {
      this.showInstallSuggestion = false
    },

    clearSession() {
      this.token = null
      this.user = null
      this.loadingUser = false
      this.userError = null
      this.showWelcome = false
      this.showInstallSuggestion = false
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
