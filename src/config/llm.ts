// Vision model configuration for the receipt / handwritten-note parser.
//
// Kept in one module so the provider can be swapped without touching the service, and
// so "is this configured?" has exactly one answer.

const DEFAULT_MODEL = 'gpt-4o-mini'
const DEFAULT_BASE_URL = 'https://api.openai.com/v1'

export interface LlmConfig {
  apiKey: string
  model: string
  baseUrl: string
}

export function getLlmConfig(): LlmConfig {
  const apiKey = process.env.OPENAI_API_KEY?.trim()

  if (!apiKey) {
    throw new Error(
      'OPENAI_API_KEY is not configured, so receipts cannot be read yet',
    )
  }

  return {
    apiKey,
    model: process.env.OPENAI_MODEL?.trim() || DEFAULT_MODEL,
    // Overridable so the same code can point at a proxy or a compatible gateway.
    baseUrl: (process.env.OPENAI_BASE_URL?.trim() || DEFAULT_BASE_URL).replace(/\/+$/, ''),
  }
}

/**
 * Whether the parser is running against a stub instead of a real model.
 *
 * Exists so the whole upload → read → confirm → pin flow can be walked without an API
 * key. It refuses to arm itself in production, and anything it produces is flagged back
 * to the client as `mock`, so a stubbed reading can never be mistaken for a real one.
 */
export function isLlmMocked(): boolean {
  return (
    process.env.RECEIPT_MOCK?.trim().toLowerCase() === 'true' &&
    process.env.NODE_ENV !== 'production'
  )
}

/**
 * Whether the parser can run at all.
 *
 * The upload card shows itself whenever this is true, and explains itself with a
 * "not set up yet" note when it is not, rather than vanishing.
 */
export function isLlmConfigured(): boolean {
  return isLlmMocked() || Boolean(process.env.OPENAI_API_KEY?.trim())
}

/** How long to wait on the vision model before giving up. */
export function getLlmTimeoutMs(): number {
  const raw = Number(process.env.LLM_TIMEOUT_MS)
  return Number.isFinite(raw) && raw > 0 ? raw : 30_000
}