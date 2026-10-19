
import type { RequestHandler } from 'express'
import {
  registerSchema,
  loginSchema,
} from '../validators/auth.validator.js'
import {
  registerUser,
  loginUser,
} from '../services/auth.service.js'
import { User } from '../models/user.model.js'

export const registerController: RequestHandler = async (
  req,
  res,
  next,
) => {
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

    res.status(201).json({
      success: true,
      data: result,
    })
  } catch (error) {
    const mongoError = error as { code?: number }

    if (mongoError.code === 11000) {
      res.status(409).json({
        success: false,
        message: 'An account with this email already exists',
      })
      return
    }

    const knownError = error as { statusCode?: number; message?: string }

    if (knownError.statusCode === 400 || knownError.statusCode === 409) {
      res.status(knownError.statusCode).json({
        success: false,
        message: knownError.message,
      })
      return
    }

    next(error)
  }
}

export const loginController: RequestHandler = async (
  req,
  res,
  next,
) => {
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

    res.status(200).json({
      success: true,
      data: result,
    })
  } catch (error) {
    if (
      error instanceof Error &&
      error.message === 'Invalid email or password'
    ) {
      res.status(401).json({
        success: false,
        message: 'Invalid email or password',
      })
      return
    }

    next(error)
  }
}

export const currentUserController: RequestHandler = async (
  req,
  res,
  next,
) => {
  try {
    if (!req.userId) {
      res.status(401).json({
        success: false,
        message: 'Authentication required',
      })
      return
    }

    const user = await User.findById(req.userId)
      .select('name email createdAt')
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
