// import type { RequestHandler } from 'express'

// import {
//   registerSchema,
//   loginSchema,
//   emailSchema,
//   otpSchema,
//   resetPasswordSchema,
// } from '../validators/auth.validator.js'
// import {
//   registerUser,
//   loginUser,
//   createAccessToken,
//   verifyEmail,
//   requestPasswordReset,
//   resetPassword,
// } from '../services/auth.service.js'
// import {
//   REFRESH_COOKIE,
//   clearRefreshCookie,
//   revokeAllForUser,
//   revokeSession,
//   rotateSession,
//   setRefreshCookie,
//   startSession,
// } from '../services/refresh.service.js'
// import { User } from '../models/user.model.js'

// /**
//  * Read the refresh cookie straight off the header.
//  *
//  * Hand-parsing one cookie is a few lines and keeps a dependency out of the project;
//  * reaching for cookie-parser would mean trusting a parser with every cookie the app
//  * ever receives.
//  */
// function readRefreshCookie(header: string | undefined): string | null {
//   if (!header) return null

//   for (const part of header.split(';')) {
//     const [name, ...rest] = part.trim().split('=')

//     if (name === REFRESH_COOKIE) {
//       return decodeURIComponent(rest.join('=')) || null
//     }
//   }

//   return null
// }

// /** Turns a service error carrying a statusCode into the right response. */
// function sendServiceError(
//   res: Parameters<RequestHandler>[1],
//   error: unknown,
// ) {
//   const known = error as { statusCode?: number; message?: string }

//   if ([400, 401, 403, 503].includes(known.statusCode ?? 0)) {
//     res.status(known.statusCode ?? 500).json({
//       success: false,
//       message: known.message,
//     })
//     return true
//   }

//   return false
// }

// export const registerController: RequestHandler = async (req, res, next) => {
//   const parsed = registerSchema.safeParse(req.body)

//   if (!parsed.success) {
//     res.status(400).json({
//       success: false,
//       message: parsed.error.issues.map((issue) => issue.message).join(', '),
//     })
//     return
//   }

//   try {
//     const result = await registerUser(parsed.data)
//     if (result.verificationRequired) {
//       res.status(201).json({ success: true, data: result })
//       return
//     }

//     const session = await startSession(result.user.id)
//     setRefreshCookie(res, session.token, session.expiresAt)

//     res.status(201).json({
//       success: true,
//       data: result,
//     })
//   } catch (error) {
//     if (sendServiceError(res, error)) return
//     next(error)
//   }
// }

// export const loginController: RequestHandler = async (req, res, next) => {
//   const parsed = loginSchema.safeParse(req.body)

//   if (!parsed.success) {
//     res.status(400).json({
//       success: false,
//       message: parsed.error.issues.map((issue) => issue.message).join(', '),
//     })
//     return
//   }

//   try {
//     const result = await loginUser(parsed.data)
//     const session = await startSession(result.user.id)

//     setRefreshCookie(res, session.token, session.expiresAt)

//     res.status(200).json({
//       success: true,
//       data: result,
//     })
//   } catch (error) {
//     if (sendServiceError(res, error)) return
//     next(error)
//   }

// }

// export const verifyEmailController: RequestHandler = async (req, res, next) => {
//   const parsed = otpSchema.safeParse(req.body)
//   if (!parsed.success) {
//     res.status(400).json({ success: false, message: parsed.error.issues.map((issue) => issue.message).join(', ') })
//     return
//   }
//   try {
//     await verifyEmail(parsed.data.email, parsed.data.code)
//     res.status(200).json({ success: true, message: 'Email verified. You can now sign in.' })
//   } catch (error) {
//     if (sendServiceError(res, error)) return
//     next(error)
//   }
// }

// export const forgotPasswordController: RequestHandler = async (req, res, next) => {
//   const parsed = emailSchema.safeParse(req.body.email)
//   if (!parsed.success) {
//     res.status(400).json({ success: false, message: 'Enter a valid email address' })
//     return
//   }
//   try {
//     await requestPasswordReset(parsed.data)
//     res.status(200).json({ success: true, message: 'If that email exists, a reset code has been sent.' })
//   } catch (error) {
//     if (sendServiceError(res, error)) return
//     next(error)
//   }
// }

