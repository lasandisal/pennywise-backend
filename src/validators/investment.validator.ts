import { z } from 'zod'

import { INVESTMENT_KINDS } from '../models/investment.model.js'

const currencySchema = z
  .string()
  .trim()
  .regex(/^[A-Za-z]{3}$/, 'Currency must be a 3-letter code')
  .transform((value) => value.toUpperCase())

const minorSchema = z
  .number()
  .int()
  .positive()
  .refine(Number.isSafeInteger, 'Amount is too large')

export const createInvestmentSchema = z
  .object({
    name: z.string().trim().min(1).max(80),
    kind: z.enum(INVESTMENT_KINDS),
    amountMinor: minorSchema,
    currentMinor: z
      .number()
      .int()
      .min(0)
      .refine(Number.isSafeInteger, 'Amount is too large')
      .optional(),
    currency: currencySchema,
    openedAt: z.iso.datetime({ offset: true }).transform((value) => new Date(value)),
    note: z.string().trim().max(500).optional(),
  })
  .strict()

export const updateInvestmentSchema = z
  .object({
    name: z.string().trim().min(1).max(80).optional(),
    kind: z.enum(INVESTMENT_KINDS).optional(),
    amountMinor: minorSchema.optional(),
    currentMinor: z
      .number()
      .int()
      .min(0)
      .refine(Number.isSafeInteger, 'Amount is too large')
      .optional(),
    currency: currencySchema.optional(),
    openedAt: z
      .iso
      .datetime({ offset: true })
      .transform((value) => new Date(value))
      .optional(),
    note: z.string().trim().max(500).optional(),
  })

export const withdrawInvestmentSchema = z
  .object({
    amountMinor: minorSchema,
    category: z.string().trim().min(1).max(50),
    description: z.string().trim().max(500).optional(),
    date: z.iso.datetime({ offset: true }).transform((value) => new Date(value)),
  })
  .strict()
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
  })
