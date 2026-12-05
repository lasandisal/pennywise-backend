import {
  getLlmConfigs,
  getLlmTimeoutMs,
  getCachedResponse,
  hashMessages,
  isCircuitOpen,
  recordCircuitFailure,
  recordCircuitSuccess,
  setCachedResponse,
} from '../config/llm.js'
import { normaliseCategory } from '../constants/categories.js'
import { modelExtractionSchema } from '../validators/receipt.validator.js'

/**
 * A draft entry ready to drop into the pin form.
 *
 * Shared by receipt vision and voice dictation so the two paths cannot drift.
 * `amountMinor` is already integer minor units, because that is what the ledger stores.
 */
export interface ReceiptDraft {
  type: 'income' | 'expense'
  amountMinor: number | null
  /** Major units, only present so the form can show what could not be read. */
  amount: string | null
  currency: string
  category: string
  merchant: string | null
  /** ISO datetime with offset, matching what POST /api/transactions expects. */
  date: string | null
  note: string | null
  /** False when the amount was missing or unreadable; the form then asks for it. */
  confident: boolean
  /**
   * True when this came from the local stub rather than a real model. The UI labels it,
   * so a demo reading can never be mistaken for a genuine one.
   */
  mocked: boolean
}

export function httpError(statusCode: number, message: string): Error {
  return Object.assign(new Error(message), { statusCode })
}

type ChatMessage =
  | { role: 'system'; content: string }
  | { role: 'user'; content: string }
  | {
      role: 'user'
      content: Array<
        | { type: 'text'; text: string }
        | {
            type: 'image_url'
            image_url: { url: string; detail?: 'low' | 'high' | 'auto' }
          }
      >
    }

/**
 * Pulls a JSON object out of whatever the model actually returned.
 *
 * `response_format: json_object` makes clean JSON the norm, but not a guarantee: models
 * still occasionally wrap it in prose or a fenced block, and a hard failure here would
 * lose a perfectly usable reading.
 */
export function extractJson(raw: string, failMessage: string): unknown {
  const trimmed = raw.trim()

  try {
    return JSON.parse(trimmed)
  } catch {
    // fall through to the rescues
  }

  const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(trimmed)

  if (fenced?.[1]) {
    try {
      return JSON.parse(fenced[1].trim())
    } catch {
      // keep looking
    }
  }

  const start = trimmed.indexOf('{')
  const end = trimmed.lastIndexOf('}')

  if (start !== -1 && end > start) {
    try {
      return JSON.parse(trimmed.slice(start, end + 1))
    } catch {
      // give up below
    }
  }

  throw httpError(422, failMessage)
}

/**
 * Parses whatever the model called the amount — "12.50", "$12.50", "1,250.00", 12.5 —
 * into integer minor units.
 *
 * Strips currency symbols and thousands separators first, then rounds exactly once.
 * Returns null rather than a guess when nothing usable is present.
 */
export function toAmountMinor(raw: unknown): number | null {
  if (raw === null || raw === undefined || raw === '') return null

  if (typeof raw === 'number') {
    return Number.isFinite(raw) && raw > 0 ? Math.round(raw * 100) : null
  }

  if (typeof raw !== 'string') return null

  const text = raw.trim()

  // Reject a negative BEFORE the sign is stripped below, otherwise "-5.00" would
  // quietly become a positive 500.
  if (text.startsWith('-')) return null

  // A date in the amount slot is a model slip, and reading it as money would produce
  // an absurd figure the person is unlikely to notice. Refuse it outright.
  if (/^\d{1,4}[-/.]\d{1,2}[-/.]\d{1,4}$/.test(text)) return null

  const cleaned = text.replace(/[^\d.,]/g, '').trim()

  if (!cleaned) return null

  // Decide which separator is the decimal point by whichever appears LAST, which is
  // the rule that makes "1,250.00" and "1.250,00" both come out right.
  const lastComma = cleaned.lastIndexOf(',')
  const lastDot = cleaned.lastIndexOf('.')

  let normalised: string

  if (lastComma !== -1 && lastDot !== -1) {
    normalised =
      lastComma > lastDot
        ? cleaned.replace(/\./g, '').replace(',', '.')
        : cleaned.replace(/,/g, '')
  } else if (lastComma !== -1) {
    const digitsAfter = cleaned.length - lastComma - 1

    normalised =
      digitsAfter === 3 ? cleaned.replace(/,/g, '') : cleaned.replace(',', '.')
  } else {
    normalised = cleaned
  }

  const value = Number(normalised)

  if (!Number.isFinite(value) || value <= 0) return null

  const minor = Math.round(value * 100)

  return Number.isSafeInteger(minor) ? minor : null
}

/**
 * Turns whatever date the model produced into the ISO-with-offset form the ledger
 * endpoint demands.
 */
