// LLM model configuration for the receipt / handwritten-note parser.
//
// Kept in one module so providers can be swapped without touching the service, and
// so "is this configured?" has exactly one answer.
//
// Multiple endpoints are supported: the primary `OPENAI_*` config is tried first,
// then any entries in `LLM_FALLBACK_CONFIGS` (a JSON array). If one provider is down
// or rate-limited, the next is attempted automatically (circuit-breaker guarded).
//
// Supported provider types:
//   - openai      : POST /chat/completions  (OpenAI, OpenRouter, Together, etc.)
//   - gemini      : POST /v1beta/models/{model}:generateContent  (Google Gemini)
//
// Provider is auto-detected from `baseUrl` when `type` is omitted: anything with
// "generativelanguage.googleapis.com" is treated as Gemini; everything else as
// OpenAI-compatible.

import crypto from 'crypto'

export type LlmProviderType = 'openai' | 'gemini'

const DEFAULT_MODEL = 'gpt-4o-mini'
const DEFAULT_BASE_URL = 'https://api.openai.com/v1'

export interface LlmConfig {
  apiKey: string
  model: string
  baseUrl: string
  type: LlmProviderType
  /** Human-readable label for error messages. */
  label: string
}

function detectProvider(baseUrl: string): LlmProviderType {
  if (/generativelanguage\.googleapis\.com/i.test(baseUrl)) {
    return 'gemini'
  }
  return 'openai'
}

function parseJsonArray(envVar: string | undefined): unknown[] {
  if (!envVar) return []

  try {
    const parsed = JSON.parse(envVar)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

/** All configured LLM endpoints, primary first. */
export function getLlmConfigs(): LlmConfig[] {
  const configs: LlmConfig[] = []

  const primaryKey = process.env.OPENAI_API_KEY?.trim()
  const primaryBase = (process.env.OPENAI_BASE_URL?.trim() || DEFAULT_BASE_URL).replace(
    /\/+$/,
    ''
  )

  if (primaryKey) {
    configs.push({
      apiKey: primaryKey,
      model: process.env.OPENAI_MODEL?.trim() || DEFAULT_MODEL,
      baseUrl: primaryBase,
      type: detectProvider(primaryBase),
      label: 'primary',
    })
  }

  // Optional fallbacks, e.g.:
  // LLM_FALLBACK_CONFIGS='[
  //   {"apiKey":"...","model":"gemini-3.8-flash","baseUrl":"https://generativelanguage.googleapis.com/v1beta","type":"gemini","label":"gemini"}
  // ]'
  for (const raw of parseJsonArray(process.env.LLM_FALLBACK_CONFIGS)) {
    if (!raw || typeof raw !== 'object') continue

    const cfg = raw as Record<string, string>
    if (!cfg.apiKey?.trim() || cfg.apiKey.trim() === '...') continue

    const base = (cfg.baseUrl || DEFAULT_BASE_URL).trim().replace(/\/+$/, '')

    configs.push({
      apiKey: cfg.apiKey.trim(),
      model: (cfg.model || DEFAULT_MODEL).trim(),
      baseUrl: base,
      type: (cfg.type as LlmProviderType | undefined) ?? detectProvider(base),
      label: (cfg.label || `fallback-${configs.length}`).trim(),
    })
  }

  return configs
}

// Backward-compatible single-config accessor: returns the first usable config.
export function getLlmConfig(): LlmConfig {
  const configs = getLlmConfigs()

  if (configs.length === 0) {
    throw new Error(
      'OPENAI_API_KEY is not configured, so receipts cannot be read yet',
    )
  }

  return configs[0]!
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
  return isLlmMocked() || getLlmConfigs().length > 0
}

/** How long to wait on the model before giving up. */
export function getLlmTimeoutMs(): number {
  const raw = Number(process.env.LLM_TIMEOUT_MS)
  return Number.isFinite(raw) && raw > 0 ? raw : 90_000
}

/* ──────── circuit breaker ──────── */

interface CircuitState {
  failures: number
  disabledUntil: number
}

const CIRCUIT_THRESHOLD = 3
const CIRCUIT_COOLDOWN_MS = 60_000

const circuitStates = new Map<string, CircuitState>()

/** True if this endpoint is temporarily locked out after repeated failures. */
export function isCircuitOpen(baseUrl: string): boolean {
  const state = circuitStates.get(baseUrl)

  if (!state) return false

  // Cooldown expired: allow one trial request (half-open state).
  if (Date.now() > state.disabledUntil) {
    circuitStates.delete(baseUrl)
    return false
  }

  return true
}

/** Record a failed call against an endpoint. */
export function recordCircuitFailure(baseUrl: string): void {
  const now = Date.now()
  const state = circuitStates.get(baseUrl) || {
    failures: 0,
    disabledUntil: 0,
  }

  state.failures += 1
  state.disabledUntil = now + CIRCUIT_COOLDOWN_MS

  if (state.failures >= CIRCUIT_THRESHOLD) {
    circuitStates.set(baseUrl, state)
  } else {
    circuitStates.set(baseUrl, state)
  }
}

/** Record a successful call, clearing any circuit state. */
export function recordCircuitSuccess(baseUrl: string): void {
  circuitStates.delete(baseUrl)
}

/* ──────── response cache ──────── */

interface CacheEntry {
  content: string
  expiresAt: number
}

const CACHE_TTL_MS = 5 * 60 * 1000 // 5 minutes
const MAX_CACHE_ENTRIES = 500

const responseCache = new Map<string, CacheEntry>()

/** Deterministic short hash of the messages sent to the model. */
export function hashMessages(messages: unknown): string {
  return crypto
    .createHash('sha256')
    .update(JSON.stringify(messages))
    .digest('hex')
    .slice(0, 16)
}

/** Return a cached response if present and fresh, otherwise null. */
export function getCachedResponse(key: string): string | null {
  const entry = responseCache.get(key)

  if (!entry || entry.expiresAt <= Date.now()) {
    responseCache.delete(key)
    return null
  }

  return entry.content
}

/** Store a successful response in the cache. */
export function setCachedResponse(key: string, content: string): void {
  if (responseCache.size >= MAX_CACHE_ENTRIES) {
    // Drop the oldest entry to keep the cache bounded.
    const firstKey = responseCache.keys().next().value
    if (firstKey !== undefined) responseCache.delete(firstKey)
  }

  responseCache.set(key, { content, expiresAt: Date.now() + CACHE_TTL_MS })
}
