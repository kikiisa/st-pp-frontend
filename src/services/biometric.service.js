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

function bufferToBase64Url(buffer) {
  let binary = ''
  new Uint8Array(buffer).forEach((byte) => {
    binary += String.fromCharCode(byte)
  })
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function base64UrlToBuffer(value) {
  const base64 = String(value || '').replace(/-/g, '+').replace(/_/g, '/')
  const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=')
  const binary = atob(padded)
  return Uint8Array.from(binary, (char) => char.charCodeAt(0))
}

function clientDeviceInfo() {
  return {
    platform: String(
      navigator.userAgentData?.platform || navigator.platform || 'web',
    ).slice(0, 100),
    userAgent: String(navigator.userAgent || '').slice(0, 255),
  }
}

function webauthnError(error, fallbackCode, fallbackMessage) {
  if (error instanceof BiometricError) return error

  if (error?.name === 'NotAllowedError' || error?.name === 'AbortError') {
    return new BiometricError(
      'Verifikasi biometrik dibatalkan atau tidak diizinkan perangkat.',
      'CANCELLED',
    )
  }

  if (error?.name === 'InvalidStateError') {
    return new BiometricError(
      'Credential perangkat sudah terdaftar di browser ini.',
      'REGISTER_FAILED',
    )
  }

  return new BiometricError(
    error?.message || fallbackMessage,
    fallbackCode,
  )
}

export function isPlatformAuthenticatorSupported() {
  return Boolean(
    window.isSecureContext &&
      window.PublicKeyCredential &&
      navigator.credentials?.create &&
      navigator.credentials?.get,
  )
}

export async function createDeviceCredential({ user }) {
  if (!isPlatformAuthenticatorSupported()) {
    throw new BiometricError(
      'Fingerprint atau biometrik perangkat memerlukan browser modern melalui HTTPS atau localhost.',
      'UNSUPPORTED',
    )
  }

  if (!user?.id) {
    throw new BiometricError(
      'Data pengguna tidak lengkap untuk mendaftarkan perangkat.',
      'INVALID_USER',
    )
  }

  try {
    const credential = await navigator.credentials.create({
      publicKey: {
        challenge: crypto.getRandomValues(new Uint8Array(32)),
        rp: { name: 'e-TPP', id: window.location.hostname },
        user: {
          id: new TextEncoder().encode(String(user.id)),
          name: user.nip || user.id,
          displayName: user.nama || user.nip || 'Pengguna e-TPP',
        },
        pubKeyCredParams: [
          { type: 'public-key', alg: -7 },
          { type: 'public-key', alg: -257 },
        ],
        authenticatorSelection: {
          authenticatorAttachment: 'platform',
          userVerification: 'required',
          residentKey: 'preferred',
        },
        timeout: 60000,
        attestation: 'none',
      },
    })

    if (!credential) {
      throw new BiometricError(
        'Biometrik perangkat tidak tersedia pada perangkat ini.',
        'REGISTER_FAILED',
      )
    }

    if (typeof credential.response?.getPublicKey !== 'function') {
      throw new BiometricError(
        'Perangkat tidak dapat menyediakan kunci publik WebAuthn.',
        'UNSUPPORTED',
      )
    }

    const publicKeyBytes = credential.response.getPublicKey()

    if (!publicKeyBytes?.byteLength) {
      throw new BiometricError(
        'Kunci publik perangkat tidak dapat dibuat.',
        'REGISTER_FAILED',
      )
    }

    return {
      metode: 'perangkat',
      credentialId: bufferToBase64Url(credential.rawId),
      publicKey: bufferToBase64Url(publicKeyBytes),
      perangkat: clientDeviceInfo(),
    }
  } catch (error) {
    throw webauthnError(
      error,
      'REGISTER_FAILED',
      'Biometrik perangkat gagal didaftarkan.',
    )
  }
}

export async function getDeviceCredentialAssertion(
  challengeOptions,
  fallbackCredentialId,
) {
  if (!isPlatformAuthenticatorSupported()) {
    throw new BiometricError(
      'Verifikasi biometrik perangkat memerlukan browser modern melalui HTTPS atau localhost.',
      'UNSUPPORTED',
    )
  }

  if (!challengeOptions?.challenge) {
    throw new BiometricError(
      'Challenge biometrik tidak valid.',
      'INVALID_CHALLENGE',
    )
  }

  const allowCredentials = (
    challengeOptions.allowCredentials?.length
      ? challengeOptions.allowCredentials
      : [{ type: 'public-key', id: fallbackCredentialId }]
  )
    .filter((item) => item?.id)
    .map((item) => ({
      type: item.type || 'public-key',
      id: base64UrlToBuffer(item.id),
    }))

  const publicKey = {
    challenge: base64UrlToBuffer(challengeOptions.challenge),
    timeout: challengeOptions.timeout || 120000,
    userVerification: challengeOptions.userVerification || 'required',
    allowCredentials,
  }

  if (challengeOptions.rpId) {
    publicKey.rpId = challengeOptions.rpId
  }

  try {
    const assertion = await navigator.credentials.get({ publicKey })

    if (!assertion?.response) {
      throw new BiometricError(
        'Verifikasi biometrik perangkat gagal diproses.',
        'VERIFY_FAILED',
      )
    }

    return {
      credentialId: bufferToBase64Url(assertion.rawId),
      clientDataJSON: bufferToBase64Url(assertion.response.clientDataJSON),
      authenticatorData: bufferToBase64Url(
        assertion.response.authenticatorData,
      ),
      signature: bufferToBase64Url(assertion.response.signature),
    }
  } catch (error) {
    throw webauthnError(
      error,
      'VERIFY_FAILED',
      'Verifikasi biometrik perangkat gagal diproses.',
    )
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

export async function checkBiometricDevice(credentialId) {
  try {
    const { data } = await http.post('/auth/biometric/device/check', {
      credentialId,
    })
    return data?.data ?? data
  } catch (error) {
    throw toBiometricError(error, 'DEVICE_CHECK_FAILED')
  }
}

export async function registerDeviceBiometric({
  credentialId,
  publicKey,
  perangkat,
}) {
  try {
    const { data } = await http.post('/auth/biometric/device/register', {
      metode: 'perangkat',
      credentialId,
      publicKey,
      ...(perangkat ? { perangkat } : {}),
    })
    return data?.data ?? data
  } catch (error) {
    throw toBiometricError(error, 'REGISTER_FAILED')
  }
}

export async function registerBiometricForUser(user) {
  const credential = await createDeviceCredential({ user })
  const registered = await registerDeviceBiometric(credential)

  return {
    credentialId: credential.credentialId,
    kredensial: registered,
  }
}

export async function requestBiometricChallenge(credentialId) {
  try {
    const { data } = await http.post('/auth/biometric/challenge', {
      credentialId,
    })
    return data?.data ?? data
  } catch (error) {
    throw toBiometricError(error, 'CHALLENGE_FAILED')
  }
}

export async function verifyBiometricDevice(payload) {
  try {
    const { data } = await http.post('/auth/biometric/verify', payload)
    const result = data?.data ?? data

    if (result?.terverifikasi === false) {
      throw new BiometricError(
        'Verifikasi biometrik perangkat gagal.',
        'BIOMETRIC_FAILED',
        401,
      )
    }

    return result
  } catch (error) {
    throw toBiometricError(error, 'VERIFY_FAILED')
  }
}

export async function verifyBiometricForCredential(credentialId) {
  const options = await requestBiometricChallenge(credentialId)
  const assertion = await getDeviceCredentialAssertion(options, credentialId)
  return verifyBiometricDevice(assertion)
}
