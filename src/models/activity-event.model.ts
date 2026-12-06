import mongoose, { Schema, type Document } from 'mongoose'

export const ACTIVITY_EVENT_TYPES = [
  'income',
  'expense',
  'vault_deposit',
  'vault_withdrawal',
  'vault_value_update',
  'transaction_edited',
  'transaction_deleted',
  'transaction_restored',
  'holding_created',
  'holding_edited',
  'holding_deleted',
] as const

export type ActivityEventType = (typeof ACTIVITY_EVENT_TYPES)[number]

export interface IActivityEvent extends Document {
  userId: mongoose.Types.ObjectId
  type: ActivityEventType
  amountMinor?: number
  currency?: string
  description?: string
  occurredAt: Date
  transactionId?: mongoose.Types.ObjectId
  investmentId?: mongoose.Types.ObjectId
  metadata?: Record<string, unknown>
  sourceKey?: string
  createdAt: Date
}

const activityEventSchema = new Schema<IActivityEvent>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    type: { type: String, enum: ACTIVITY_EVENT_TYPES, required: true, index: true },
    amountMinor: { type: Number, min: 0 },
    currency: { type: String, uppercase: true, trim: true, match: /^[A-Z]{3}$/ },
    description: { type: String, trim: true, maxlength: 500 },
    occurredAt: { type: Date, required: true, index: true },
    transactionId: { type: Schema.Types.ObjectId, ref: 'Transaction' },
    investmentId: { type: Schema.Types.ObjectId, ref: 'Investment' },
    metadata: { type: Schema.Types.Mixed },
    sourceKey: { type: String, trim: true },
  },
  { timestamps: { createdAt: true, updatedAt: false }, versionKey: false },
)

activityEventSchema.index({ userId: 1, occurredAt: -1, _id: -1 })
activityEventSchema.index(
  { userId: 1, sourceKey: 1 },
  {
    unique: true,
    partialFilterExpression: { sourceKey: { $exists: true } },
  },
)

export const ActivityEvent = mongoose.model<IActivityEvent>(
  'ActivityEvent',
  activityEventSchema,
)