// export const resetPasswordController: RequestHandler = async (req, res, next) => {
//   const parsed = resetPasswordSchema.safeParse(req.body)
//   if (!parsed.success) {
//     res.status(400).json({ success: false, message: parsed.error.issues.map((issue) => issue.message).join(', ') })
//     return
//   }
//   try {
//     await resetPassword(parsed.data.email, parsed.data.code, parsed.data.password)
//     res.status(200).json({ success: true, message: 'Password reset. You can now sign in.' })
//   } catch (error) {
//     if (sendServiceError(res, error)) return
//     next(error)
//   }
// }

// /**
//  * Exchanges a refresh cookie for a fresh access token, rotating the cookie.
//  *
//  * Deliberately UNAUTHENTICATED: the cookie is the proof. The old token is revoked as
//  * part of the exchange, so it cannot be replayed — and if it is, every session for
//  * that user is cut.
//  */
// export const refreshController: RequestHandler = async (req, res, next) => {
//   const token = readRefreshCookie(req.headers.cookie)

//   if (!token) {
//     res.status(401).json({
//       success: false,
//       message: 'No refresh token supplied',
//     })
//     return
//   }

//   try {
//     const session = await rotateSession(token)

//     // The rotation already proved the session is live, but the user record is re-read
//     // rather than trusted from the token, so a disabled account cannot keep refreshing
//     // on the strength of an older signature.
//     const user = await User.findById(session.userId)
//       .select('name email role status')
//       .lean()
//       .exec()

//     if (!user || user.status === 'disabled') {
//       clearRefreshCookie(res)
//       res.status(401).json({
//         success: false,
//         message: 'Account is no longer available',
//       })
//       return
//     }

//     setRefreshCookie(res, session.token, session.expiresAt)

//     res.status(200).json({
//       success: true,
//       data: {
//         token: createAccessToken(session.userId),
//         user: {
//           id: String(user._id),
//           name: user.name,
//           email: user.email,
//           role: user.role,
//         },
//       },
//     })
//   } catch (error) {
//     if (sendServiceError(res, error)) {
//       clearRefreshCookie(res)
//       return
//     }
//     next(error)
//   }
// }

// /** Revokes the session behind the supplied cookie and clears it. */
// export const logoutController: RequestHandler = async (req, res, next) => {
//   const token = readRefreshCookie(req.headers.cookie)

//   try {
//     if (token) {
//       await revokeSession(token)
//     }

//     clearRefreshCookie(res)

//     // Always 204: logging out twice, or without a cookie, is still a successful logout.
//     res.status(204).send()
//   } catch (error) {
//     next(error)
//   }
// }

// /** Signs the user out everywhere — every device, every session. */
// export const logoutAllController: RequestHandler = async (req, res, next) => {
//   if (!req.userId) {
//     res.status(401).json({
//       success: false,
//       message: 'Authentication required',
//     })
//     return
//   }

//   try {
//     await revokeAllForUser(req.userId)
//     clearRefreshCookie(res)

//     res.status(204).send()
//   } catch (error) {
//     next(error)
//   }
// }

// export const currentUserController: RequestHandler = async (req, res, next) => {
//   try {
//     if (!req.userId) {
//       res.status(401).json({
//         success: false,
//         message: 'Authentication required',
//       })
//       return
//     }

//     const user = await User.findById(req.userId)
//       .select('name email role status createdAt')
//       .lean()
//       .exec()

//     if (!user) {
//       res.status(401).json({
//         success: false,
//         message: 'User account no longer exists',
//       })
//       return
//     }

//     res.status(200).json({
//       success: true,
//       data: user,
//     })
//   } catch (error) {
//     next(error)
//   }
// }

import type { Request, RequestHandler } from 'express'

import {
  registerSchema,
  loginSchema,
  emailSchema,
  otpSchema,
  resetPasswordSchema,
} from '../validators/auth.validator.js'
import {
  registerUser,
  loginUser,
  createAccessToken,
  verifyEmail,
  resendEmailVerification,
  requestPasswordReset,
  resetPassword,
} from '../services/auth.service.js'
import {
  REFRESH_COOKIE,
  clearRefreshCookie,
  revokeAllForUser,
  revokeSession,
  rotateSession,
  setRefreshCookie,
  startSession,
} from '../services/refresh.service.js'
import { User } from '../models/user.model.js'

