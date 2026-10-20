import mongoose from 'mongoose'
import type { ErrorRequestHandler } from 'express'

/** Human wording for the client errors body-parser and friends raise. */
const CLIENT_ERRORS: Record<string, string> = {
  'entity.too.large': 'That upload is too large',
  'entity.parse.failed': 'The request body was not valid JSON',
  'encoding.unsupported': 'Unsupported content encoding',
  'request.aborted': 'The request was cancelled',
}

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

  const mongoError = error as { code?: number; name?: string }

  if (mongoError.code === 11000) {
    res.status(409).json({
      success: false,
      message: 'A record with this value already exists',
    })
    return
  }

  // MongoDB Atlas drops idle TLS connections; the driver surfaces this as a
  // MongoServerSelectionError or MongoNetworkError. Return 503 so the client
  // knows the DB was temporarily unreachable rather than the server crashing.
  if (
    mongoError.name === 'MongoServerSelectionError' ||
    mongoError.name === 'MongoNetworkError'
  ) {
    res.status(503).json({
      success: false,
      message: 'Database temporarily unavailable. Please try again.',
    })
    return
  }

  // An error that already knows its status is one of ours, or one raised by the body
  // parser before any handler ran. Both deserve to be reported accurately rather than
  // flattened into a 500: an oversized upload is the caller's problem, not a fault.
  const flagged = error as {
    status?: number
    statusCode?: number
    type?: string
    message?: string
  }

  const status = flagged.status ?? flagged.statusCode

  if (typeof status === 'number' && status >= 400 && status < 500) {
    res.status(status).json({
      success: false,
      message: CLIENT_ERRORS[flagged.type ?? ''] ?? flagged.message ?? 'Bad request',
    })
    return
  }

  res.status(500).json({
    success: false,
    message: 'An unexpected server error occurred',
  })
}