import { Router } from 'express'

import {
  createTransactionController,
  listTransactionsController,
  getTransactionController,
  updateTransactionController,
  deleteTransactionController,
  restoreTransactionController,
} from '../controllers/transaction.controller.js'
import { requireAuth } from '../middleware/auth.middleware.js'


const router = Router()

// The whole ledger is private. requireAuth verifies the bearer token and sets req.userId,
// so the owner always comes from the verified JWT -- never from a body or query value.
router.use(requireAuth)

router
  .route('/')
  .post(createTransactionController)
  .get(listTransactionsController)

router.post('/:id/restore', restoreTransactionController)

router
  .route('/:id')
  .get(getTransactionController)
  .patch(updateTransactionController)
  .delete(deleteTransactionController)

export default router