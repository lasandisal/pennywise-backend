import { createHash, randomBytes } from 'node:crypto'

/**
 * Refresh tokens are opaque high-entropy strings, not JWTs.
 *
 * Nothing about a session needs to be readable by the client, so the server keeps
 * everything it needs (who, when, revoked or not) in MongoDB and the token itself
 * carries no claims an attacker could inspect.
 */
const REFRESH_TOKEN_BYTES = 48

/**
 * Only the HASH of a refresh token is ever stored.
 *
 * If the database leaks, the hashes cannot be replayed against the API — the same
 * reason passwords are stored as bcrypt digests rather than plaintext.
 */
export function generateRefreshToken(): string {
  return randomBytes(REFRESH_TOKEN_BYTES).toString('base64url')
}

export function hashRefreshToken(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}