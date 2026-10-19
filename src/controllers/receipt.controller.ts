import type { RequestHandler } from 'express'

import { isLlmConfigured, isLlmMocked } from '../config/llm.js'
import { parseReceiptImage, type ReceiptDraft } from '../services/receipt.service.js'
import { parseReceiptSchema } from '../validators/receipt.validator.js'

/**
 * Reports whether the receipt reader is usable.
 *
 * `configured: false` is a real state the UI must handle visibly, so the upload card
 * explains itself rather than disappearing.
 */
export const receiptStatusController: RequestHandler = (_req, res) => {
  res.status(200).json({
    success: true,
    data: {
      configured: isLlmConfigured(),
      mocked: isLlmMocked(),
    },
  })
}

/**
 * Reads a receipt or handwritten note and returns a draft entry.
 *
 * This does NOT save anything. A model can misread a total, and a finance app must not
 * commit a wrong figure without a human confirming it, so the result only ever
 * pre-fills the form.
 */
export const parseReceiptController: RequestHandler = async (req, res, next) => {
  const parsed = parseReceiptSchema.safeParse(req.body)

  if (!parsed.success) {
    res.status(400).json({
      success: false,
      message: parsed.error.issues.map((issue) => issue.message).join(', '),
    })
    return
  }

  try {
    const draft: ReceiptDraft = await parseReceiptImage(
      parsed.data.image,
      parsed.data.hint,
    )

    res.status(200).json({
      success: true,
      data: draft,
    })
  } catch (error) {
    const known = error as { statusCode?: number; message?: string }

    if (
      known.statusCode === 400 ||
      known.statusCode === 422 ||
      known.statusCode === 429 ||
      known.statusCode === 500 ||
      known.statusCode === 502 ||
      known.statusCode === 503 ||
      known.statusCode === 504
    ) {
      res.status(known.statusCode).json({
        success: false,
        message: known.message,
      })
      return
    }

    next(error)
  }
}