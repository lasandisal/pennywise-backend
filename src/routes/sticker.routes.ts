import { Router } from 'express'

import { listStickersController } from '../controllers/sticker.controller.js'
import { requireAuth } from '../middleware/auth.middleware.js'

const router = Router()

router.use(requireAuth)

router.get('/', listStickersController)

export default router
