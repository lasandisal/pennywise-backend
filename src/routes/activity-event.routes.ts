import { Router } from 'express'
import { listActivityEventsController } from '../controllers/activity-event.controller.js'
import { requireAuth } from '../middleware/auth.middleware.js'

const router = Router()
router.use(requireAuth)
router.get('/', listActivityEventsController)

export default router
