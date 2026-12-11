// the Mongo "table" definition

// schema does not yet include a required userId

import mongoose, {Schema, type Document} from "mongoose";

export type TransactionType = 'income' | 'expense';

export interface ITransaction extends Document {
  userId: mongoose.Types.ObjectId
  clientId?: string
  revision: number
  type: TransactionType;
  amountMinor: number;
  currency: string;
  category: string;
  description?: string;
  date: Date;
  createdAt: Date;
  updatedAt: Date;
  archivedAt?: Date
  archivedBy?: mongoose.Types.ObjectId
  archiveReason?: string
}

const transactionSchema = new Schema<ITransaction>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    clientId: {
      type: String,
      trim: true,
      maxlength: 100,
    },
    revision: {
      type: Number,
      default: 0,
      min: 0,
    },
    type: {
      type: String,
      enum: ['income', 'expense'],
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

    currency: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
      match: /^[A-Z]{3}$/, // ISO 4217 currency code format
    },

    category: {
      type: String,
      required: true,
      trim: true,
      maxlength: 50,
    },

    description: {
      type: String,
      trim: true,
      maxlength: 500,
    },

    date:{
      type: Date,
      required: true,
    },
    archivedAt: { type: Date, default: null, index: true },
    archivedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    archiveReason: { type: String, trim: true, maxlength: 200 },
  },
  {
    timestamps: true, // Automatically adds createdAt and updatedAt fields
    versionKey: false, // Disable the __v field
  }
)

transactionSchema.index(
  { category: 'text', description: 'text', currency: 'text' },
  { name: 'transaction_search_text' },
)

transactionSchema.index(
  { userId: 1, clientId: 1 },
  {
    name: 'transaction_user_client_id_unique',
    unique: true,
    partialFilterExpression: { clientId: { $type: 'string' } },
  },
)

export const Transaction = mongoose.model<ITransaction>(
  'Transaction', transactionSchema
)