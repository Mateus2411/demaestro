import { scryptSync, randomBytes, timingSafeEqual, createHash } from 'node:crypto'

const SCRYPT_KEYLEN = 64

export function hashPassword(password, salt) {
  const useSalt = salt == null ? randomBytes(16).toString('hex') : String(salt)
  const hash = scryptSync(String(password), useSalt, SCRYPT_KEYLEN).toString('hex')
  return { salt: useSalt, hash }
}

export function verifyPassword(password, salt, hash) {
  if (salt == null || hash == null) return false
  let computed
  try {
    computed = scryptSync(String(password), String(salt), SCRYPT_KEYLEN).toString('hex')
  } catch {
    return false
  }
  const a = Buffer.from(String(computed), 'hex')
  const b = Buffer.from(String(hash), 'hex')
  if (a.length !== b.length) return false
  try {
    return timingSafeEqual(a, b)
  } catch {
    return false
  }
}

export function randomToken() {
  return randomBytes(32).toString('hex')
}

export function hashToken(token) {
  return createHash('sha256').update(String(token)).digest('hex')
}