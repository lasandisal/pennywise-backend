import { Router } from 'express'

import { requireAuth } from '../middleware/auth.middleware.js'
import { requireRole } from '../middleware/authorize.middleware.js'
import { User } from '../models/user.model.js'

const router = Router()

// Both layers, in order: requireAuth answers "who is this?", requireRole answers
// "may they do this?". The order matters — requireRole reads the role that
// requireAuth attached to the request.
router.use(requireAuth, requireRole('admin'))

/**
 * A deliberately small admin-only endpoint.
 *
 * It exists so the authorization layer is exercised on a real route rather than
 * sitting unused. Nothing in Pennywise needs an admin screen yet, so it returns a
 * count rather than any user data.
 */
router.get('/overview', async (_req, res, next) => {
  try {
    const userCount = await User.countDocuments({})

    res.status(200).json({
      success: true,
      data: { userCount },
    })
  } catch (error) {
    next(error)
  }
})

export default router