/**
 * Read the refresh cookie straight off the header.
 *
 * Hand-parsing one cookie is a few lines and keeps a dependency out of the project;
 * reaching for cookie-parser would mean trusting a parser with every cookie the app
 * ever receives.
 */
function readRefreshCookie(header: string | undefined): string | null {
  if (!header) return null

  for (const part of header.split(';')) {
    const [name, ...rest] = part.trim().split('=')

    if (name === REFRESH_COOKIE) {
      return decodeURIComponent(rest.join('=')) || null
    }
  }

  return null
}

/**
 * Native apps cannot rely on HttpOnly cookies, so the Expo client opts in by sending
 * `x-client: mobile`. The browser app never sends it and keeps the cookie flow unchanged.
 */
const isMobileClient = (req: Request): boolean => req.header('x-client') === 'mobile'

/** Mobile sends the refresh token in the JSON body; the web keeps using its cookie. */
function readRefreshToken(req: Request): string | null {
  if (isMobileClient(req)) {
    const token = (req.body as { refreshToken?: unknown } | undefined)?.refreshToken

    return typeof token === 'string' && token.length > 0 ? token : null
  }

  return readRefreshCookie(req.headers.cookie)
}

/** Turns a service error carrying a statusCode into the right response. */
function sendServiceError(
  res: Parameters<RequestHandler>[1],
  error: unknown,
) {
  const known = error as { statusCode?: number; message?: string }

  if ([400, 401, 403, 503].includes(known.statusCode ?? 0)) {
    res.status(known.statusCode ?? 500).json({
      success: false,
      message: known.message,
    })
    return true
  }

  return false
}

export const registerController: RequestHandler = async (req, res, next) => {
  const parsed = registerSchema.safeParse(req.body)

  if (!parsed.success) {
    res.status(400).json({
      success: false,
      message: parsed.error.issues.map((issue) => issue.message).join(', '),
    })
    return
  }

  try {
    const result = await registerUser(parsed.data)
    if (result.verificationRequired) {
      res.status(201).json({ success: true, data: result })
      return
    }

    const session = await startSession(result.user.id)

    if (isMobileClient(req)) {
      res.status(201).json({
        success: true,
        data: { ...result, refreshToken: session.token },
      })
      return
    }

    setRefreshCookie(res, session.token, session.expiresAt)

    res.status(201).json({
      success: true,
      data: result,
    })
  } catch (error) {
    if (sendServiceError(res, error)) return
    next(error)
  }
}

export const loginController: RequestHandler = async (req, res, next) => {
  const parsed = loginSchema.safeParse(req.body)

  if (!parsed.success) {
    res.status(400).json({
      success: false,
      message: parsed.error.issues.map((issue) => issue.message).join(', '),
    })
    return
  }

  try {
    const result = await loginUser(parsed.data)
    const session = await startSession(result.user.id)

    if (isMobileClient(req)) {
      res.status(200).json({
        success: true,
        data: { ...result, refreshToken: session.token },
      })
      return
    }

    setRefreshCookie(res, session.token, session.expiresAt)

    res.status(200).json({
      success: true,
      data: result,
    })
  } catch (error) {
    if (sendServiceError(res, error)) return
    next(error)
  }

}

export const verifyEmailController: RequestHandler = async (req, res, next) => {
  const parsed = otpSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ success: false, message: parsed.error.issues.map((issue) => issue.message).join(', ') })
    return
  }
  try {
    await verifyEmail(parsed.data.email, parsed.data.code)
    res.status(200).json({ success: true, message: 'Email verified. You can now sign in.' })
  } catch (error) {
    if (sendServiceError(res, error)) return
    next(error)
  }
}

