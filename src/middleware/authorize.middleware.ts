import type { RequestHandler } from 'express'

import type { UserRole } from '../models/user.model.js'

/**
 * Authorization, kept deliberately separate from authentication.
 *
 * requireAuth answers "who is this?"; requireRole answers "may they do this?". Mixing
 * the two is how role checks end up applied inconsistently across routes.
 *
 * Must always be mounted AFTER requireAuth, which is what populates userRole.
 */
export function requireRole(...allowed: UserRole[]): RequestHandler {
  return (req, res, next) => {
    if (!req.userId || !req.userRole) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required',
      })
    }

    if (!allowed.includes(req.userRole)) {
      return res.status(403).json({
        success: false,
        message: 'You do not have permission to do that',
      })
    }

    return next()
  }
}