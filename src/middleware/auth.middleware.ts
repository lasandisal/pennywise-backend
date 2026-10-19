import type { RequestHandler, Response } from 'express'
import mongoose from 'mongoose'
import jwt, { type JwtPayload } from 'jsonwebtoken'

// Express does not know about the authenticated user yet, so teach it about req.userId.
// Declared once here; every request that passes requireAuth has it set.
declare global {
  namespace Express {
    interface Request {
      userId?: string
    }
  }
}

function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET

  if (!secret || secret.length < 32) {
    throw new Error('JWT_SECRET must be configured with a strong secret')
  }

  return secret
}

function sendUnauthorized(res: Response, message: string) {
  return res.status(401).json({
    success: false,
    message,
  })
}

/**
 * Verifies 'Authorization: Bearer <token>' and attaches the caller's id to req.userId.
 *
 * The id always comes from the verified token, never from the request body or query --
 * that is what makes per-user ownership checks trustworthy.
 */
export const requireAuth: RequestHandler = (req, res, next) => {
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

  try {
    const payload = jwt.verify(token, secret, {
      algorithms: ['HS256'],
    }) as JwtPayload

    if (!payload.sub || !mongoose.isValidObjectId(payload.sub)) {
      return sendUnauthorized(res, 'Invalid or expired token')
    }

    req.userId = payload.sub

    return next()
  } catch {
    return sendUnauthorized(res, 'Invalid or expired token')
  }
}