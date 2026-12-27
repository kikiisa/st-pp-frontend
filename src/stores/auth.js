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
  getBiometricStatus,
  registerBiometricForUser,
  verifyBiometricForCredential,
} from '../services/biometric.service'
import { normalizeError } from '../services/error'
import {
  clearSsoToken,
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
    biometricAction: null,
    credentialId: getStoredCredentialId(),
    error: null,
    needsLock: false,
    initialized: false,
  }),

  getters: {
    isAuthenticated: (state) =>
      state.phase === 'authenticated' &&
      Boolean(state.token) &&
      Boolean(state.user),
    hasToken: (state) => Boolean(state.token),
    isBusy: (state) =>
      ['checking', 'registering', 'verifying'].includes(state.phase),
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
      const fromCallback = Boolean(callbackToken)

      if (fromCallback) {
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

      this.needsLock = !fromCallback
      await this.resume()
    },

    async resume() {
      this.error = null
      this.phase = 'checking'

      if (this.needsLock) {
        try {
          await lockSession()
          this.needsLock = false
        } catch (error) {
          this.handleFailure(
            error,
            'Sesi tidak dapat dibuka. Silakan coba lagi.',
          )
          return false
        }
      }

      return this.prepareBiometric()
    },

    async prepareBiometric() {
      this.phase = 'checking'
      this.error = null

      try {
        const localCredentialId =
          this.credentialId || getStoredCredentialId()

        if (localCredentialId) {
          this.credentialId = localCredentialId
          const check = await checkBiometricDevice(localCredentialId)
          const shouldRegister =
            check?.perluDaftar === true ||
            check?.perangkatSesuai === false ||
            check?.terdaftar === false

          this.biometricAction = shouldRegister ? 'register' : 'verify'
          this.phase = 'awaiting-biometric'
          return true
        }

        const status = await getBiometricStatus()

        if (!status?.terdaftar) {
          this.biometricAction = 'register'
          this.phase = 'awaiting-biometric'
          return true
        }

        const serverCredentialId = status?.kredensial?.credentialId

        if (serverCredentialId) {
          this.credentialId = serverCredentialId
          setStoredCredentialId(serverCredentialId)
          this.biometricAction = 'verify'
          this.phase = 'awaiting-biometric'
          return true
        }

        this.biometricAction = 'register'
        this.phase = 'awaiting-biometric'
        return true
      } catch (error) {
        this.handleFailure(
          error,
          'Gagal memeriksa status biometrik perangkat.',
        )
        return false
      }
    },

    async continueBiometric() {
      if (
        this.phase !== 'awaiting-biometric' ||
        !this.biometricAction
      ) {
        return this.isAuthenticated
      }

      this.error = null
      this.phase =
        this.biometricAction === 'register' ? 'registering' : 'verifying'

      try {
        if (this.biometricAction === 'register') {
          await this.registerBiometric()
        } else {
          await this.verifyBiometric()
        }

        this.phase = 'authenticated'
        this.error = null
        return true
      } catch (error) {
        if (error?.code === 'CREDENTIAL_NOT_FOUND') {
          this.biometricAction = 'register'
          this.phase = 'awaiting-biometric'
          this.error = error.message
          return false
        }

        if (isSessionUnauthorized(error)) {
          this.clearSession()
          this.error =
            'Sesi Anda telah berakhir. Silakan masuk kembali melalui SSO.'
          this.phase = 'unauthenticated'
          return false
        }

        this.error = describeError(
          error,
          this.biometricAction === 'register'
            ? 'Gagal mendaftarkan biometrik perangkat.'
            : 'Verifikasi biometrik gagal. Silakan coba lagi.',
        ).message
        this.phase = 'awaiting-biometric'
        return false
      }
    },

    async registerBiometric() {
      this.loadingUser = true
      this.userError = null

      try {
        const user = this.user || (await fetchUserInfo())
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
        this.user = user
        return result
      } finally {
        this.loadingUser = false
      }
    },

    async verifyBiometric() {
      const credentialId = this.credentialId || getStoredCredentialId()

      if (!credentialId) {
        throw new BiometricError(
          'Credential perangkat tidak ditemukan. Daftarkan perangkat kembali.',
          'CREDENTIAL_NOT_FOUND',
        )
      }

      await verifyBiometricForCredential(credentialId)
      await this.fetchUser()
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

    handleFailure(error, fallback) {
      if (isSessionUnauthorized(error)) {
        this.clearSession()
        this.error =
          'Sesi Anda telah berakhir. Silakan masuk kembali melalui SSO.'
        this.phase = 'unauthenticated'
        return
      }

      this.error = describeError(error, fallback).message
      this.phase = 'error'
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
      this.biometricAction = null
      this.error = null
      this.needsLock = false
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
