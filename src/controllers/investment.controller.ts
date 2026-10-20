import type { Request, Response, NextFunction } from 'express'

import {
  createInvestment,
  listInvestments,
  getInvestmentById,
  updateInvestment,
  deleteInvestment,
  withdrawInvestment,
} from '../services/investment.service.js'
import {
  createInvestmentSchema,
  updateInvestmentSchema,
  withdrawInvestmentSchema,
} from '../validators/investment.validator.js'

function sendError(res: Response, status: number, message: string) {
  return res.status(status).json({
    success: false,
    message,
  })
}

function sendMissingUser(res: Response): null {
  sendError(res, 401, 'Authentication required')
  return null
}

function getId(req: Request, res: Response): string | null {
  const { id } = req.params

  if (typeof id !== 'string' || id.length === 0) {
    sendError(res, 400, 'Investment ID is required')
    return null
  }

  return id
}

export async function createInvestmentController(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    if (!req.userId) return sendMissingUser(res)

    const result = createInvestmentSchema.safeParse(req.body)

    if (!result.success) {
      return sendError(
        res,
        400,
        result.error.issues.map((issue) => issue.message).join(', '),
      )
    }

    const investment = await createInvestment({
      ...result.data,
      userId: req.userId,
    })

    return res.status(201).json({
      success: true,
      data: investment,
    })
  } catch (error) {
    next(error)
  }
}

export async function listInvestmentsController(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    if (!req.userId) return sendMissingUser(res)

    const items = await listInvestments(req.userId)

    return res.status(200).json({
      success: true,
      items,
    })
  } catch (error) {
    next(error)
  }
}

export async function getInvestmentController(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    if (!req.userId) return sendMissingUser(res)

    const id = getId(req, res)
    if (!id) return

    const investment = await getInvestmentById(id, req.userId)

    if (!investment) {
      return sendError(res, 404, 'Investment not found')
    }

    return res.status(200).json({
      success: true,
      data: investment,
    })
  } catch (error) {
    next(error)
  }
}

export async function updateInvestmentController(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    if (!req.userId) return sendMissingUser(res)

    const id = getId(req, res)
    if (!id) return

    const result = updateInvestmentSchema.safeParse(req.body)

    if (!result.success) {
      return sendError(
        res,
        400,
        result.error.issues.map((issue) => issue.message).join(', '),
      )
    }

    const investment = await updateInvestment(id, req.userId, result.data)

    if (!investment) {
      return sendError(res, 404, 'Investment not found')
    }

    return res.status(200).json({
      success: true,
      data: investment,
    })
  } catch (error) {
    next(error)
  }
}

export async function deleteInvestmentController(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    if (!req.userId) return sendMissingUser(res)

    const id = getId(req, res)
    if (!id) return

    const investment = await deleteInvestment(id, req.userId)

    if (!investment) {
      return sendError(res, 404, 'Investment not found')
    }

    return res.status(204).send()
  } catch (error) {
    next(error)
  }
}

export async function withdrawInvestmentController(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    if (!req.userId) return sendMissingUser(res)

    const id = getId(req, res)
    if (!id) return

    const result = withdrawInvestmentSchema.safeParse(req.body)

    if (!result.success) {
      return sendError(
        res,
        400,
        result.error.issues.map((issue) => issue.message).join(', '),
      )
    }

    const withdrawal = await withdrawInvestment(id, req.userId, result.data)

    if (!withdrawal) {
      return sendError(
        res,
        400,
        'The holding was not found or does not have enough available money',
      )
    }

    return res.status(200).json({
      success: true,
      data: withdrawal,
    })
  } catch (error) {
    next(error)
  }
}
