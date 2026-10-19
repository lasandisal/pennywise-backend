import type { Request, Response, NextFunction } from 'express'
import {
  createTransaction,
  listTransactions,
  getTransactionById,
  updateTransaction,
  deleteTransaction,
} from '../services/transaction.service.js'

import {
  createTransactionSchema,
  updateTransactionSchema,
  transactionQuerySchema,
} from '../validators/transaction.validator.js'

function sendValidationError(res: Response, message: string) {
  return res.status(400).json({
    success: false,
    message,
  })
}

export async function createTransactionController(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const result = createTransactionSchema.safeParse(req.body)

    if (!result.success) {
      return sendValidationError(
        res,
        result.error.issues.map((issue) => issue.message).join(', '),
      )
    }

    const transaction = await createTransaction(result.data)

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

    const resultData = await listTransactions(result.data)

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
    const id = req.params.id

    if (!id) {
      return sendValidationError(res, 'Transaction ID is required')
    }

    const rawId = req.params.id
    if (typeof rawId !== 'string') {
      return sendValidationError(res, 'Transaction ID is required')
    }
    
    const transaction = await getTransactionById(rawId)

    if (!transaction) {
      return res.status(404).json({
        success: false,
        message: 'Transaction not found',
      })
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
    const id = req.params.id

    if (!id) {
      return sendValidationError(res, 'Transaction ID is required')
    }

    const result = updateTransactionSchema.safeParse(req.body)

    if (!result.success) {
      return sendValidationError(
        res,
        result.error.issues.map((issue) => issue.message).join(', '),
      )
    }

    const transaction = await updateTransaction(id, result.data)

    if (!transaction) {
      return res.status(404).json({
        success: false,
        message: 'Transaction not found',
      })
    }

    return res.status(200).json({
      success: true,
      data: transaction,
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
    const id = req.params.id

    if (!id) {
      return sendValidationError(res, 'Transaction ID is required')
    }

    const transaction = await deleteTransaction(id)

    if (!transaction) {
      return res.status(404).json({
        success: false,
        message: 'Transaction not found',
      })
    }

    return res.status(204).send()
  } catch (error) {
    next(error)
  }
}