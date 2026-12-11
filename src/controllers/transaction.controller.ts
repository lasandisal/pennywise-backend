import type { Request, Response, NextFunction } from 'express'
import {
  createTransaction,
  hasMatchingTransaction,
  listTransactions,
  getTransactionById,
  updateTransaction,
  deleteTransaction,
  restoreTransaction,
} from '../services/transaction.service.js'

import {
  createTransactionSchema,
  updateTransactionSchema,
  transactionQuerySchema,
} from '../validators/transaction.validator.js'

function sendError(res: Response, status: number, message: string) {
  return res.status(status).json({
    success: false,
    message,
  })
}

function sendValidationError(res: Response, message: string) {
  return sendError(res, 400, message)
}

// requireAuth already verified the token, but checking here is belt-and-braces: it
// narrows req.userId for TypeScript and guarantees the service is never called without
// an owner, so no query can ever run unscoped.
function sendMissingUser(res: Response): null {
  sendError(res, 401, 'Authentication required')
  return null
}

// Express types a route param as string | string[], so narrow it before it reaches the service.
function getTransactionId(req: Request, res: Response): string | null {
  const { id } = req.params

  if (typeof id !== 'string' || id.length === 0) {
    sendValidationError(res, 'Transaction ID is required')
    return null
  }

  return id
}

export async function createTransactionController(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    if (!req.userId) {
      return sendMissingUser(res)
    }

    const result = createTransactionSchema.safeParse(req.body)

    if (!result.success) {
      return sendValidationError(
        res,
        result.error.issues.map((issue) => issue.message).join(', '),
      )
    }

    const { duplicateCheck, ...transactionData } = result.data
    if (
      !transactionData.clientId &&
      duplicateCheck &&
      !duplicateCheck.allowDuplicate &&
      await hasMatchingTransaction({
        ...transactionData,
        userId: req.userId,
        dayStart: duplicateCheck.dayStart,
        dayEnd: duplicateCheck.dayEnd,
      })
    ) {
      return res.status(409).json({
        success: false,
        code: 'POSSIBLE_DUPLICATE',
        message:
          'A similar entry is already in your ledger for this day. Check it before adding another.',
      })
    }

    // userId comes from the verified token only -- never from result.data.
    const transaction = await createTransaction({ ...transactionData, userId: req.userId })

    return res.status(201).json({
      success: true,
      data: transaction,
    })
  } catch (error) {
    next(error)
  }
}

export async function listTransactionsController(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    if (!req.userId) {
      return sendMissingUser(res)
    }

    const result = transactionQuerySchema.safeParse(req.query)

    if (!result.success) {
      return sendValidationError(
        res,
        result.error.issues.map((issue) => issue.message).join(', '),
      )
    }

    const { from, to } = result.data

    if (from && to && new Date(from) > new Date(to)) {
      return sendValidationError(
        res,
        'The from date must be before or equal to the to date',
      )
    }

    const resultData = await listTransactions({
      ...result.data,
      userId: req.userId,
    })

    return res.status(200).json({
      success: true,
      ...resultData,
    })
  } catch (error) {
    next(error)
  }
}

export async function getTransactionController(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    if (!req.userId) {
      return sendMissingUser(res)
    }

    const id = getTransactionId(req, res)

    if (!id) {
      return
    }

    const transaction = await getTransactionById(id, req.userId)

    if (!transaction) {
      return sendError(res, 404, 'Transaction not found')
    }

    return res.status(200).json({
      success: true,
      data: transaction,
    })
  } catch (error) {
    next(error)
  }
}

export async function updateTransactionController(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    if (!req.userId) {
      return sendMissingUser(res)
    }

    const id = getTransactionId(req, res)

    if (!id) {
      return
    }

    const result = updateTransactionSchema.safeParse(req.body)

    if (!result.success) {
      return sendValidationError(
        res,
        result.error.issues.map((issue) => issue.message).join(', '),
      )
    }

    const outcome = await updateTransaction(id, req.userId, result.data)

    if (outcome.conflict) {
      return res.status(409).json({
        success: false,
        code: 'TRANSACTION_CONFLICT',
        message:
          'This entry changed elsewhere. Your edit was not applied; review the latest version before trying again.',
        data: { current: outcome.conflict },
      })
    }

    if (!outcome.transaction) {
      return sendError(res, 404, 'Transaction not found')
    }

    return res.status(200).json({
      success: true,
      data: outcome.transaction,
    })
  } catch (error) {
    next(error)
  }
}

export async function deleteTransactionController(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    if (!req.userId) {
      return sendMissingUser(res)
    }

    const id = getTransactionId(req, res)

    if (!id) {
      return
    }

    const transaction = await deleteTransaction(id, req.userId)

    if (!transaction) {
      return sendError(res, 404, 'Transaction not found')
    }

    return res.status(204).send()
  } catch (error) {
    next(error)
  }
}

export async function restoreTransactionController(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    if (!req.userId) {
      return sendMissingUser(res)
    }

    const id = getTransactionId(req, res)
    if (!id) return

    const transaction = await restoreTransaction(id, req.userId)
    if (!transaction) {
      return sendError(res, 404, 'Archived transaction not found')
    }

    return res.status(200).json({
      success: true,
      data: transaction,
    })
  } catch (error) {
    next(error)
  }
}