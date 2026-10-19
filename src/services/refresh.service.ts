import type { Response } from 'express'
import mongoose from 'mongoose'

import { getCookieSameSite, getCookieSecure, getRefreshTokenTtlDays } from '../config/env.js'
import { RefreshSession } from '../models/refresh-session.model.js'
import { generateRefreshToken, hashRefreshToken } from '../utils/crypto.js'

export const REFRESH_COOKIE = 'pennywise.refresh'

/**
 * Scoped to the auth routes on purpose: the cookie is never attached to ordinary API
 * calls, so it cannot leak into request logs, and only the two endpoints that act on
 * it are ever exposed to its presence.
 */
const COOKIE_PATH = '/api/auth'

function httpError(statusCode: number, message: string): Error {
  return Object.assign(new Error(message), { statusCode })
}

export interface IssuedRefreshToken {
  /** Shown ONCE, to the caller. Never stored, never logged. */
  token: string
  expiresAt: Date
  /** Whose session this is, so callers need not re-derive it from the token. */
  userId: string
}

async function issueSession(userId: string): Promise<IssuedRefreshToken> {
  const token = generateRefreshToken()
  const ttlDays = getRefreshTokenTtlDays()
  const expiresAt = new Date(Date.now() + ttlDays * 24 * 60 * 60 * 1000)

  await RefreshSession.create({
    userId: new mongoose.Types.ObjectId(userId),
    tokenHash: hashRefreshToken(token),
    expiresAt,
  })

  return { token, expiresAt, userId }
}

/**
 * Starts a new session for a user who has just authenticated.
 *
 * Login and register both call this, so a user always ends up holding a refresh token
 * and never has to log in again when their 15-minute access token expires.
 */
export async function startSession(userId: string): Promise<IssuedRefreshToken> {
  return issueSession(userId)
}

/**
 * How long after a rotation a replayed token is treated as a benign race rather than
 * theft. A stolen token replayed later than this still triggers full revocation.
 */
const REUSE_GRACE_MS = 10_000

/**
 * Exchanges a refresh token for a new one AND revokes the one presented.
 *
 * Reuse detection is the important part. Because a rotated token is marked revoked,
 * an attacker who stole a token and is racing the legitimate client will find their
 * token already dead — and a replay well after rotation is treated as evidence of
 * theft, which revokes every session that user has.
 */
export async function rotateSession(token: string): Promise<IssuedRefreshToken> {
  const tokenHash = hashRefreshToken(token)
  const session = await RefreshSession.findOne({ tokenHash }).exec()

  if (!session) {
    throw httpError(401, 'Invalid refresh token')
  }

  if (session.revokedAt) {
    // Rotation allows exactly ONE use per token, but two legitimate refreshes can
    // arrive carrying the same cookie: a second browser tab, or React StrictMode's
    // double-mount in development. The loser must not be mistaken for a thief, or the
    // app signs the user out of every device because of its own concurrency.
    const sinceRotation = Date.now() - session.revokedAt.getTime()

    if (sinceRotation > REUSE_GRACE_MS) {
      // Rotated a while ago and presented again: treat it as a leaked token and cut
      // every session this user has, across all devices.
      await revokeAllForUser(String(session.userId))
      throw httpError(401, 'Refresh token reuse detected; all sessions revoked')
    }

    // Almost certainly a benign race inside the grace window.
    throw httpError(401, 'Refresh token already rotated')
  }

  if (session.expiresAt.getTime() <= Date.now()) {
    throw httpError(401, 'Invalid refresh token')
  }

  const replacement = await issueSession(String(session.userId))

  session.revokedAt = new Date()
  session.replacedByHash = hashRefreshToken(replacement.token)
  await session.save()

  return replacement
}

/** Revokes one session — this is what logging out does. */
export async function revokeSession(token: string): Promise<void> {
  await RefreshSession.updateOne(
    { tokenHash: hashRefreshToken(token), revokedAt: { $exists: false } },
    { $set: { revokedAt: new Date() } },
  ).exec()
}

/** Revokes every live session for a user, across all devices. */
export async function revokeAllForUser(userId: string): Promise<void> {
  await RefreshSession.updateMany(
    { userId: new mongoose.Types.ObjectId(userId), revokedAt: { $exists: false } },
    { $set: { revokedAt: new Date() } },
  ).exec()
}

const baseCookieOptions = () => ({
  httpOnly: true,
  // Unreachable from JavaScript, so an XSS bug cannot steal the refresh token.
  secure: getCookieSecure(),
  sameSite: getCookieSameSite(),
  path: COOKIE_PATH,
})

export function setRefreshCookie(res: Response, token: string, expiresAt: Date): void {
  res.cookie(REFRESH_COOKIE, token, {
    ...baseCookieOptions(),
    expires: expiresAt,
  })
}

export function clearRefreshCookie(res: Response): void {
  // The path and flags must match the cookie being cleared, or the browser keeps it.
  res.clearCookie(REFRESH_COOKIE, baseCookieOptions())
}