import { z } from 'zod'

/**
 * bcrypt only ever looks at the first 72 BYTES of a password and silently ignores the
 * rest, so a longer password would quietly log in with a shorter one. The limit is
 * therefore counted in bytes, not characters — 40 emoji are ~160 bytes and must be
 * rejected rather than truncated.
 */
export const PASSWORD_MAX_BYTES = 72

/**
 * Shared rules for both register and login.
 *
 * The character cap is deliberately loose so the byte rule below is what actually
 * reports the failure; otherwise a 100-character emoji password would trip the
 * character check first and tell the user the wrong thing.
 */
const passwordBase = z
  .string()
  .max(200, 'Password is too long')
  .refine((value) => Buffer.byteLength(value, 'utf8') <= PASSWORD_MAX_BYTES, {
    message: `Password must not exceed ${PASSWORD_MAX_BYTES} bytes`,
  })

/**
 * One definition of a normalised email, so register and login can never drift apart
 * on trimming or casing.
 */
export const emailSchema = z
  .string()
  .trim()
  .min(1, 'Email is required')
  .email('Enter a valid email address')
  .max(254)
  .transform((value) => value.toLowerCase())

export const registerSchema = z
  .object({
    name: z.string().trim().min(2).max(80),
    email: emailSchema,
    // Registration sets the floor, because this is where a new password is chosen.
    password: passwordBase.min(8, 'Password must be at least 8 characters'),
  })
  .strict()

export const loginSchema = z
  .object({
    email: emailSchema,
    // Login deliberately does NOT enforce the 8-character floor: that rule governs how
    // a password is *chosen*, and re-applying it here would reject an older valid
    // account for a reason the user cannot act on. Length is bounded all the same, so
    // a huge body still cannot reach bcrypt.
    password: passwordBase.min(1, 'Password is required'),
  })
  .strict()

export const otpSchema = z.object({
  email: emailSchema,
  code: z.string().regex(/^\d{6}$/, 'Code must be 6 digits'),
}).strict()

export const resetPasswordSchema = otpSchema.extend({
  password: passwordBase.min(8, 'Password must be at least 8 characters'),
}).strict()