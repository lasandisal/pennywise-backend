import { Router } from 'express'

import {
  parseVoiceController,
  voiceStatusController,
} from '../controllers/voice.controller.js'
import { requireAuth } from '../middleware/auth.middleware.js'

const router = Router()

router.get('/status', voiceStatusController)

router.post('/parse', requireAuth, parseVoiceController)

export default router
