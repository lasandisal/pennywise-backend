import type { Request, Response, NextFunction } from 'express'
import { z } from 'zod'

import { listStickers } from '../services/sticker.service.js'

const querySchema = z.object({
  timeZone: z.string().trim().min(1).max(64).optional(),
})

export async function listStickersController(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    if (!req.userId) {
      res.status(401).json({ success: false, message: 'Authentication required' })
      return
    }

    const parsed = querySchema.safeParse(req.query)

    if (!parsed.success) {
      res.status(400).json({
        success: false,
        message: parsed.error.issues.map((issue) => issue.message).join(', '),
      })
      return
    }

    const timeZone = parsed.data.timeZone ?? 'UTC'

    try {
      Intl.DateTimeFormat('en-CA', { timeZone }).format(new Date())
    } catch {
      res.status(400).json({
        success: false,
        message: 'That time zone is not recognised.',
      })
      return
    }

    const items = await listStickers(req.userId, timeZone)

    res.status(200).json({
      success: true,
      items,
    })
  } catch (error) {
    next(error)
  }
}
