import express, { Router } from 'express'

import {
  parseReceiptController,
  receiptStatusController,
} from '../controllers/receipt.controller.js'
import { requireAuth } from '../middleware/auth.middleware.js'
import { MAX_IMAGE_BYTES } from '../validators/receipt.validator.js'

const router = Router()

/**
 * The global body parser allows only 10kb, which a base64 photo blows past
 * immediately. Raising the limit HERE rather than app-wide keeps every other endpoint
 * as tight as it was — a receipt is the only thing that legitimately needs megabytes.
 *
 * The cap is a little above the decoded limit so the data URL's own overhead still
 * fits, and the decoded size is checked again in the validator.
 */
const receiptJson = express.json({
  limit: `${Math.ceil((MAX_IMAGE_BYTES * 4) / 3 / (1024 * 1024))}mb`,
})

router.get('/status', receiptStatusController)

router.post('/parse', requireAuth, receiptJson, parseReceiptController)

export default router