import { z } from 'zod'

/**
 * Receipt uploads are capped on both ends.
 *
 * The decoded size is what actually costs tokens, so that is the limit that matters;
 * the string length follows from it, since base64 adds roughly a third.
 */
export const MAX_IMAGE_BYTES = 4 * 1024 * 1024
const MAX_DATA_URL_LENGTH = Math.ceil((MAX_IMAGE_BYTES * 4) / 3) + 128

const ALLOWED_IMAGE_TYPES = [
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
] as const

/** Accepts a full data URL ("data:image/png;base64,...") or bare base64. */
const dataUrlPattern = /^data:(image\/[a-z+.-]+);base64,(.*)$/i

export interface ParsedImage {
  mimeType: string
  base64: string
  byteLength: number
}

/** Carries an HTTP status, so the controller can answer 400 without guessing. */
function badRequest(message: string): Error {
  return Object.assign(new Error(message), { statusCode: 400 })
}

/**
 * Turns the upload into a validated data URL, or explains precisely what is wrong.
 *
 * Everything is checked HERE rather than in the model call, so a 6 MB upload fails
 * immediately and cheaply rather than after a round trip to the API.
 */
export function parseImageDataUrl(input: string): ParsedImage {
  const trimmed = input.trim()

  if (!trimmed) {
    throw badRequest('No image was supplied')
  }

  if (trimmed.length > MAX_DATA_URL_LENGTH) {
    throw badRequest('That image is too large. Try a smaller photo.')
  }

  // Bare base64: assume JPEG, which is what phone cameras produce.
  const match = dataUrlPattern.exec(trimmed)
  const mimeType = (match?.[1] ?? 'image/jpeg').toLowerCase()
  const base64 = (match?.[2] ?? trimmed).replace(/\s/g, '')

  if (!ALLOWED_IMAGE_TYPES.includes(mimeType as (typeof ALLOWED_IMAGE_TYPES)[number])) {
    throw badRequest('Only JPEG, PNG, WebP or HEIC images can be read')
  }

  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(base64) || base64.length < 16) {
    throw badRequest('That image could not be decoded')
  }

  const byteLength = Math.floor((base64.length * 3) / 4)

  if (byteLength > MAX_IMAGE_BYTES) {
    throw badRequest('That image is too large. Try a smaller photo.')
  }

  return { mimeType, base64, byteLength }
}

export const parseReceiptSchema = z
  .object({
    /** Data URL or bare base64. */
    image: z.string().min(1, 'An image is required'),
    /**
     * Lets the caller say what the picture probably is, which measurably improves
     * accuracy on handwriting, where "I spent 20 on coffee" carries more signal than
     * the pixels alone.
     */
    hint: z.string().trim().max(200).optional(),
  })
  .strict()

/**
 * What we ask the model for, and therefore what we must be willing to receive.
 *
 * `.catch()` on the optional fields is deliberate: a model that omits `note` should
 * not cost the whole receipt, because the amount and category are the parts a human
 * cannot reconstruct.
 */
export const modelExtractionSchema = z
  .object({
    type: z.enum(['income', 'expense']).catch('expense'),
    /** Major units as a number or a numeric string: 12.5, "12.50", "1,250.00". */
    amount: z.union([z.number(), z.string()]).nullable().optional(),
    currency: z.string().trim().toUpperCase().regex(/^[A-Z]{3}$/).catch('USD'),
    category: z.string().trim().min(1).catch('Other'),
    merchant: z.string().trim().max(120).nullable().optional(),
    /** YYYY-MM-DD, or null when the picture shows no usable date. */
    date: z.string().trim().nullable().optional(),
    note: z.string().trim().max(500).nullable().optional(),
  })
  .passthrough()