export const resendVerificationController: RequestHandler = async (req, res, next) => {
  const parsed = emailSchema.safeParse(req.body.email)
  if (!parsed.success) {
    res.status(400).json({ success: false, message: 'Enter a valid email address' })
    return
  }
  try {
    await resendEmailVerification(parsed.data)
    res.status(200).json({
      success: true,
      message: 'If that email needs verification, a new code has been sent.',
    })
  } catch (error) {
    if (sendServiceError(res, error)) return
    next(error)
  }
}

export const forgotPasswordController: RequestHandler = async (req, res, next) => {
  const parsed = emailSchema.safeParse(req.body.email)
  if (!parsed.success) {
    res.status(400).json({ success: false, message: 'Enter a valid email address' })
    return
  }
  try {
    await requestPasswordReset(parsed.data)
    res.status(200).json({ success: true, message: 'If that email exists, a reset code has been sent.' })
  } catch (error) {
    if (sendServiceError(res, error)) return
    next(error)
  }
}

export const resetPasswordController: RequestHandler = async (req, res, next) => {
  const parsed = resetPasswordSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ success: false, message: parsed.error.issues.map((issue) => issue.message).join(', ') })
    return
  }
  try {
    await resetPassword(parsed.data.email, parsed.data.code, parsed.data.password)
    res.status(200).json({ success: true, message: 'Password reset. You can now sign in.' })
  } catch (error) {
    if (sendServiceError(res, error)) return
    next(error)
  }
}

/**
 * Exchanges a refresh cookie for a fresh access token, rotating the cookie.
 *
 * Deliberately UNAUTHENTICATED: the cookie is the proof. The old token is revoked as
 * part of the exchange, so it cannot be replayed — and if it is, every session for
 * that user is cut.
 */
export const refreshController: RequestHandler = async (req, res, next) => {
  const token = readRefreshToken(req)

  if (!token) {
    res.status(401).json({
      success: false,
      message: 'No refresh token supplied',
    })
    return
  }

  try {
    const session = await rotateSession(token)

    // The rotation already proved the session is live, but the user record is re-read
    // rather than trusted from the token, so a disabled account cannot keep refreshing
    // on the strength of an older signature.
    const user = await User.findById(session.userId)
      .select('name email role status')
      .lean()
      .exec()

    if (!user || user.status === 'disabled') {
      clearRefreshCookie(res)
      res.status(401).json({
        success: false,
        message: 'Account is no longer available',
      })
      return
    }

    if (!isMobileClient(req)) {
      setRefreshCookie(res, session.token, session.expiresAt)
    }

    res.status(200).json({
      success: true,
      data: {
        token: createAccessToken(session.userId),
        user: {
          id: String(user._id),
          name: user.name,
          email: user.email,
          role: user.role,
        },
        ...(isMobileClient(req) ? { refreshToken: session.token } : {}),
      },
    })
  } catch (error) {
    if (sendServiceError(res, error)) {
      clearRefreshCookie(res)
      return
    }
    next(error)
  }
}

/** Revokes the session behind the supplied cookie and clears it. */
export const logoutController: RequestHandler = async (req, res, next) => {
  const token = readRefreshToken(req)

  try {
    if (token) {
      await revokeSession(token)
    }

    clearRefreshCookie(res)

    // Always 204: logging out twice, or without a cookie, is still a successful logout.
    res.status(204).send()
  } catch (error) {
    next(error)
  }
}

/** Signs the user out everywhere — every device, every session. */
export const logoutAllController: RequestHandler = async (req, res, next) => {
  if (!req.userId) {
    res.status(401).json({
      success: false,
      message: 'Authentication required',
    })
    return
  }

  try {
    await revokeAllForUser(req.userId)
    clearRefreshCookie(res)

    res.status(204).send()
  } catch (error) {
    next(error)
  }
}

export const currentUserController: RequestHandler = async (req, res, next) => {
  try {
    if (!req.userId) {
      res.status(401).json({
        success: false,
        message: 'Authentication required',
      })
      return
    }

    const user = await User.findById(req.userId)
      .select('name email role status createdAt')
      .lean()
      .exec()

    if (!user) {
      res.status(401).json({
        success: false,
        message: 'User account no longer exists',
      })
      return
    }

    res.status(200).json({
      success: true,
      data: user,
    })
  } catch (error) {
    next(error)
  }
}