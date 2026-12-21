import http from './http'

export class BiometricError extends Error {
  constructor(message, code = 'BIOMETRIC_ERROR', status = 0) {
    super(message)
    this.name = 'BiometricError'
    this.code = code
    this.status = status
  }
}

function toBiometricError(error, fallbackCode = 'BIOMETRIC_ERROR') {
  if (error instanceof BiometricError) return error

  const raw = error?.response?.data?.error ?? error?.response?.data ?? {}
  return new BiometricError(
    raw.message || 'Layanan biometrik perangkat gagal diproses.',
    raw.code || fallbackCode,
    error?.response?.status || 0,
  )
}

function base64Url(buffer) {
  let binary = ''
  new Uint8Array(buffer).forEach((byte) => {
    binary += String.fromCharCode(byte)
  })
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function readingClientDevice() {
  return {
    platform: navigator.userAgentData?.platform || navigator.platform || 'web',
    userAgent: navigator.userAgent || '',
  }
}

export function isPlatformAuthenticatorSupported() {
  return Boolean(window.isSecureContext && window.PublicKeyCredential && navigator.credentials?.create)
}

export async function registerDeviceBiometric({ userId, userName, displayName, timpa = false }) {
  if (!isPlatformAuthenticatorSupported()) {
    throw new BiometricError(
      'Fingerprint atau biometrik perangkat memerlukan browser modern melalui HTTPS atau localhost.',
      'UNSUPPORTED',
    )
  }

  let credential
  try {
    credential = await navigator.credentials.create({
      publicKey: {
        challenge: crypto.getRandomValues(new Uint8Array(32)),
        rp: { name: 'e-TPP', id: window.location.hostname },
        user: {
          id: new TextEncoder().encode(String(userId)),
          name: userName,
          displayName,
        },
        pubKeyCredParams: [
          { type: 'public-key', alg: -7 },
          { type: 'public-key', alg: -257 },
        ],
        authenticatorSelection: {
          authenticatorAttachment: 'platform',
          userVerification: 'required',
        },
        timeout: 60000,
        attestation: 'none',
      },
    })
  } catch (error) {
    if (error?.name === 'NotAllowedError') {
      throw new BiometricError('Pendaftaran dibatalkan atau tidak diizinkan perangkat.', 'CANCELLED')
    }
    throw new BiometricError('Biometrik perangkat gagal didaftarkan.', 'REGISTER_FAILED')
  }

  try {
    const { data } = await http.post('/auth/biometric/device/register', {
      metode: 'perangkat',
      credentialId: base64Url(credential.rawId),
      publicKey: credential.response?.getPublicKey
        ? base64Url(credential.response.getPublicKey())
        : null,
      perangkat: readingClientDevice(),
      timpa,
    })
    return data?.data ?? data
  } catch (error) {
    throw toBiometricError(error, 'REGISTER_FAILED')
  }
}

export async function getBiometricStatus() {
  try {
    const { data } = await http.get('/biometric/status')
    return data?.data ?? data
  } catch (error) {
    throw toBiometricError(error, 'STATUS_FAILED')
  }
}

export async function revokeBiometric() {
  try {
    await http.delete('/biometric/status')
  } catch (error) {
    throw toBiometricError(error, 'REVOKE_FAILED')
  }
}

export async function getBiometricAuditLogs({ limit = 20, sebelum } = {}) {
  try {
    const { data } = await http.get('/biometric/audit-logs', {
      params: { limit, ...(sebelum ? { sebelum } : {}) },
    })
    return { items: data?.data ?? [], meta: data?.meta ?? {} }
  } catch (error) {
    throw toBiometricError(error, 'AUDIT_FAILED')
  }
}
