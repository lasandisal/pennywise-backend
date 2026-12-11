// Zod schemas for request bodies
// ZOD is a TypeScript-first schema declaration and validation library. It allows you to define schemas for your data and validate them at runtime. In this file, we define Zod schemas for the request bodies of the transaction-related endpoints. These schemas will be used in the route handlers to validate incoming requests.

import { z } from "zod";

const transactionTypeSchema = z.enum(['income', 'expense']);

const currencySchema = z
.string()
.trim()
.regex(/^[A-Za-z]{3}$/, 'Currency must be a 3-letter code')
.transform((value) => value.toUpperCase());

const duplicateCheckSchema = z
.object({
  dayStart: z.iso.datetime({ offset: true }).transform((value) => new Date(value)),
  dayEnd: z.iso.datetime({ offset: true }).transform((value) => new Date(value)),
  allowDuplicate: z.boolean().default(false),
})
.strict()
.refine((value) => value.dayStart < value.dayEnd, {
  message: 'Duplicate-check day must end after it starts',
});

export const createTransactionSchema = z
.object({
  clientId: z.string().uuid().optional(),
  type: transactionTypeSchema,

  amountMinor: z
  .number()
  .int()
  .positive()
  .refine(Number.isSafeInteger, 'Amount is too large'),

  currency: currencySchema,

  category: z.string().trim().min(1).max(50),

  description: z.string().trim().max(500).optional(),

  date: z.iso.datetime({ offset: true }).transform((value) => new Date(value)),

  duplicateCheck: duplicateCheckSchema.optional(),
})
.strict();

export const updateTransactionSchema = z
.object({
  expectedRevision: z.number().int().nonnegative().optional(),
  type: transactionTypeSchema.optional(),
  amountMinor: z
  .number()
  .int()
  .positive()
  .refine(Number.isSafeInteger, 'Amount is too large')
  .optional(),

  currency: currencySchema.optional(),
  category: z.string().trim().min(1).max(50).optional(),
  description: z.string().trim().max(500).optional(),
  date: z
  .iso
.datetime({ offset: true })
.transform((value) => new Date(value))
.optional(),
})
.strict()
.refine(
  ({ expectedRevision: _expectedRevision, ...fields }) =>
    Object.keys(fields).length > 0,
  {
  message: 'At least one field must be provided for update'
  },
)

export const transactionQuerySchema = z.object({
  q: z.string().trim().min(1).max(100).optional(),
  type: transactionTypeSchema.optional(),
  category: z.string().trim().min(1).max(50).optional(),
  from: z.iso.datetime({ offset: true }).optional(),
  to: z.iso.datetime({ offset: true }).optional(),
  archived: z.enum(['true', 'false']).default('false').transform((value) => value === 'true'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
})