export function toIsoDate(raw: unknown): string | null {
  if (typeof raw !== 'string' || !raw.trim()) return null

  const candidate = raw.trim()

  const isoDay = /^(\d{4})-(\d{2})-(\d{2})$/.exec(candidate)

  if (isoDay) {
    const [, year, month, day] = isoDay
    const parsed = new Date(`${year}-${month}-${day}T12:00:00`)

    return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString()
  }

  const numeric = /^(\d{1,4})[-/.](\d{1,2})[-/.](\d{1,4})$/.exec(candidate)

  if (numeric) {
    const [, first = '', second = '', third = ''] = numeric

    let year: number
    let month: number
    let day: number

    if (first.length === 4) {
      year = Number(first)
      month = Number(second)
      day = Number(third)
    } else {
      year = Number(third)

      const a = Number(first)
      const b = Number(second)

      if (b > 12 && a <= 12) {
        month = a
        day = b
      } else if (a > 12 && b <= 12) {
        month = b
        day = a
      } else {
        month = b
        day = a
      }
    }

    if (year < 100) {
      year += year < 70 ? 2000 : 1900
    }

    if (month < 1 || month > 12 || day < 1 || day > 31) return null

    const parsed = new Date(year, month - 1, day, 12, 0, 0)

    if (
      Number.isNaN(parsed.getTime()) ||
      parsed.getFullYear() !== year ||
      parsed.getMonth() !== month - 1 ||
      parsed.getDate() !== day
    ) {
      return null
    }

    return parsed.toISOString()
  }

  const parsed = new Date(candidate)

  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString()
}

/** Builds the merchant and note into one line the form can show. */
export function buildNote(merchant: unknown, note: unknown): string | null {
  const parts: string[] = []

  if (typeof merchant === 'string' && merchant.trim()) {
    parts.push(merchant.trim())
  }

  if (typeof note === 'string' && note.trim() && note.trim() !== merchant) {
    parts.push(note.trim())
  }

  const joined = parts.join(' - ').slice(0, 500)

  return joined || null
}

export function draftFromExtraction(
  data: {
    type: 'income' | 'expense'
    amount?: number | string | null
    currency: string
    category: string
    merchant?: string | null
    date?: string | null
    note?: string | null
  },
  mocked: boolean,
): ReceiptDraft {
  const amountMinor = toAmountMinor(data.amount)

  return {
    type: data.type,
    amountMinor,
    amount: amountMinor === null ? null : (amountMinor / 100).toFixed(2),
    currency: data.currency,
    category: normaliseCategory(data.category),
    merchant: typeof data.merchant === 'string' ? data.merchant : null,
    date: toIsoDate(data.date),
    note: buildNote(data.merchant, data.note),
    confident: amountMinor !== null,
    mocked,
  }
}

export function draftFromModelContent(
  content: string,
  failMessage: string,
): ReceiptDraft {
  const extracted = modelExtractionSchema.safeParse(extractJson(content, failMessage))

  if (!extracted.success) {
    throw httpError(422, failMessage)
  }

  return draftFromExtraction(extracted.data, false)
}

/**
 * A plausible-looking reading, for walking the UI without a model.
 */
export function mockDraft(hint?: string): ReceiptDraft {
  return {
    type: 'expense',
    amountMinor: 4550,
    amount: '45.50',
    currency: 'USD',
    category: 'Food',
    merchant: 'Sunday Market',
    date: toIsoDate(new Date().toISOString().slice(0, 10)),
    note: hint?.trim() ? `Sunday Market - ${hint.trim()}` : 'Sunday Market - produce',
    confident: true,
    mocked: true,
  }
}

/**
 * Pulls a JSON object out of whatever the model actually returned, trying every
 * configured provider in turn.
 *
 * Falls back to the next endpoint when one is down, rate-limited, or returns an error.
 * Repeated identical prompts (common voice phrases) are served from a short-lived
 * cache instead of calling a provider at all. Endpoints that fail repeatedly are
 * temporarily taken out of rotation by the circuit breaker.
 */
