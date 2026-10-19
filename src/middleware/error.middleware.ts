import mongoose from 'mongoose'
import type { ErrorRequestHandler } from 'express'

export const errorHandler: ErrorRequestHandler = (
  error,
  _req,
  res,
  _next,
) => {
  console.error('API error:', error)

  if (
    error instanceof mongoose.Error.ValidationError ||
    error instanceof mongoose.Error.CastError
  ) {
    res.status(400).json({
      success: false,
      message: 'Invalid transaction data',
    })
    return
  }

  const mongoError = error as { code?: number }

  if (mongoError.code === 11000) {
    res.status(409).json({
      success: false,
      message: 'A record with this value already exists',
    })
    return
  }

  res.status(500).json({
    success: false,
    message: 'An unexpected server error occurred',
  })
}