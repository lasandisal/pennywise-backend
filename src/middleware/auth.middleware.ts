import type { RequestHandler, Response } from 'express'
import mongoose from 'mongoose'
import jwt, { type JwtPayload } from 'jsonwebtoken'

import { getJwtSecret } from '../config/env.js'
import { User, type UserRole } from '../models/user.model.js'

// Express does not know about the authenticated user yet, so teach it about the
// attributes requireAuth guarantees. Declared once here.
declare global {
  namespace Express {
    interface Request {
      userId?: string
      userRole?: UserRole
    }
  }
}

function sendUnauthorized(res: Response, message: string) {
  return res.status(401).json({
    success: false,
    message,
  })
}

/**
 * Verifies 'Authorization: Bearer <token>', confirms the account is still usable, and
 * attaches the caller's id and role to the request.
 *
 * The id always comes from the verified token, never from the request body or query --
 * that is what makes the per-user ownership checks in the transaction service
 * trustworthy.
 *
 * This costs one indexed lookup per authenticated request. That is deliberate: a
 * signature can still verify long after an account is deleted or disabled, and for a
 * finance app it is not enough to know who *was* holding the token.
 */
export const requireAuth: RequestHandler = async (req, res, next) => {
  const header = req.header('authorization')

  if (!header || !header.startsWith('Bearer ')) {
    return sendUnauthorized(res, 'Authentication required')
  }

  const token = header.slice('Bearer '.length).trim()

  // Read the secret outside the try: a misconfigured JWT_SECRET is a server fault,
  // not a bad token, and must not be reported to the caller as 401.
  let secret: string

  try {
    secret = getJwtSecret()
  } catch (error) {
    return next(error)
  }

  let payload: JwtPayload

  try {
    payload = jwt.verify(token, secret, {
      algorithms: ['HS256'],
    }) as JwtPayload
  } catch (error) {
    if (error instanceof jwt.TokenExpiredError) {
      return sendUnauthorized(res, 'Access token expired')
    }

    return sendUnauthorized(res, 'Invalid or expired token')
  }

  if (!payload.sub || !mongoose.isValidObjectId(payload.sub)) {
    return sendUnauthorized(res, 'Invalid or expired token')
  }

  try {
    // Only the two fields the request needs; passwordHash is `select: false` anyway.
    const user = await User.findById(payload.sub)
      .select('role status')
      .lean()
      .exec()

    // The token is cryptographically fine but points at an account that no longer
    // exists, so it must not be honoured.
    if (!user) {
      return sendUnauthorized(res, 'Invalid or expired token')
    }

    if (user.status === 'disabled') {
      return res.status(403).json({
        success: false,
        message: 'This account has been disabled',
      })
    }

    req.userId = payload.sub
    req.userRole = user.role

    return next()
  } catch (error) {
    return next(error)
  }
}