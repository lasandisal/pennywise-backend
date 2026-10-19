import type { RequestHandler } from 'express'

import { getAllowedOrigin } from '../config/env.js'

/**
 * Rejects cross-site state-changing requests to the session endpoints.
 *
 * The refresh cookie is the only ambient authority the API accepts, so a hostile page
 * could otherwise make the browser fire a cross-site POST to /refresh or /logout. The
 * response would be unreadable cross-origin — but rotation still burns the user's
 * token, which logs them out. Checking Origin closes that off.
 *
 * A MISSING Origin is allowed: browsers always attach it to cross-origin POSTs, while
 * server-to-server clients and curl send none at all, and rejecting those would break
 * every non-browser API consumer.
 */
export function requireTrustedOrigin(): RequestHandler {
  return (req, res, next) => {
    const origin = req.header('origin')

    if (!origin) {
      return next()
    }

    if (origin === getAllowedOrigin()) {
      return next()
    }

    return res.status(403).json({
      success: false,
      message: 'Request origin is not allowed',
    })
  }
}