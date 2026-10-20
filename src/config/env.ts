// Environment configuration, validated at runtime.
//
// TypeScript casts only satisfy the compiler; they prove nothing about what actually
// arrived in `.env`. Every value used to sign or verify a token is therefore checked
// for real here, and a bad configuration fails loudly instead of silently signing
// tokens with an unexpected lifetime.

const MIN_SECRET_LENGTH = 32

/**
 * The single browser origin allowed to call this API.
 *
 * Read here so CORS and the origin guard cannot drift apart — they must agree on
 * exactly one value, or every legitimate request gets rejected while a permissive
 * CORS header says otherwise. CLIENT_URL is accepted as a fallback because it is
 * what older .env files already carry.
 */
export function getAllowedOrigin(): string {
  return (
    process.env.CORS_ORIGIN?.trim() ||
    process.env.CLIENT_URL?.trim() ||
    'http://localhost:5173'
  )
}

/** jsonwebtoken accepts "900s", "15m", "2h". Accept the same shapes, plus bare seconds. */
const DURATION_PATTERN = /^(\d+)(s|m|h|d|w|y)?$/i

const UNIT_SECONDS: Record<string, number> = {
  s: 1,
  m: 60,
  h: 3600,
  d: 86400,
  w: 604800,
  y: 31557600,
}

/**
 * The signing secret. Throws if it is missing or too short to be meaningful.
 *
 * Throwing (rather than returning a default) matters: a weak default secret would let
 * anyone forge tokens, and a silent fallback is exactly how that reaches production.
 */
export function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET?.trim()

  if (!secret || secret.length < MIN_SECRET_LENGTH) {
    throw new Error(
      `JWT_SECRET must be configured with at least ${MIN_SECRET_LENGTH} characters`,
    )
  }

  return secret
}

/**
 * Access-token lifetime in SECONDS, so the value handed to jsonwebtoken is a plain
 * number we have already parsed rather than an unvalidated string.
 */
export function getJwtExpiresIn(): number {
  const raw = process.env.JWT_EXPIRES_IN?.trim() || '15m'
  const match = DURATION_PATTERN.exec(raw)

  if (!match) {
    throw new Error(
      `JWT_EXPIRES_IN must look like "15m", "2h" or "900s" — received "${raw}"`,
    )
  }

  const amount = Number(match[1] ?? '')
  const unit = (match[2] ?? 's').toLowerCase()

  return amount * (UNIT_SECONDS[unit] ?? 1)
}

/* ── refresh sessions and cookies ────────────────────────────────────────────── */

const DEFAULT_REFRESH_TTL_DAYS = 7

/** Refresh lifetime in DAYS. */
export function getRefreshTokenTtlDays(): number {
  const raw = process.env.REFRESH_TOKEN_TTL_DAYS?.trim()
  const days = raw === undefined || raw === '' ? DEFAULT_REFRESH_TTL_DAYS : Number(raw)

  if (!Number.isFinite(days) || days <= 0) {
    throw new Error(
      `REFRESH_TOKEN_TTL_DAYS must be a positive number of days — received "${raw}"`,
    )
  }

  return days
}

/**
 * Which browser origins may hold the refresh cookie.
 *
 * This is the one setting that genuinely depends on the deployment:
 *
 * - localhost:5173 -> localhost:5000 is CROSS-ORIGIN but SAME-SITE (ports are not
 *   part of a site), so `lax` works during development.
 * - A Vercel frontend talking to a Render backend is genuinely CROSS-SITE, so the
 *   cookie needs `none` — and every browser then also requires `Secure` and HTTPS.
 *
 * Left unset, production defaults to `none` so a deployed app actually keeps working,
 * and development defaults to `lax`. Set COOKIE_SAME_SITE explicitly to override.
 */
export function getCookieSameSite(): 'lax' | 'strict' | 'none' {
  const configured = process.env.COOKIE_SAME_SITE?.trim().toLowerCase()

  if (configured === 'lax' || configured === 'strict' || configured === 'none') {
    return configured
  }

  if (configured !== undefined && configured !== '') {
    throw new Error(
      `COOKIE_SAME_SITE must be one of lax, strict, none — received "${configured}"`,
    )
  }

  return process.env.NODE_ENV === 'production' ? 'none' : 'lax'
}

/**
 * Secure flag for the refresh cookie.
 *
 * Browsers reject `SameSite=None` without `Secure`, so the two must be decided
 * together: `none` always implies HTTPS, and production always implies HTTPS.
 */
export function getCookieSecure(): boolean {
  const configured = process.env.COOKIE_SECURE?.trim().toLowerCase()

  if (configured === 'true') return true
  if (configured === 'false') return false

  if (getCookieSameSite() === 'none') return true

  return process.env.NODE_ENV === 'production'
}

export interface EmailConfig {
  host: string
  port: number
  secure: boolean
  user: string
  password: string
  from: string
}

export function getEmailConfig(): EmailConfig {
  const host = process.env.SMTP_HOST?.trim()
  const user = process.env.SMTP_USER?.trim()
  const password = process.env.SMTP_PASSWORD
  const from = process.env.SMTP_FROM?.trim() || user
  const port = Number(process.env.SMTP_PORT || 587)
  const secure = process.env.SMTP_SECURE === 'true' || port === 465

  if (!host || !user || !password || !from || !Number.isInteger(port) || port <= 0) {
    throw new Error(
      'SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD, and SMTP_FROM must be configured',
    )
  }

  return { host, port, secure, user, password, from }
}