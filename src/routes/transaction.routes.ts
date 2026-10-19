import { Router } from 'express'

import {
  createTransactionController,
  listTransactionsController,
  getTransactionController,
  updateTransactionController,
  deleteTransactionController,
} from '../controllers/transaction.controller.js'

const router = Router()

router
  .route('/')
  .post(createTransactionController)
  .get(listTransactionsController)

router
  .route('/:id')
  .get(getTransactionController)
  .patch(updateTransactionController)
  .delete(deleteTransactionController)

export default router