import { Router } from 'express'

import {
  createInvestmentController,
  listInvestmentsController,
  getInvestmentController,
  updateInvestmentController,
  deleteInvestmentController,
  withdrawInvestmentController,
} from '../controllers/investment.controller.js'
import { requireAuth } from '../middleware/auth.middleware.js'

const router = Router()

router.use(requireAuth)

router.route('/').post(createInvestmentController).get(listInvestmentsController)

router
  .route('/:id')
  .get(getInvestmentController)
  .patch(updateInvestmentController)
  .delete(deleteInvestmentController)

router.post('/:id/withdraw', withdrawInvestmentController)

export default router
