import { z } from 'zod'

export const parseVoiceSchema = z
  .object({
    transcript: z
      .string()
      .trim()
      .min(1, 'Say something first.')
      .max(1000, 'That dictation is too long.'),
    /**
     * The speaker's local datetime. Relative phrases such as "yesterday" and
     * "last night" are resolved from this instant, not from the server clock.
     */
    asOf: z.iso.datetime({ offset: true }),
    /** Browser locale, e.g. en-LK, so "rupees" and spoken numbers land correctly. */
    locale: z.string().trim().max(32).optional(),
  })
  .strict()
