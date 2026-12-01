import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { createHash, randomInt } from 'node:crypto'

import type { HydratedDocument } from 'mongoose'

import { getJwtExpiresIn, getJwtSecret } from '../config/env.js'
import { User, type IUser, type UserRole } from '../models/user.model.js'
import { PASSWORD_MAX_BYTES } from '../validators/auth.validator.js'
import { AuthOtp, type AuthOtpPurpose } from '../models/auth-otp.model.js'
import { sendOtpEmail } from './email.service.js'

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

function hashOtp(code: string): string {
  return createHash('sha256').update(code).digest('hex')
}

async function issueOtp(userId: string, email: string, purpose: AuthOtpPurpose) {
  const code = String(randomInt(100000, 1000000))
  await AuthOtp.deleteMany({ userId, purpose, consumedAt: null })
  await AuthOtp.create({
    userId,
    purpose,
    codeHash: hashOtp(code),
    expiresAt: new Date(Date.now() + 10 * 60 * 1000),
  })
  await sendOtpEmail(email, purpose, code)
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

  await issueOtp(user.id, user.email, 'email_verification')

  return {
    user: toPublicUser(user),
    verificationRequired: true,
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

  // Existing accounts created before email verification was introduced remain
  // usable; only explicitly unverified new accounts must complete OTP verification.
  if (user.emailVerified === false) {
    await issueOtp(user.id, user.email, 'email_verification')
    throw httpError(403, 'Please verify your email before signing in')
  }

  return {
    user: toPublicUser(user),
    token: createAccessToken(user.id),
  }
}

export async function verifyEmail(email: string, code: string) {
  const user = await User.findOne({ email: normaliseEmail(email) }).exec()
  if (!user) throw httpError(400, 'Invalid or expired verification code')
  const otp = await AuthOtp.findOne({
    userId: user._id,
    purpose: 'email_verification',
    consumedAt: null,
    expiresAt: { $gt: new Date() },
  }).exec()
  if (!otp || otp.attempts >= 5 || hashOtp(code) !== otp.codeHash) {
    if (otp) await AuthOtp.updateOne({ _id: otp._id }, { $inc: { attempts: 1 } })
    throw httpError(400, 'Invalid or expired verification code')
  }
  await Promise.all([
    User.updateOne({ _id: user._id }, { $set: { emailVerified: true } }),
    AuthOtp.updateOne({ _id: otp._id }, { $set: { consumedAt: new Date() } }),
  ])
}

export async function resendEmailVerification(email: string) {
  const user = await User.findOne({ email: normaliseEmail(email) }).exec()
  if (user && user.status === 'active' && user.emailVerified === false) {
    await issueOtp(user.id, user.email, 'email_verification')
  }
}

export async function requestPasswordReset(email: string) {
  const user = await User.findOne({ email: normaliseEmail(email) }).exec()
  if (user && user.status === 'active') {
    await issueOtp(user.id, user.email, 'password_reset')
  }
}

export async function resetPassword(email: string, code: string, password: string) {
  const user = await User.findOne({ email: normaliseEmail(email) }).select('+passwordHash').exec()
  const otp = user
    ? await AuthOtp.findOne({
        userId: user._id,
        purpose: 'password_reset',
        consumedAt: null,
        expiresAt: { $gt: new Date() },
      }).exec()
    : null
  if (!user || !otp || otp.attempts >= 5 || hashOtp(code) !== otp.codeHash) {
    if (otp) await AuthOtp.updateOne({ _id: otp._id }, { $inc: { attempts: 1 } })
    throw httpError(400, 'Invalid or expired reset code')
  }
  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS)
  await Promise.all([
    User.updateOne({ _id: user._id }, { $set: { passwordHash } }),
    AuthOtp.updateOne({ _id: otp._id }, { $set: { consumedAt: new Date() } }),
  ])
}