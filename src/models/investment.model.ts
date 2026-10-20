import mongoose, { Schema, type Document } from 'mongoose'

export const INVESTMENT_KINDS = ['savings', 'fund', 'stock', 'other'] as const

export type InvestmentKind = (typeof INVESTMENT_KINDS)[number]

export interface IInvestment extends Document {
  userId: mongoose.Types.ObjectId
  name: string
  kind: InvestmentKind
  amountMinor: number
  currentMinor: number
  currency: string
  openedAt: Date
  note?: string
  createdAt: Date
  updatedAt: Date
  archivedAt?: Date
  archivedBy?: mongoose.Types.ObjectId
  archiveReason?: string
}

const investmentSchema = new Schema<IInvestment>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 80,
    },
    kind: {
      type: String,
      enum: INVESTMENT_KINDS,
      required: true,
    },
    amountMinor: {
      type: Number,
      required: true,
      min: 1,
      validate: {
        validator: Number.isSafeInteger,
        message: 'Amount must be a safe integer in minor currency units.',
      },
    },
    currentMinor: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator: Number.isSafeInteger,
        message: 'Current value must be a safe integer in minor currency units.',
      },
    },
    currency: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
      match: /^[A-Z]{3}$/,
    },
    openedAt: {
      type: Date,
      required: true,
    },
    note: {
      type: String,
      trim: true,
      maxlength: 500,
    },
    archivedAt: { type: Date, default: null, index: true },
    archivedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    archiveReason: { type: String, trim: true, maxlength: 200 },
  },
  {
    timestamps: true,
    versionKey: false,
  },
)

export const Investment = mongoose.model<IInvestment>(
  'Investment',
  investmentSchema,
)
