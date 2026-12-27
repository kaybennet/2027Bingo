import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'

const derive = promisify<string, Buffer, number, Buffer>(scrypt)

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16)
  return `${salt.toString('hex')}:${(await derive(password, salt, 64)).toString('hex')}`
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [salt = '', hash = ''] = stored.split(':')
  const actual = await derive(password, Buffer.from(salt, 'hex'), 64)
  return timingSafeEqual(actual, Buffer.from(hash, 'hex'))
}

/** Compared against when a name is unknown, so timing does not reveal who has an account. */
export const DUMMY_HASH = `${'0'.repeat(32)}:${'0'.repeat(128)}`

export const newToken = () => randomBytes(32).toString('base64url')
/** Only the hash is stored, so a leaked database contains no usable sessions. */
export const hashToken = (token: string) => createHash('sha256').update(token).digest('hex')
