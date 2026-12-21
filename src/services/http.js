import axios from 'axios'
import { clearToken, getToken } from './token'

const http = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || 'https://sso-bkpsdm.gorontalokab.go.id',
  headers: {
    Accept: 'application/json',
  },
})

http.interceptors.request.use((config) => {
  const token = getToken()

  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }

  return config
})

http.interceptors.response.use(
  (response) => response,
  (error) => {
    const url = error.config?.url || ''
    const isCredentialAttempt = /\/auth\/(biometric|pin)\//.test(url)
    const isBiometricRequest = /(^|\/)biometric(\/|$)/.test(url)
    const code =
      error.response?.data?.error?.code || error.response?.data?.code
    const sessionExpired =
      error.response?.status === 401 &&
      (!code || code === 'UNAUTHORIZED' || code === 'TOKEN_EXPIRED')

    if (sessionExpired && !isCredentialAttempt && !isBiometricRequest) {
      clearToken()

      if (window.location.pathname !== '/masuk') {
        window.location.assign('/masuk')
      }
    }

    return Promise.reject(error)
  },
)

export default http
