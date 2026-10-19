import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'

import type { HydratedDocument } from 'mongoose'

import { getJwtExpiresIn, getJwtSecret } from '../config/env.js'
import { User, type IUser, type UserRole } from '../models/user.model.js'
import { PASSWORD_MAX_BYTES } from '../validators/auth.validator.js'

interface RegisterData {
  name: string
  email: string
  password: string
}

interface LoginData {
  email: string
  password: string
}

const BCRYPT_ROUNDS = 12

/**
 * Compared against when no account matches, so that a request for an unknown address
 * costs about the same as one for a known address. Without it, the response time alone
 * would reveal which emails have accounts.
 */
const DUMMY_HASH = '$2b$12$C6UzMDM.H6dfI/f/IKcEe.3Ky5HhFZrOOJ1H1nZ0JQZHm4jJBCqDa'

/** An error that already knows which HTTP status it should become. */
function httpError(statusCode: number, message: string): Error {
  return Object.assign(new Error(message), { statusCode })
}

function normaliseEmail(email: string): string {
  return email.trim().toLowerCase()
}

function isDuplicateKey(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    (error as { code?: number }).code === 11000
  )
}

/** The shape returned to the client — never includes passwordHash. */
function toPublicUser(user: HydratedDocument<IUser>) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role as UserRole,
  }
}

/** Mints a short-lived access token. Exported so the refresh controller can reuse it. */
export function createAccessToken(userId: string): string {
  // expiresIn is a validated number of seconds, not an unvalidated string from .env.
  return jwt.sign({}, getJwtSecret(), {
    subject: userId,
    expiresIn: getJwtExpiresIn(),
    algorithm: 'HS256',
  })
}

export async function registerUser(data: RegisterData) {
  const email = normaliseEmail(data.email)

  if (Buffer.byteLength(data.password, 'utf8') > PASSWORD_MAX_BYTES) {
    throw httpError(400, `Password must not exceed ${PASSWORD_MAX_BYTES} bytes`)
  }

  // Cheap pre-check purely so the common case gets a clear message.
  if (await User.exists({ email })) {
    throw httpError(409, 'An account with this email already exists')
  }

  const passwordHash = await bcrypt.hash(data.password, BCRYPT_ROUNDS)

  let user: HydratedDocument<IUser>

  try {
    user = await User.create({ name: data.name, email, passwordHash })
  } catch (error) {
    // The pre-check above cannot be trusted: two simultaneous registrations can both
    // find the address free and both proceed. The unique index is the only real
    // guarantee, so the database has the final say and we translate its complaint.
    if (isDuplicateKey(error)) {
      throw httpError(409, 'An account with this email already exists')
    }

    throw error
  }

  return {
    user: toPublicUser(user),
    token: createAccessToken(user.id),
  }
}

export async function loginUser(data: LoginData) {
  const email = normaliseEmail(data.email)
  const user = await User.findOne({ email }).select('+passwordHash').exec()

  // One message for every credential failure, so the endpoint cannot be used to
  // discover which email addresses have accounts.
  const invalid = () => httpError(401, 'Invalid email or password')

  if (!user) {
    await bcrypt.compare(data.password, DUMMY_HASH)
    throw invalid()
  }

  // A disabled account is authenticated but not permitted — 403, not 401, and a
  // distinct message, because the user knows their password is right.
  if (user.status === 'disabled') {
    throw httpError(403, 'This account has been disabled')
  }

  if (Buffer.byteLength(data.password, 'utf8') > PASSWORD_MAX_BYTES) {
    throw invalid()
  }

  if (!(await bcrypt.compare(data.password, user.passwordHash))) {
    throw invalid()
  }

  return {
    user: toPublicUser(user),
    token: createAccessToken(user.id),
  }
}