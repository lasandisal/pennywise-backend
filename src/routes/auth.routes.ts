import { Router } from 'express'

import {
  registerController,
  loginController,
  refreshController,
  logoutController,
  logoutAllController,
  currentUserController,
  verifyEmailController,
  resendVerificationController,
  forgotPasswordController,
  resetPasswordController,
} from '../controllers/auth.controller.js'
import { requireAuth } from '../middleware/auth.middleware.js'
import { requireTrustedOrigin } from '../middleware/origin.middleware.js'

const router = Router()

// The session endpoints authenticate with the refresh cookie rather than a bearer
// token, so they carry the origin guard instead. Without it, any page could make the
// browser fire a cross-site POST that rotates (and so destroys) the user's token.
router.post('/refresh', requireTrustedOrigin(), refreshController)
router.post('/logout', requireTrustedOrigin(), logoutController)

router.post('/register', registerController)
router.post('/login', loginController)
router.post('/verify-email', verifyEmailController)
router.post('/resend-verification', resendVerificationController)
router.post('/forgot-password', forgotPasswordController)
router.post('/reset-password', resetPasswordController)

// Requires a live access token AND deliberately touches the refresh cookie.
router.post('/logout-all', requireAuth, requireTrustedOrigin(), logoutAllController)
router.get('/me', requireAuth, currentUserController)

export default router