export async function completeChat(messages: ChatMessage[]): Promise<string> {
  const configs = getLlmConfigs()

  if (configs.length === 0) {
    throw httpError(500, 'The reader is misconfigured. Ask the developer.')
  }

  // Return a cached response for identical prompts — common voice phrases (e.g.
  // "I spent Rs 50 on dinner") hit the cache instead of calling a provider.
  const cacheKey = hashMessages(messages)
  const cached = getCachedResponse(cacheKey)

  if (cached) {
    return cached
  }

  const timeoutMs = getLlmTimeoutMs()
  const errors: string[] = []

  for (const config of configs) {
    if (config.type === 'gemini' && !config.apiKey.startsWith('AIza')) {
      errors.push(`${config.label}: key is not in Google API key format`)
      continue
    }

    if (isCircuitOpen(config.baseUrl)) {
      errors.push(`${config.label}: circuit open`)
      continue
    }

    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), timeoutMs)

    let response: Response

    // Build provider-specific request (OpenAI-compatible vs Gemini).
    let requestUrl: string
    let requestHeaders: Record<string, string>
    let requestBody: string

    if (config.type === 'gemini') {
      // Gemini accepts the API key in this header instead of the URL query string.
      requestUrl = `${config.baseUrl}/models/${config.model}:generateContent`
      requestHeaders = {
        'Content-Type': 'application/json',
        'x-goog-api-key': config.apiKey,
      }

      const systemInstruction = messages
        .filter((message) => message.role === 'system')
        .map((message) => message.content)
        .join('\n')
      const contents = messages
        .filter((message) => message.role !== 'system')
        .map((message) => ({
          role: 'user',
          parts:
            typeof message.content === 'string'
              ? [{ text: message.content }]
              : message.content.map((part) => {
                  if (part.type === 'text') {
                    return { text: part.text }
                  }

                  const match = /^data:([^;]+);base64,(.+)$/.exec(part.image_url.url)
                  if (!match) {
                    throw httpError(400, 'The receipt image format is not supported.')
                  }

                  return {
                    inlineData: {
                      mimeType: match[1],
                      data: match[2],
                    },
                  }
                }),
        }))

      requestBody = JSON.stringify({
        ...(systemInstruction
          ? { systemInstruction: { parts: [{ text: systemInstruction }] } }
          : {}),
        contents,
        generationConfig: { temperature: 0 },
      })
    } else {
      // OpenAI-compatible: POST {baseUrl}/chat/completions
      requestUrl = `${config.baseUrl}/chat/completions`
      requestHeaders = {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${config.apiKey}`,
      }

      requestBody = JSON.stringify({
        model: config.model,
        temperature: 0,
        messages,
      })
    }

    try {
      response = await fetch(requestUrl, {
        method: 'POST',
        signal: controller.signal,
        headers: requestHeaders,
        body: requestBody,
      })
    } catch (error) {
      clearTimeout(timeout)

      if (error instanceof Error && error.name === 'AbortError') {
        recordCircuitFailure(config.baseUrl)
        errors.push(`${config.label}: timeout after ${timeoutMs} ms`)
        continue
      }

      recordCircuitFailure(config.baseUrl)
      errors.push(
        `${config.label}: ${
          error instanceof Error ? error.message : String(error)
        }`
      )
      continue
    }

    clearTimeout(timeout)

    if (!response.ok) {
      const detail = await response.text().catch(() => '')

      recordCircuitFailure(config.baseUrl)

      if (response.status === 429) {
        if (/insufficient_quota|quota|no credits|billing/i.test(detail)) {
          errors.push(`${config.label}: out of credit`)
        } else {
          errors.push(`${config.label}: rate limited`)
        }
      } else if (response.status === 401) {
        errors.push(`${config.label}: invalid API key`)
      } else if (response.status === 403) {
        errors.push(`${config.label}: project access denied or API unavailable`)
      } else {
        errors.push(`${config.label}: HTTP ${response.status}`)
      }

      continue
    }

    const payload = await response.json()

    // Parse provider-specific response shape.
    let content: string | undefined

    if (config.type === 'gemini') {
      content =
        payload.candidates?.[0]?.content?.parts?.[0]?.text ??
        payload.candidates?.[0]?.content?.parts
          ?.map((part: { text?: string }) => part.text)
          .filter(Boolean)
          .join('')
    } else {
      content = payload.choices?.[0]?.message?.content
    }

    if (!content) {
      recordCircuitFailure(config.baseUrl)
      errors.push(`${config.label}: empty response`)
      continue
    }

    // Success: clear circuit state, cache the response, return it.
    recordCircuitSuccess(config.baseUrl)
    setCachedResponse(cacheKey, content)

    return content
  }

  const details = errors.join('; ')

  if (
    errors.some((error) =>
      /key is not in Google API key format|invalid API key|project access denied|HTTP 400|HTTP 404/.test(
        error,
      ),
    )
  ) {
    throw httpError(
      500,
      `The receipt reader configuration is invalid. Check the model, API key, and Google project access. (${details})`,
    )
  }

  if (errors.some((error) => /out of credit|rate limited/.test(error))) {
    throw httpError(503, `The receipt reader is temporarily unavailable. (${details})`)
  }

  if (errors.some((error) => /timeout after/.test(error))) {
    throw httpError(504, `The receipt reader took too long to respond. (${details})`)
  }

  throw httpError(502, `Could not reach the receipt reader. (${details})`)
}
