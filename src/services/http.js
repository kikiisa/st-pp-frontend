import axios from 'axios'
import { clearSsoToken, getSsoToken } from './session'

const http = axios.create({
  baseURL:
    import.meta.env.VITE_API_BASE_URL || 'https://stpp-stg.artva.my.id/v1',
  headers: {
    Accept: 'application/json',
  },
})

http.interceptors.request.use((config) => {
  const token = getSsoToken()

  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }

  return config
})

http.interceptors.response.use(
  (response) => response,
  (error) => {
    const code = error.response?.data?.error?.code || error.response?.data?.code
    const sessionExpired =
      error.response?.status === 401 &&
      code !== 'BIOMETRIC_FAILED'

    if (sessionExpired) {
      clearSsoToken()

      if (window.location.pathname !== '/masuk') {
        window.location.assign('/masuk')
      }
    }

    return Promise.reject(error)
  },
)

export default http
