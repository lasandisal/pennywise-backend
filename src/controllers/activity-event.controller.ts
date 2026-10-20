import type { Request, Response, NextFunction } from 'express'
import { listActivityEvents } from '../services/activity-event.service.js'
import { activityEventQuerySchema } from '../validators/activity-event.validator.js'

export async function listActivityEventsController(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    if (!req.userId) {
      return res.status(401).json({ success: false, message: 'Authentication required' })
    }

    const parsed = activityEventQuerySchema.safeParse(req.query)
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: parsed.error.issues.map((issue) => issue.message).join(', '),
      })
    }

    const result = await listActivityEvents(
      req.userId,
      parsed.data.page,
      parsed.data.limit,
    )

    return res.status(200).json({ success: true, ...result })
  } catch (error) {
    next(error)
  }
}
