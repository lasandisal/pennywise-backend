import type { RequestHandler } from 'express'

import { isLlmConfigured, isLlmMocked } from '../config/llm.js'
import { parseVoiceTranscript } from '../services/voice.service.js'
import { parseVoiceSchema } from '../validators/voice.validator.js'

const LLM_STATUSES = new Set([400, 422, 429, 500, 502, 503, 504])

export const voiceStatusController: RequestHandler = (_req, res) => {
  res.status(200).json({
    success: true,
    data: {
      configured: isLlmConfigured(),
      mocked: isLlmMocked(),
    },
  })
}

/**
 * Turns a spoken sentence into a draft entry.
 *
 * This does NOT save anything — the result only ever pre-fills the form.
 */
export const parseVoiceController: RequestHandler = async (req, res, next) => {
  const parsed = parseVoiceSchema.safeParse(req.body)

  if (!parsed.success) {
    res.status(400).json({
      success: false,
      message: parsed.error.issues.map((issue) => issue.message).join(', '),
    })
    return
  }

  try {
    const draft = await parseVoiceTranscript(
      parsed.data.transcript,
      parsed.data.asOf,
      parsed.data.locale,
    )

    res.status(200).json({
      success: true,
      data: draft,
    })
  } catch (error) {
    const known = error as { statusCode?: number; message?: string }

    if (known.statusCode && LLM_STATUSES.has(known.statusCode)) {
      res.status(known.statusCode).json({
        success: false,
        message: known.message,
      })
      return
    }

    next(error)
  }
}
